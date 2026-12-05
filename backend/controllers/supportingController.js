import { prisma } from '../database/prisma.js';
import { uploadFileToCloudinary } from '../services/cloudinaryService.js';
import { createNotification } from '../services/notificationService.js';
import {
  optionalString,
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
  sanitizeUserForResponse,
  validationError,
} from '../validators/schemas.js';

// =========================================================================
// NOTIFICATIONS
// =========================================================================
export async function listNotifications(req, res) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
    prisma.notification.count({
      where: { userId: req.user.id, isRead: false },
    }),
  ]);

  res.json({ success: true, data: { notifications, unreadCount } });
}

export async function markNotificationRead(req, res) {
  await prisma.notification.updateMany({
    where: { id: req.params.id, userId: req.user.id },
    data: { isRead: true },
  });
  res.json({ success: true, data: { message: 'Notification marked as read.' } });
}

export async function markAllNotificationsRead(req, res) {
  await prisma.notification.updateMany({
    where: { userId: req.user.id, isRead: false },
    data: { isRead: true },
  });
  res.json({ success: true, data: { message: 'All notifications marked as read.' } });
}

// =========================================================================
// PROFILE & PREFERENCES
// =========================================================================
export async function updateOwnProfile(req, res) {
  const userUpdates = {};
  if (req.body.name) {
    userUpdates.name = requireNonEmptyString(req.body.name, 'Name', { min: 2, max: 120 });
  }

  const profileUpdates = {};
  if (req.body.bio !== undefined) profileUpdates.bio = optionalString(req.body.bio, { max: 800 });
  if (req.body.phone !== undefined) profileUpdates.phone = optionalString(req.body.phone, { max: 30 });
  if (req.body.avatarUrl !== undefined) {
    profileUpdates.avatarUrl = sanitizeHttpUrl(req.body.avatarUrl, 'Avatar URL');
  }
  if (typeof req.body.notifyAnnouncements === 'boolean') {
    profileUpdates.notifyAnnouncements = req.body.notifyAnnouncements;
  }
  if (typeof req.body.notifyEvents === 'boolean') {
    profileUpdates.notifyEvents = req.body.notifyEvents;
  }
  if (typeof req.body.notifyMessages === 'boolean') {
    profileUpdates.notifyMessages = req.body.notifyMessages;
  }
  if (req.body.themePreference && ['light', 'dark', 'system'].includes(req.body.themePreference)) {
    profileUpdates.themePreference = req.body.themePreference;
  }

  // Only Admin/Staff can edit department/designation directly; students must request admin update for IDs
  if (req.user.role !== 'STUDENT') {
    if (req.body.department !== undefined) {
      profileUpdates.department = optionalString(req.body.department, { max: 120 });
    }
    if (req.body.staffDesignation !== undefined) {
      profileUpdates.staffDesignation = optionalString(req.body.staffDesignation, { max: 120 });
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (Object.keys(userUpdates).length > 0) {
      await tx.user.update({ where: { id: req.user.id }, data: userUpdates });
    }
    if (Object.keys(profileUpdates).length > 0) {
      await tx.userProfile.upsert({
        where: { userId: req.user.id },
        update: profileUpdates,
        create: { userId: req.user.id, ...profileUpdates },
      });
    }
    return tx.user.findUnique({
      where: { id: req.user.id },
      include: { profile: true, permissions: { include: { permission: true } } },
    });
  });

  res.json({ success: true, data: { user: sanitizeUserForResponse(updated) } });
}

// =========================================================================
// INTERNAL MESSAGING
// =========================================================================
export async function listConversations(req, res) {
  const memberships = await prisma.conversationMember.findMany({
    where: { userId: req.user.id },
    include: {
      conversation: {
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  role: true,
                  profile: { select: { avatarUrl: true, department: true } },
                },
              },
            },
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { select: { id: true, name: true } } },
          },
        },
      },
    },
    orderBy: { conversation: { updatedAt: 'desc' } },
  });

  const conversations = memberships.map((m) => {
    const lastMessage = m.conversation.messages[0] || null;
    const unread =
      lastMessage &&
      lastMessage.senderId !== req.user.id &&
      (!m.lastReadAt || lastMessage.createdAt > m.lastReadAt);

    return {
      id: m.conversation.id,
      title: m.conversation.title,
      isDirect: m.conversation.isDirect,
      updatedAt: m.conversation.updatedAt,
      participants: m.conversation.members
        .filter((mem) => mem.userId !== req.user.id)
        .map((mem) => mem.user),
      lastMessage,
      unread,
    };
  });

  res.json({ success: true, data: { conversations } });
}

