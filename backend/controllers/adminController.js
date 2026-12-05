import { prisma, STAFF_PERMISSIONS } from '../database/prisma.js';
import { recordAuditLog } from '../services/auditService.js';
import { isEmailConfigured, sendInvitationEmail } from '../services/emailService.js';
import { createNotification } from '../services/notificationService.js';
import { generateSecureToken, sha256 } from '../utils/crypto.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  isValidEmail,
  optionalString,
  requireEnum,
  requireNonEmptyString,
  sanitizeUserForResponse,
  validationError,
} from '../validators/schemas.js';

const INVITE_TTL_HOURS = 48;

async function deliverInvitationEmail(details) {
  try {
    return await sendInvitationEmail(details);
  } catch (err) {
    console.error('[CampusConnect Email] Invitation delivery failed:', err);
    return { sent: false, emailConfigured: isEmailConfigured() };
  }
}

export async function getAdminMetrics(req, res) {
  const [
    totalUsers,
    totalStudents,
    totalStaff,
    activeAccounts,
    suspendedAccounts,
    pendingInvitations,
    totalAnnouncements,
    totalEvents,
    eventRegistrations,
    totalResources,
    marketplaceListings,
    communityPosts,
    openFeedback,
    openReports,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.user.count({ where: { role: 'STAFF' } }),
    prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.user.count({ where: { status: 'SUSPENDED' } }),
    prisma.invitation.count({
      where: { usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    }),
    prisma.announcement.count(),
    prisma.event.count(),
    prisma.eventRegistration.count({ where: { status: 'REGISTERED' } }),
    prisma.resource.count(),
    prisma.marketplaceListing.count(),
    prisma.communityPost.count(),
    prisma.feedback.count({
      where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS'] } },
    }),
    prisma.moderationReport.count({ where: { status: 'OPEN' } }),
  ]);

  res.json({
    success: true,
    data: {
      totalUsers,
      totalStudents,
      totalStaff,
      activeAccounts,
      suspendedAccounts,
      pendingInvitations,
      totalAnnouncements,
      totalEvents,
      eventRegistrations,
      totalResources,
      marketplaceListings,
      communityPosts,
      openFeedback,
      openReports,
    },
  });
}

export async function listUsers(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 15, maxLimit: 50 });
  const role = req.query.role;
  const status = req.query.status;
  const q = (req.query.q || '').trim();

  const where = {};
  if (role && ['ADMIN', 'STAFF', 'STUDENT'].includes(role)) where.role = role;
  if (status && ['PENDING', 'ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) where.status = status;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { profile: { studentId: { contains: q, mode: 'insensitive' } } },
      { profile: { department: { contains: q, mode: 'insensitive' } } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        profile: true,
        permissions: { include: { permission: true } },
        invitations: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(
      users.map(({ invitations, ...user }) => ({
        ...sanitizeUserForResponse(user),
        latestInvitationId: invitations[0]?.id || null,
      })),
      total,
      { page, limit }
    ),
  });
}

