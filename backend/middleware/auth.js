import { prisma } from '../database/prisma.js';
import { verifyAccessToken } from '../utils/crypto.js';

const rateBuckets = new Map();

export function rateLimit({ windowMs = 60_000, max = 30, keyPrefix = 'global' } = {}) {
  return async (req, res, next) => {
    const key = `${keyPrefix}:${req.ip}`;
    const now = Date.now();
    let bucket = rateBuckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      rateBuckets.set(key, bucket);
    }

    bucket.count += 1;
    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please wait a moment before trying again.',
        },
      });
    }

    await next();
  };
}

export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
    });
  }

  const token = authHeader.slice(7).trim();
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Access token is invalid or expired.' },
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    include: {
      profile: true,
      permissions: {
        include: { permission: true },
      },
    },
  });

  if (!user || user.status !== 'ACTIVE') {
    return res.status(401).json({
      success: false,
      error: {
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Account is inactive, suspended, or not yet activated.',
      },
    });
  }

  req.user = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    profile: user.profile,
    permissions: user.permissions.map((up) => up.permission.code),
  };

  await next();
}

export function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You do not have permission to access this resource.' },
      });
    }
    await next();
  };
}

export function requirePermission(permissionCode) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
    }
    if (req.user.role === 'ADMIN') {
      return next();
    }
    if (req.user.role === 'STAFF' && req.user.permissions.includes(permissionCode)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      error: {
        code: 'INSUFFICIENT_PERMISSION',
        message: `Missing required permission: ${permissionCode}`,
      },
    });
  };
}
