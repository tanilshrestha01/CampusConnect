import { env } from '../config/env.js';
import { ensureSeedMetadata, isDatabaseConfigured, prisma } from '../database/prisma.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  sendAdminPasswordVerificationCode,
  sendPasswordResetEmail,
} from '../services/emailService.js';
import {
  generateSecureToken,
  generateVerificationCode,
  hashPassword,
  sha256,
  signAccessToken,
  signRefreshToken,
  validatePasswordStrength,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/crypto.js';
import {
  isValidEmail,
  requireNonEmptyString,
  sanitizeUserForResponse,
  validationError,
} from '../validators/schemas.js';

const REFRESH_COOKIE_NAME = 'cc_refresh_token';

function issueRefreshCookie(res, refreshToken, rememberMe = true) {
  const maxAgeSeconds = rememberMe ? env.refreshTokenTtlDays * 24 * 60 * 60 : undefined;
  res.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    maxAge: maxAgeSeconds,
    path: '/api/v1/auth',
  });
}

function clearRefreshCookie(res) {
  res.setCookie(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    maxAge: 0,
    path: '/api/v1/auth',
  });
}

export async function getSetupStatus(req, res) {
  if (!isDatabaseConfigured()) {
    return res.json({
      success: true,
      data: {
        databaseConnected: false,
        setupRequired: false,
      },
    });
  }

  try {
    const [adminCount, config] = await Promise.all([
      prisma.user.count({ where: { role: 'ADMIN' } }),
      prisma.systemConfig.findUnique({ where: { id: 'singleton' } }),
    ]);

    const setupRequired = adminCount === 0 && !config?.initialAdminClaimed;

    return res.json({
      success: true,
      data: {
        databaseConnected: true,
        setupRequired,
      },
    });
  } catch {
    return res.json({
      success: true,
      data: {
        databaseConnected: false,
        setupRequired: false,
      },
    });
  }
}

export async function setupInitialAdmin(req, res) {
  const name = requireNonEmptyString(req.body.name, 'Full Name', { min: 2, max: 120 });
  const email = requireNonEmptyString(req.body.email, 'Email', { min: 5, max: 180 }).toLowerCase();
  if (!isValidEmail(email)) {
    throw validationError('Please enter a valid administrator email address.');
  }
  const password = requireNonEmptyString(req.body.password, 'Password', { min: 8, max: 128 });
  const confirmPassword = requireNonEmptyString(req.body.confirmPassword, 'Confirm Password', {
    min: 8,
    max: 128,
  });

  if (password !== confirmPassword) {
    throw validationError('Password and confirmation password do not match.');
  }

  const strengthErr = validatePasswordStrength(password);
  if (strengthErr) {
    throw validationError(strengthErr);
  }

  const passwordHash = await hashPassword(password);
  await ensureSeedMetadata(prisma);

  const createdAdmin = await prisma.$transaction(
    async (tx) => {
      const config = await tx.systemConfig.findUnique({
        where: { id: 'singleton' },
      });
      const existingAdmins = await tx.user.count({
        where: { role: 'ADMIN' },
      });

      if (existingAdmins > 0 || config?.initialAdminClaimed) {
        const err = new Error(
          'Initial administrator setup has already been completed and is permanently disabled.'
        );
        err.statusCode = 403;
        err.code = 'SETUP_ALREADY_COMPLETED';
        throw err;
      }

      const emailExists = await tx.user.findUnique({ where: { email } });
      if (emailExists) {
        const err = new Error('An account with this email already exists.');
        err.statusCode = 409;
        throw err;
      }

      const admin = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: 'ADMIN',
          status: 'ACTIVE',
          emailVerified: true,
          profile: {
            create: {
              staffDesignation: 'Platform Administrator',
              department: 'Campus Administration',
            },
          },
        },
        include: {
          profile: true,
          permissions: { include: { permission: true } },
        },
      });

      await tx.systemConfig.update({
        where: { id: 'singleton' },
        data: { initialAdminClaimed: true },
      });

      return admin;
    },
    { isolationLevel: 'Serializable', timeout: 15_000 }
  );

  await recordAuditLog({
    actorId: createdAdmin.id,
    action: 'INITIAL_ADMIN_CREATED',
    targetType: 'USER',
    targetId: createdAdmin.id,
    metadata: { email: createdAdmin.email },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    data: {
      message: 'Initial administrator account created. Setup is now permanently locked.',
      user: sanitizeUserForResponse(createdAdmin),
    },
  });
}