export async function createUserAccount(req, res) {
  const name = requireNonEmptyString(req.body.name, 'Name', { min: 2, max: 120 });
  const email = requireNonEmptyString(req.body.email, 'Email', { min: 5, max: 180 }).toLowerCase();
  if (!isValidEmail(email)) {
    throw validationError('Please provide a valid email address.');
  }

  // Administrators can create STUDENT or STAFF accounts via invitation workflow
  const role = requireEnum(req.body.role, ['STUDENT', 'STAFF'], 'role');
  const studentId = optionalString(req.body.studentId, { max: 60 });
  const academicLevel = optionalString(req.body.academicLevel, { max: 80 });
  const section = optionalString(req.body.section, { max: 40 });
  const department = optionalString(req.body.department, { max: 120 });
  const staffDesignation = optionalString(req.body.staffDesignation, { max: 120 });
  const permissionCodes = Array.isArray(req.body.permissions) ? req.body.permissions : [];

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(409).json({
      success: false,
      error: { code: 'EMAIL_EXISTS', message: 'A user with this email already exists.' },
    });
  }

  if (studentId) {
    const existingSid = await prisma.userProfile.findUnique({ where: { studentId } });
    if (existingSid) {
      return res.status(409).json({
        success: false,
        error: { code: 'STUDENT_ID_EXISTS', message: 'That Student ID is already assigned.' },
      });
    }
  }

  const rawInviteToken = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name,
        email,
        role,
        status: 'PENDING',
        profile: {
          create: {
            studentId: role === 'STUDENT' ? studentId : null,
            academicLevel: role === 'STUDENT' ? academicLevel : null,
            section: role === 'STUDENT' ? section : null,
            department,
            staffDesignation: role === 'STAFF' ? staffDesignation : null,
          },
        },
      },
      include: {
        profile: true,
        permissions: { include: { permission: true } },
      },
    });

    if (role === 'STAFF' && permissionCodes.length > 0) {
      const validPerms = await tx.permission.findMany({
        where: { code: { in: permissionCodes } },
      });
      if (validPerms.length > 0) {
        await tx.userPermission.createMany({
          data: validPerms.map((p) => ({ userId: user.id, permissionId: p.id })),
        });
      }
    }

    const invitation = await tx.invitation.create({
      data: {
        userId: user.id,
        tokenHash: sha256(rawInviteToken),
        expiresAt,
        createdById: req.user.id,
      },
    });

    const fullUser = await tx.user.findUnique({
      where: { id: user.id },
      include: {
        profile: true,
        permissions: { include: { permission: true } },
      },
    });

    return { user: fullUser, invitation };
  });

  const emailResult = await deliverInvitationEmail({
    to: created.user.email,
    name: created.user.name,
    role: created.user.role,
    token: rawInviteToken,
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: 'USER_ACCOUNT_CREATED',
    targetType: 'USER',
    targetId: created.user.id,
    metadata: { email: created.user.email, role: created.user.role },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    data: {
      user: sanitizeUserForResponse(created.user),
      invitation: {
        id: created.invitation.id,
        expiresAt: created.invitation.expiresAt,
        emailSent: emailResult.sent,
        emailConfigured: emailResult.emailConfigured,
        activationPath: `/activate-account?token=${rawInviteToken}`,
      },
    },
  });
}

export async function updateUserAccount(req, res) {
  const targetId = req.params.id;
  const target = await prisma.user.findUnique({
    where: { id: targetId },
    include: { profile: true },
  });

  if (!target) {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User not found.' },
    });
  }

  // Prevent administrator from suspending or demoting themselves accidentally
  if (target.id === req.user.id && req.body.status && req.body.status !== 'ACTIVE') {
    throw validationError('You cannot deactivate or suspend your own active administrator account.');
  }

  const updates = {};
  if (req.body.name) updates.name = requireNonEmptyString(req.body.name, 'Name', { min: 2, max: 120 });
  if (req.body.status) {
    updates.status = requireEnum(
      req.body.status,
      ['PENDING', 'ACTIVE', 'INACTIVE', 'SUSPENDED'],
      'status'
    );
  }
  if (req.body.role && target.role !== 'ADMIN') {
    updates.role = requireEnum(req.body.role, ['STUDENT', 'STAFF'], 'role');
  }

  const profileUpdates = {};
  if (req.body.studentId !== undefined) profileUpdates.studentId = optionalString(req.body.studentId, { max: 60 });
  if (req.body.academicLevel !== undefined) profileUpdates.academicLevel = optionalString(req.body.academicLevel, { max: 80 });
  if (req.body.section !== undefined) profileUpdates.section = optionalString(req.body.section, { max: 40 });
  if (req.body.department !== undefined) profileUpdates.department = optionalString(req.body.department, { max: 120 });
  if (req.body.staffDesignation !== undefined) profileUpdates.staffDesignation = optionalString(req.body.staffDesignation, { max: 120 });

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: targetId },
      data: updates,
    });

    if (Object.keys(profileUpdates).length > 0) {
      await tx.userProfile.upsert({
        where: { userId: targetId },
        update: profileUpdates,
        create: { userId: targetId, ...profileUpdates },
      });
    }

    if (Array.isArray(req.body.permissions)) {
      await tx.userPermission.deleteMany({ where: { userId: targetId } });
      if (req.body.permissions.length > 0) {
        const validPerms = await tx.permission.findMany({
          where: { code: { in: req.body.permissions } },
        });
        if (validPerms.length > 0) {
          await tx.userPermission.createMany({
            data: validPerms.map((p) => ({ userId: targetId, permissionId: p.id })),
          });
        }
      }
    }

    if (updates.status && updates.status !== 'ACTIVE') {
      await tx.refreshToken.updateMany({
        where: { userId: targetId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return tx.user.findUnique({
      where: { id: targetId },
      include: {
        profile: true,
        permissions: { include: { permission: true } },
      },
    });
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: updates.status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_UPDATED',
    targetType: 'USER',
    targetId,
    metadata: { status: updated.status, role: updated.role },
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    data: { user: sanitizeUserForResponse(updated) },
  });
}

export async function revokeUserAccess(req, res) {
  const targetId = req.params.id;
  if (targetId === req.user.id) {
    throw validationError('You cannot revoke your own active administrator access.');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: targetId },
      data: { status: 'INACTIVE' },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: targetId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.invitation.updateMany({
      where: { userId: targetId, usedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    actorId: req.user.id,
    action: 'USER_ACCESS_REVOKED',
    targetType: 'USER',
    targetId,
    ipAddress: req.ip,
  });

  res.json({ success: true, data: { message: 'User access revoked and active sessions terminated.' } });
}

export async function deleteUserAccount(req, res) {
  const target = await prisma.user.findUnique({
    where: { id: req.params.id },
    select: { id: true, email: true, role: true },
  });

  if (!target) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'User account not found.' },
    });
  }

  if (target.id === req.user.id) {
    throw validationError('You cannot permanently delete your own administrator account.');
  }
  if (target.role === 'ADMIN') {
    throw validationError('Administrator accounts cannot be permanently deleted here.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.delete({ where: { id: target.id } });
    await tx.auditLog.create({
      data: {
        actorId: req.user.id,
        action: 'USER_DELETED',
        targetType: 'USER',
        targetId: target.id,
        metadata: { email: target.email, role: target.role },
        ipAddress: req.ip,
      },
    });
  });

  res.json({ success: true, data: { message: 'User account and related records permanently deleted.' } });
}

