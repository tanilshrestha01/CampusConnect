import { prisma } from '../database/prisma.js';

export async function createNotification({ userId, category, title, message, linkUrl = null }) {
  try {
    return await prisma.notification.create({
      data: {
        userId,
        category,
        title,
        message,
        linkUrl,
      },
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Notification] Failed to create notification:', err.message);
    }
    return null;
  }
}

export async function notifyUsersByRole(roles, { category, title, message, linkUrl = null }) {
  try {
    const users = await prisma.user.findMany({
      where: {
        role: { in: roles },
        status: 'ACTIVE',
      },
      select: { id: true },
      take: 500,
    });
    if (!users.length) return;
    await prisma.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        category,
        title,
        message,
        linkUrl,
      })),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Notification] Failed bulk notification:', err.message);
    }
  }
}