export async function login(req, res) {
  const email = requireNonEmptyString(req.body.email, 'Email', { min: 5, max: 180 }).toLowerCase();
  const password = requireNonEmptyString(req.body.password, 'Password', { min: 1, max: 128 });
  const rememberMe = req.body.rememberMe !== false;

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      profile: true,
      permissions: { include: { permission: true } },
    },
  });

  if (!user || !user.passwordHash) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      },
    });
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      },
    });
  }

  if (user.status === 'PENDING') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'ACCOUNT_PENDING',
        message: 'Please activate your account using the invitation link sent to your email.',
      },
    });
  }

  if (user.status === 'SUSPENDED' || user.status === 'INACTIVE') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'ACCOUNT_DISABLED',
        message: `Your account is currently ${user.status.toLowerCase()}. Contact an administrator.`,
      },
    });
  }

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const rawRefreshToken = signRefreshToken({
    sub: user.id,
    jti: generateSecureToken(16),
  });
  const refreshExpiresAt = new Date(
    Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000
  );

  await prisma.$transaction([
    prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(rawRefreshToken),
        expiresAt: refreshExpiresAt,
        userAgent: String(req.headers['user-agent'] || '').slice(0, 240) || null,
        ipAddress: req.ip,
      },
    }),
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
  ]);

  issueRefreshCookie(res, rawRefreshToken, rememberMe);

  res.json({
    success: true,
    data: {
      accessToken,
      user: sanitizeUserForResponse(user),
    },
  });
}

export async function refresh(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  if (!token) {
    return res.status(401).json({
      success: false,
      error: { code: 'NO_REFRESH_TOKEN', message: 'Session expired. Please log in again.' },
    });
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    clearRefreshCookie(res);
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid refresh token.' },
    });
  }

  const tokenHash = sha256(token);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          profile: true,
          permissions: { include: { permission: true } },
        },
      },
    },
  });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    if (stored && stored.revokedAt) {
      // Token reuse detected: revoke all active sessions for user
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    clearRefreshCookie(res);
    return res.status(401).json({
      success: false,
      error: { code: 'SESSION_REVOKED', message: 'Session has been revoked or expired.' },
    });
  }

  if (!stored.user || stored.user.status !== 'ACTIVE') {
    clearRefreshCookie(res);
    return res.status(403).json({
      success: false,
      error: { code: 'ACCOUNT_DISABLED', message: 'Account is no longer active.' },
    });
  }

  const newAccessToken = signAccessToken({ sub: stored.user.id, role: stored.user.role });
  const newRawRefreshToken = signRefreshToken({
    sub: stored.user.id,
    jti: generateSecureToken(16),
  });
  const refreshExpiresAt = new Date(
    Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000
  );

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    }),
    prisma.refreshToken.create({
      data: {
        userId: stored.user.id,
        tokenHash: sha256(newRawRefreshToken),
        expiresAt: refreshExpiresAt,
        userAgent: String(req.headers['user-agent'] || '').slice(0, 240) || null,
        ipAddress: req.ip,
      },
    }),
  ]);

  issueRefreshCookie(res, newRawRefreshToken, true);

  res.json({
    success: true,
    data: {
      accessToken: newAccessToken,
      user: sanitizeUserForResponse(stored.user),
    },
  });
}

export async function logout(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  if (token) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  clearRefreshCookie(res);
  res.json({ success: true, data: { message: 'Logged out successfully.' } });
}