export async function listInvitations(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 20, maxLimit: 50 });
  const [invitations, total] = await Promise.all([
    prisma.invitation.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true, role: true, status: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    prisma.invitation.count(),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(invitations, total, { page, limit }),
  });
}

export async function resendInvitation(req, res) {
  const invite = await prisma.invitation.findUnique({
    where: { id: req.params.id },
    include: { user: true },
  });

  if (!invite) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Invitation not found.' },
    });
  }

  if (invite.user.status === 'ACTIVE') {
    throw validationError('This user account has already been activated.');
  }

  const rawToken = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000);

  const newInvite = await prisma.$transaction(async (tx) => {
    await tx.invitation.updateMany({
      where: { userId: invite.userId, usedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return tx.invitation.create({
      data: {
        userId: invite.userId,
        tokenHash: sha256(rawToken),
        expiresAt,
        createdById: req.user.id,
      },
    });
  });

  const emailResult = await deliverInvitationEmail({
    to: invite.user.email,
    name: invite.user.name,
    role: invite.user.role,
    token: rawToken,
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: 'INVITATION_RESENT',
    targetType: 'INVITATION',
    targetId: newInvite.id,
    metadata: { email: invite.user.email },
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    data: {
      invitation: newInvite,
      emailSent: emailResult.sent,
      emailConfigured: emailResult.emailConfigured,
      activationPath: `/activate-account?token=${rawToken}`,
    },
  });
}

export async function revokeInvitation(req, res) {
  const invite = await prisma.invitation.findUnique({ where: { id: req.params.id } });
  if (!invite) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Invitation not found.' },
    });
  }

  await prisma.invitation.update({
    where: { id: invite.id },
    data: { revokedAt: new Date() },
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: 'INVITATION_REVOKED',
    targetType: 'INVITATION',
    targetId: invite.id,
    ipAddress: req.ip,
  });

  res.json({ success: true, data: { message: 'Invitation revoked.' } });
}

export async function listPermissions(req, res) {
  const perms = await prisma.permission.findMany({ orderBy: { code: 'asc' } });
  res.json({
    success: true,
    data: { permissions: perms.length ? perms : STAFF_PERMISSIONS },
  });
}

