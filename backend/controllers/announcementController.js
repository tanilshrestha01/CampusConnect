import { prisma } from '../database/prisma.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyUsersByRole } from '../services/notificationService.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  optionalString,
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
} from '../validators/schemas.js';

const CATEGORIES = ['ACADEMIC', 'EXAMINATION', 'EVENTS', 'ADMINISTRATION', 'GENERAL'];
const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

export async function listAnnouncements(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 10, maxLimit: 50 });
  const category = req.query.category;
  const priority = req.query.priority;
  const q = (req.query.q || '').trim();
  const includeExpired = req.query.includeExpired === 'true' && ['ADMIN', 'STAFF'].includes(req.user.role);

  const now = new Date();
  const where = {};
  if (!includeExpired) {
    where.publishAt = { lte: now };
    where.OR = [{ expiresAt: null }, { expiresAt: { gt: now } }];
  }
  if (category && CATEGORIES.includes(category)) where.category = category;
  if (priority && PRIORITIES.includes(priority)) where.priority = priority;
  if (q) {
    where.AND = [
      {
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { content: { contains: q, mode: 'insensitive' } },
        ],
      },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.announcement.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ isPinned: 'desc' }, { isFeatured: 'desc' }, { publishAt: 'desc' }],
      include: {
        author: { select: { id: true, name: true, role: true } },
        reads: { where: { userId: req.user.id }, select: { readAt: true } },
      },
    }),
    prisma.announcement.count({ where }),
  ]);

  const enriched = items.map((item) => ({
    ...item,
    isRead: item.reads.length > 0,
    reads: undefined,
  }));

  res.json({
    success: true,
    data: buildPaginatedResponse(enriched, total, { page, limit }),
  });
}

export async function getAnnouncementDetail(req, res) {
  const item = await prisma.announcement.findUnique({
    where: { id: req.params.id },
    include: {
      author: { select: { id: true, name: true, role: true } },
    },
  });

  if (!item) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
    });
  }

  await prisma.announcementRead.upsert({
    where: {
      announcementId_userId: { announcementId: item.id, userId: req.user.id },
    },
    update: {},
    create: { announcementId: item.id, userId: req.user.id },
  });

  res.json({ success: true, data: { announcement: { ...item, isRead: true } } });
}

export async function createAnnouncement(req, res) {
  const title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 200 });
  const content = requireNonEmptyString(req.body.content, 'Content', { min: 10, max: 10000 });
  const category = requireEnum(req.body.category || 'GENERAL', CATEGORIES, 'category');
  const priority = requireEnum(req.body.priority || 'NORMAL', PRIORITIES, 'priority');
  const isPinned = req.body.isPinned === true;
  const isFeatured = req.body.isFeatured === true;
  const publishAt = req.body.publishAt ? new Date(req.body.publishAt) : new Date();
  const expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
  const attachmentUrl = sanitizeHttpUrl(req.body.attachmentUrl, 'Attachment URL');
  const attachmentName = optionalString(req.body.attachmentName, { max: 200 });

  const created = await prisma.announcement.create({
    data: {
      title,
      content,
      category,
      priority,
      isPinned,
      isFeatured,
      publishAt,
      expiresAt,
      attachmentUrl,
      attachmentName,
      authorId: req.user.id,
    },
    include: {
      author: { select: { id: true, name: true, role: true } },
    },
  });

  await notifyUsersByRole(['STUDENT', 'STAFF'], {
    category: 'ANNOUNCEMENT',
    title: `New ${category.toLowerCase()} announcement`,
    message: title,
    linkUrl: '/student/announcements',
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: 'ANNOUNCEMENT_CREATED',
    targetType: 'ANNOUNCEMENT',
    targetId: created.id,
    metadata: { title, category, priority },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: { announcement: created } });
}

export async function updateAnnouncement(req, res) {
  const existing = await prisma.announcement.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
    });
  }

  const data = {};
  if (req.body.title) data.title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 200 });
  if (req.body.content) data.content = requireNonEmptyString(req.body.content, 'Content', { min: 10, max: 10000 });
  if (req.body.category) data.category = requireEnum(req.body.category, CATEGORIES, 'category');
  if (req.body.priority) data.priority = requireEnum(req.body.priority, PRIORITIES, 'priority');
  if (typeof req.body.isPinned === 'boolean') data.isPinned = req.body.isPinned;
  if (typeof req.body.isFeatured === 'boolean') data.isFeatured = req.body.isFeatured;
  if (req.body.expiresAt !== undefined) {
    data.expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
  }

  const updated = await prisma.announcement.update({
    where: { id: existing.id },
    data,
    include: { author: { select: { id: true, name: true, role: true } } },
  });

  res.json({ success: true, data: { announcement: updated } });
}

export async function deleteAnnouncement(req, res) {
  const existing = await prisma.announcement.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
    });
  }

  await prisma.announcement.delete({ where: { id: existing.id } });
  await recordAuditLog({
    actorId: req.user.id,
    action: 'ANNOUNCEMENT_DELETED',
    targetType: 'ANNOUNCEMENT',
    targetId: existing.id,
    metadata: { title: existing.title },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: { message: 'Announcement removed.' } });
}