export async function getMe(req, res) {
  res.json({
    success: true,
    data: { user: req.user },
  });
}

export async function validateInvitation(req, res) {
  const rawToken = requireNonEmptyString(req.params.token, 'Invitation Token', { min: 10, max: 256 });
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: sha256(rawToken) },
    include: {
      user: {
        select: { id: true, name: true, email: true, role: true, status: true },
      },
    },
  });

  if (!invitation || invitation.revokedAt || invitation.usedAt || invitation.expiresAt < new Date()) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_INVITATION',
        message: 'This invitation link is invalid, expired, or has already been used.',
      },
    });
  }

  res.json({
    success: true,
    data: {
      name: invitation.user.name,
      email: invitation.user.email,
      role: invitation.user.role,
      expiresAt: invitation.expiresAt,
    },
  });
}

export async function activateAccount(req, res) {
  const rawToken = requireNonEmptyString(req.body.token, 'Invitation Token', { min: 10, max: 256 });
  const password = requireNonEmptyString(req.body.password, 'Password', { min: 8, max: 128 });
  const confirmPassword = requireNonEmptyString(req.body.confirmPassword, 'Confirm Password', {
    min: 8,
    max: 128,
  });

  if (password !== confirmPassword) {
    throw validationError('Password and confirmation password do not match.');
  }

  const strengthErr = validatePasswordStrength(password);
  if (strengthErr) {
    throw validationError(strengthErr);
  }

  const tokenHash = sha256(rawToken);
  const passwordHash = await hashPassword(password);

  const activatedUser = await prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!invitation || invitation.revokedAt || invitation.usedAt || invitation.expiresAt < new Date()) {
      const err = new Error('This invitation link is invalid, expired, or already used.');
      err.statusCode = 400;
      throw err;
    }

    if (invitation.user.status === 'SUSPENDED') {
      const err = new Error('This account has been suspended by an administrator.');
      err.statusCode = 403;
      throw err;
    }

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { usedAt: new Date() },
    });

    return tx.user.update({
      where: { id: invitation.userId },
      data: {
        passwordHash,
        status: 'ACTIVE',
        emailVerified: true,
      },
      include: {
        profile: true,
        permissions: { include: { permission: true } },
      },
    });
  });

  await recordAuditLog({
    actorId: activatedUser.id,
    action: 'ACCOUNT_ACTIVATED',
    targetType: 'USER',
    targetId: activatedUser.id,
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    data: {
      message: 'Your account is now active. You may log in.',
      user: sanitizeUserForResponse(activatedUser),
    },
  });
}

export async function forgotPassword(req, res) {
  const email = requireNonEmptyString(req.body.email, 'Email', { min: 5, max: 180 }).toLowerCase();
  if (!isValidEmail(email)) {
    throw validationError('Please provide a valid email address.');
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (user && user.status === 'ACTIVE') {
    const rawToken = generateSecureToken(32);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await prisma.passwordVerificationCode.create({
      data: {
        userId: user.id,
        codeHash: sha256(rawToken),
        purpose: 'PASSWORD_RESET',
        expiresAt,
      },
    });

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
    });
  }

  // Always return generic confirmation to prevent email enumeration
  res.json({
    success: true,
    data: {
      message:
        'If an active account exists for that email address, password reset instructions have been sent.',
    },
  });
}