export async function listAuditLogs(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 25, maxLimit: 100 });
  const action = (req.query.action || '').trim();
  const where = action ? { action: { contains: action, mode: 'insensitive' } } : {};

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, name: true, email: true, role: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(logs, total, { page, limit }),
  });
}

export async function listReports(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 20, maxLimit: 50 });
  const status = req.query.status;
  const where = status && ['OPEN', 'REVIEWED', 'DISMISSED', 'RESOLVED'].includes(status) ? { status } : {};

  const [reports, total] = await Promise.all([
    prisma.moderationReport.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        reporter: { select: { id: true, name: true, role: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
    }),
    prisma.moderationReport.count({ where }),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(reports, total, { page, limit }),
  });
}

export async function resolveReport(req, res) {
  const status = requireEnum(req.body.status, ['REVIEWED', 'DISMISSED', 'RESOLVED'], 'status');
  const resolutionNote = optionalString(req.body.resolutionNote, { max: 1000 });
  const removeContent = req.body.removeContent === true;

  const report = await prisma.moderationReport.findUnique({ where: { id: req.params.id } });
  if (!report) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Moderation report not found.' },
    });
  }

  if (removeContent) {
    if (report.targetType === 'COMMUNITY_POST') {
      await prisma.communityPost.deleteMany({ where: { id: report.targetId } });
    } else if (report.targetType === 'COMMUNITY_COMMENT') {
      await prisma.postComment.deleteMany({ where: { id: report.targetId } });
    } else if (report.targetType === 'MARKETPLACE') {
      await prisma.marketplaceListing.deleteMany({ where: { id: report.targetId } });
    } else if (report.targetType === 'LOST_FOUND') {
      await prisma.lostFoundItem.updateMany({
        where: { id: report.targetId },
        data: { status: 'CLOSED' },
      });
    } else if (report.targetType === 'RESOURCE') {
      await prisma.resource.updateMany({
        where: { id: report.targetId },
        data: { status: 'REJECTED' },
      });
    }
  }

  const updated = await prisma.moderationReport.update({
    where: { id: report.id },
    data: {
      status,
      resolutionNote,
      reviewedById: req.user.id,
    },
  });

  await createNotification({
    userId: report.reporterId,
    category: 'MODERATION',
    title: 'Report Update',
    message: `Your moderation report (${report.targetType}) was marked ${status.toLowerCase()}.`,
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: 'MODERATION_REPORT_RESOLVED',
    targetType: report.targetType,
    targetId: report.targetId,
    metadata: { reportId: report.id, status, removeContent },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: { report: updated } });
}

export async function getPlatformSettings(req, res) {
  const settings = await prisma.systemConfig.upsert({
    where: { id: 'singleton' },
    update: {},
    create: { id: 'singleton' },
  });
  res.json({ success: true, data: { settings } });
}

export async function updatePlatformSettings(req, res) {
  const data = {};
  if (req.body.platformName) {
    data.platformName = requireNonEmptyString(req.body.platformName, 'Platform Name', { min: 2, max: 80 });
  }
  if (typeof req.body.allowContactForm === 'boolean') {
    data.allowContactForm = req.body.allowContactForm;
  }
  if (typeof req.body.requireResourceApproval === 'boolean') {
    data.requireResourceApproval = req.body.requireResourceApproval;
  }

  const settings = await prisma.systemConfig.upsert({
    where: { id: 'singleton' },
    update: data,
    create: { id: 'singleton', ...data },
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: 'PLATFORM_SETTINGS_UPDATED',
    targetType: 'SYSTEM_CONFIG',
    targetId: 'singleton',
    metadata: data,
    ipAddress: req.ip,
  });

  res.json({ success: true, data: { settings } });
}

export async function listContactMessages(req, res) {
  const messages = await prisma.contactMessage.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json({ success: true, data: { messages } });
}

export async function updateContactMessageStatus(req, res) {
  const status = requireEnum(req.body.status, ['NEW', 'REVIEWED', 'RESOLVED'], 'status');
  const updated = await prisma.contactMessage.update({
    where: { id: req.params.id },
    data: { status },
  });
  res.json({ success: true, data: { message: updated } });
}
