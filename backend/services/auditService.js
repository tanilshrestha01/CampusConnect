import { prisma } from '../database/prisma.js';

export async function recordAuditLog({
  actorId = null,
  action,
  targetType,
  targetId = null,
  metadata = null,
  ipAddress = null,
}) {
  try {
    return await prisma.auditLog.create({
      data: {
        actorId,
        action,
        targetType,
        targetId,
        metadata: metadata || undefined,
        ipAddress,
      },
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuditLog] Failed to record audit log:', err.message);
    }
    return null;
  }
}