export async function resetPassword(req, res) {
  const rawToken = requireNonEmptyString(req.body.token, 'Reset Token', { min: 10, max: 256 });
  const newPassword = requireNonEmptyString(req.body.newPassword, 'New Password', {
    min: 8,
    max: 128,
  });
  const confirmPassword = requireNonEmptyString(req.body.confirmPassword, 'Confirm Password', {
    min: 8,
    max: 128,
  });

  if (newPassword !== confirmPassword) {
    throw validationError('New password and confirmation password do not match.');
  }
  const strengthErr = validatePasswordStrength(newPassword);
  if (strengthErr) {
    throw validationError(strengthErr);
  }

  const codeHash = sha256(rawToken);
  const newHash = await hashPassword(newPassword);

  const userId = await prisma.$transaction(async (tx) => {
    const record = await tx.passwordVerificationCode.findFirst({
      where: {
        codeHash,
        purpose: 'PASSWORD_RESET',
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!record) {
      const err = new Error('This password reset link is invalid or has expired.');
      err.statusCode = 400;
      throw err;
    }

    await tx.passwordVerificationCode.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash: newHash },
    });

    await tx.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return record.userId;
  });

  await recordAuditLog({
    actorId: userId,
    action: 'PASSWORD_RESET_COMPLETED',
    targetType: 'USER',
    targetId: userId,
    ipAddress: req.ip,
  });

  clearRefreshCookie(res);
  res.json({
    success: true,
    data: { message: 'Your password has been reset. Please log in with your new password.' },
  });
}

// =========================================================================
// ROLE-SPECIFIC PASSWORD CHANGE: ADMINISTRATOR (Requires currentPassword + Email Code)
// =========================================================================
export async function requestAdminPasswordCode(req, res) {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'ADMIN_ONLY',
        message: 'Email verification codes are strictly for administrator password changes.',
      },
    });
  }

  const currentPassword = requireNonEmptyString(req.body.currentPassword, 'Current Password', {
    min: 1,
    max: 128,
  });

  const admin = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!admin || !(await verifyPassword(currentPassword, admin.passwordHash))) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_CURRENT_PASSWORD', message: 'Current password is incorrect.' },
    });
  }

  const code = generateVerificationCode(6);
  const codeHash = sha256(code);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  // Invalidate any prior unused admin codes
  await prisma.$transaction([
    prisma.passwordVerificationCode.updateMany({
      where: { userId: admin.id, purpose: 'ADMIN_PASSWORD_CHANGE', usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordVerificationCode.create({
      data: {
        userId: admin.id,
        codeHash,
        purpose: 'ADMIN_PASSWORD_CHANGE',
        attempts: 0,
        maxAttempts: 5,
        expiresAt,
      },
    }),
  ]);

  const mailResult = await sendAdminPasswordVerificationCode({
    to: admin.email,
    name: admin.name,
    code,
  });

  await recordAuditLog({
    actorId: admin.id,
    action: 'ADMIN_PASSWORD_CODE_REQUESTED',
    targetType: 'USER',
    targetId: admin.id,
    ipAddress: req.ip,
  });

  if (!mailResult.smtpConfigured && env.nodeEnv === 'development') {
    console.info(`[CampusConnect Dev Verification Code] Admin ${admin.email}: ${code}`);
  }

  res.json({
    success: true,
    data: {
      message: mailResult.sent
        ? `A 6-digit verification code has been sent to ${admin.email}.`
        : `Verification code generated (configure Gmail SMTP credentials in .env to deliver emails to ${admin.email}).`,
      smtpConfigured: mailResult.smtpConfigured,
      expiresInMinutes: 10,
    },
  });
}

export async function adminChangePassword(req, res) {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'ADMIN_ONLY',
        message: 'This endpoint is strictly for administrator password changes.',
      },
    });
  }

  const currentPassword = requireNonEmptyString(req.body.currentPassword, 'Current Password', {
    min: 1,
    max: 128,
  });
  const verificationCode = requireNonEmptyString(req.body.verificationCode, 'Verification Code', {
    min: 4,
    max: 12,
  });
  const newPassword = requireNonEmptyString(req.body.newPassword, 'New Password', {
    min: 8,
    max: 128,
  });
  const confirmPassword = requireNonEmptyString(req.body.confirmPassword, 'Confirm New Password', {
    min: 8,
    max: 128,
  });

  if (newPassword !== confirmPassword) {
    throw validationError('New password and confirmation password do not match.');
  }
  const strengthErr = validatePasswordStrength(newPassword);
  if (strengthErr) {
    throw validationError(strengthErr);
  }
  if (currentPassword === newPassword) {
    throw validationError('New password must differ from your current password.');
  }

  const admin = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!admin || !(await verifyPassword(currentPassword, admin.passwordHash))) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_CURRENT_PASSWORD', message: 'Current password is incorrect.' },
    });
  }

  const latestCode = await prisma.passwordVerificationCode.findFirst({
    where: {
      userId: admin.id,
      purpose: 'ADMIN_PASSWORD_CHANGE',
      usedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!latestCode) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VERIFICATION_CODE_REQUIRED',
        message: 'Please request an email verification code first.',
      },
    });
  }

  if (latestCode.expiresAt < new Date()) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VERIFICATION_CODE_EXPIRED',
        message: 'Your verification code has expired. Please request a new code.',
      },
    });
  }

  if (latestCode.attempts >= latestCode.maxAttempts) {
    return res.status(429).json({
      success: false,
      error: {
        code: 'MAX_ATTEMPTS_EXCEEDED',
        message: 'Maximum verification attempts exceeded. Request a new verification code.',
      },
    });
  }

  if (sha256(verificationCode) !== latestCode.codeHash) {
    await prisma.passwordVerificationCode.update({
      where: { id: latestCode.id },
      data: { attempts: { increment: 1 } },
    });
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_VERIFICATION_CODE',
        message: 'The verification code you entered is incorrect.',
      },
    });
  }

  const newHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.passwordVerificationCode.update({
      where: { id: latestCode.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: admin.id },
      data: { passwordHash: newHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: admin.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    actorId: admin.id,
    action: 'ADMIN_PASSWORD_CHANGED',
    targetType: 'USER',
    targetId: admin.id,
    ipAddress: req.ip,
  });

  clearRefreshCookie(res);
  res.json({
    success: true,
    data: {
      message: 'Administrator password updated. All other sessions have been signed out.',
    },
  });
}