export async function startOrGetConversation(req, res) {
  const recipientId = requireNonEmptyString(req.body.recipientId, 'Recipient ID', { min: 5, max: 100 });
  if (recipientId === req.user.id) {
    throw validationError('You cannot start a conversation with yourself.');
  }

  const recipient = await prisma.user.findUnique({ where: { id: recipientId } });
  if (!recipient || recipient.status !== 'ACTIVE') {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'Recipient not found or inactive.' },
    });
  }

  // Check if direct conversation already exists between these two users
  const existing = await prisma.conversation.findFirst({
    where: {
      isDirect: true,
      AND: [
        { members: { some: { userId: req.user.id } } },
        { members: { some: { userId: recipientId } } },
      ],
    },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, role: true, profile: { select: { avatarUrl: true } } } },
        },
      },
    },
  });

  if (existing) {
    return res.json({ success: true, data: { conversation: existing } });
  }

  const created = await prisma.conversation.create({
    data: {
      isDirect: true,
      members: {
        create: [{ userId: req.user.id, lastReadAt: new Date() }, { userId: recipientId }],
      },
    },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, role: true, profile: { select: { avatarUrl: true } } } },
        },
      },
    },
  });

  res.status(201).json({ success: true, data: { conversation: created } });
}

export async function getConversationMessages(req, res) {
  const membership = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: { conversationId: req.params.id, userId: req.user.id },
    },
  });

  if (!membership) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'You are not a member of this conversation.' },
    });
  }

  const [messages] = await prisma.$transaction([
    prisma.message.findMany({
      where: { conversationId: req.params.id },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: { select: { id: true, name: true, role: true, profile: { select: { avatarUrl: true } } } },
      },
    }),
    prisma.conversationMember.update({
      where: { id: membership.id },
      data: { lastReadAt: new Date() },
    }),
  ]);

  res.json({ success: true, data: { messages } });
}

export async function sendMessage(req, res) {
  const membership = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: { conversationId: req.params.id, userId: req.user.id },
    },
  });

  if (!membership) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'You are not a member of this conversation.' },
    });
  }

  const body = requireNonEmptyString(req.body.body, 'Message', { min: 1, max: 4000 });

  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId: req.params.id,
        senderId: req.user.id,
        body,
      },
      include: {
        sender: { select: { id: true, name: true, role: true, profile: { select: { avatarUrl: true } } } },
      },
    }),
    prisma.conversation.update({
      where: { id: req.params.id },
      data: { updatedAt: new Date() },
    }),
    prisma.conversationMember.update({
      where: { id: membership.id },
      data: { lastReadAt: new Date() },
    }),
  ]);

  const otherMembers = await prisma.conversationMember.findMany({
    where: { conversationId: req.params.id, userId: { not: req.user.id } },
  });

  for (const m of otherMembers) {
    await createNotification({
      userId: m.userId,
      category: 'MESSAGE',
      title: `New message from ${req.user.name}`,
      message: body.slice(0, 90),
    });
  }

  res.status(201).json({ success: true, data: { message } });
}

export async function searchMessageDirectory(req, res) {
  const q = (req.query.q || '').trim();
  const users = await prisma.user.findMany({
    where: {
      id: { not: req.user.id },
      status: 'ACTIVE',
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { profile: { department: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    take: 15,
    select: {
      id: true,
      name: true,
      role: true,
      profile: { select: { avatarUrl: true, department: true, staffDesignation: true } },
    },
  });

  res.json({ success: true, data: { users } });
}

// =========================================================================
// CLOUDINARY UPLOAD & MODERATION REPORTS
// =========================================================================
export async function uploadFile(req, res) {
  if (!req.files || req.files.length === 0) {
    throw validationError('Please attach a file to upload.');
  }

  const kind = req.body.kind === 'image' || req.body.kind === 'document' ? req.body.kind : 'any';
  const folder = optionalString(req.body.folder, { max: 80 }) || 'campusconnect/uploads';

  const metadata = await uploadFileToCloudinary(req.files[0], {
    folder,
    kind,
    uploadedById: req.user.id,
  });

  res.status(201).json({ success: true, data: { file: metadata } });
}

export async function submitReport(req, res) {
  const targetType = requireEnum(
    req.body.targetType,
    ['MARKETPLACE', 'LOST_FOUND', 'RESOURCE', 'COMMUNITY_POST', 'COMMUNITY_COMMENT'],
    'targetType'
  );
  const targetId = requireNonEmptyString(req.body.targetId, 'Target ID', { min: 3, max: 120 });
  const reason = requireNonEmptyString(req.body.reason, 'Reason', { min: 3, max: 200 });
  const details = optionalString(req.body.details, { max: 2000 });

  const report = await prisma.moderationReport.create({
    data: {
      reporterId: req.user.id,
      targetType,
      targetId,
      reason,
      details,
    },
  });

  res.status(201).json({
    success: true,
    data: {
      report,
      message: 'Thank you. Your report has been submitted to campus moderators.',
    },
  });
}
