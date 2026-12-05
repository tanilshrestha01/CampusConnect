import { prisma } from '../database/prisma.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
} from '../validators/schemas.js';

const CATEGORIES = [
  'SUGGESTIONS',
  'COMPLAINTS',
  'ACADEMIC_ISSUES',
  'INFRASTRUCTURE',
  'ADMINISTRATION',
  'FACILITIES',
  'OTHER',
];
const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];

export async function listMyFeedback(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 15, maxLimit: 50 });
  const where = { submitterId: req.user.id };

  const [items, total] = await Promise.all([
    prisma.feedback.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        responses: {
          include: { responder: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    }),
    prisma.feedback.count({ where }),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(items, total, { page, limit }),
  });
}

export async function listAllFeedback(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 15, maxLimit: 50 });
  const category = req.query.category;
  const status = req.query.status;

  const where = {};
  if (category && CATEGORIES.includes(category)) where.category = category;
  if (status && STATUSES.includes(status)) where.status = status;

  const [items, total] = await Promise.all([
    prisma.feedback.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        submitter: {
          select: {
            id: true,
            name: true,
            email: true,
            profile: { select: { studentId: true, department: true } },
          },
        },
        responses: {
          include: { responder: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    }),
    prisma.feedback.count({ where }),
  ]);

  // Enforce anonymity: never expose submitter identity when isAnonymous === true
  const sanitized = items.map((item) => ({
    ...item,
    submitterId: item.isAnonymous ? null : item.submitterId,
    submitter: item.isAnonymous ? { id: null, name: 'Anonymous Student', email: null } : item.submitter,
  }));

  res.json({
    success: true,
    data: buildPaginatedResponse(sanitized, total, { page, limit }),
  });
}

export async function submitFeedback(req, res) {
  const category = requireEnum(req.body.category, CATEGORIES, 'category');
  const subject = requireNonEmptyString(req.body.subject, 'Subject', { min: 3, max: 200 });
  const message = requireNonEmptyString(req.body.message, 'Message', { min: 10, max: 6000 });
  const attachmentUrl = sanitizeHttpUrl(req.body.attachmentUrl, 'Attachment URL');
  const isAnonymous = req.body.isAnonymous === true;

  const created = await prisma.feedback.create({
    data: {
      category,
      subject,
      message,
      attachmentUrl,
      isAnonymous,
      submitterId: req.user.id,
    },
    include: { responses: true },
  });

  res.status(201).json({ success: true, data: { feedback: created } });
}

export async function respondToFeedback(req, res) {
  const feedback = await prisma.feedback.findUnique({ where: { id: req.params.id } });
  if (!feedback) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Feedback entry not found.' },
    });
  }

  const nextStatus = req.body.status ? requireEnum(req.body.status, STATUSES, 'status') : feedback.status;
  const responseMessage = req.body.message
    ? requireNonEmptyString(req.body.message, 'Response Message', { min: 2, max: 4000 })
    : null;

  const updated = await prisma.$transaction(async (tx) => {
    if (responseMessage) {
      await tx.feedbackResponse.create({
        data: {
          feedbackId: feedback.id,
          responderId: req.user.id,
          message: responseMessage,
        },
      });
    }
    return tx.feedback.update({
      where: { id: feedback.id },
      data: { status: nextStatus },
      include: {
        responses: {
          include: { responder: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  });

  await createNotification({
    userId: feedback.submitterId,
    category: 'FEEDBACK',
    title: 'Feedback Status Updated',
    message: `Your submission "${feedback.subject}" is now ${nextStatus.replace('_', ' ').toLowerCase()}.`,
    linkUrl: '/student/feedback',
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: 'FEEDBACK_REVIEWED',
    targetType: 'FEEDBACK',
    targetId: feedback.id,
    metadata: { status: nextStatus },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: { feedback: updated } });
}