// =========================================================================
// ROLE-SPECIFIC PASSWORD CHANGE: STUDENT & TEACHER/STAFF (NO OTP / NO EMAIL CODE)
// =========================================================================
export async function userChangePassword(req, res) {
  if (req.user.role === 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'ADMIN_MUST_USE_VERIFIED_FLOW',
        message:
          'Administrators must change passwords using the email verification code workflow.',
      },
    });
  }

  const currentPassword = requireNonEmptyString(req.body.currentPassword, 'Current Password', {
    min: 1,
    max: 128,
  });
  const newPassword = requireNonEmptyString(req.body.newPassword, 'New Password', {
    min: 8,
    max: 128,
  });
  const confirmPassword = requireNonEmptyString(req.body.confirmPassword, 'Confirm New Password', {
    min: 8,
    max: 128,
  });

  if (newPassword !== confirmPassword) {
    throw validationError('New password and confirmation password do not match.');
  }
  const strengthErr = validatePasswordStrength(newPassword);
  if (strengthErr) {
    throw validationError(strengthErr);
  }
  if (currentPassword === newPassword) {
    throw validationError('New password must differ from your current password.');
  }

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_CURRENT_PASSWORD', message: 'Current password is incorrect.' },
    });
  }

  const newHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    actorId: user.id,
    action: 'USER_PASSWORD_CHANGED',
    targetType: 'USER',
    targetId: user.id,
    metadata: { role: user.role },
    ipAddress: req.ip,
  });

  clearRefreshCookie(res);
  res.json({
    success: true,
    data: {
      message: 'Your password has been updated and active sessions have been refreshed.',
    },
  });
}

export async function getSessions(req, res) {
  const sessions = await prisma.refreshToken.findMany({
    where: {
      userId: req.user.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      expiresAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: { sessions } });
}

export async function revokeSession(req, res) {
  const session = await prisma.refreshToken.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!session) {
    return res.status(404).json({
      success: false,
      error: { code: 'SESSION_NOT_FOUND', message: 'Session not found.' },
    });
  }

  await prisma.refreshToken.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });

  res.json({ success: true, data: { message: 'Session revoked.' } });
}
