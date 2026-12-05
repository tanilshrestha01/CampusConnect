import { prisma } from '../database/prisma.js';
import { createNotification } from '../services/notificationService.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  optionalString,
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
  validationError,
} from '../validators/schemas.js';

const TYPES = ['LOST', 'FOUND'];
const STATUSES = ['OPEN', 'CLAIMED', 'RETURNED', 'CLOSED'];

export async function listLostFound(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 12, maxLimit: 50 });
  const type = req.query.type;
  const status = req.query.status;
  const category = (req.query.category || '').trim();
  const q = (req.query.q || '').trim();

  const where = {};
  if (type && TYPES.includes(type)) where.type = type;
  if (status && STATUSES.includes(status)) where.status = status;
  if (category) where.category = { equals: category, mode: 'insensitive' };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { location: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.lostFoundItem.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        // Protect personal contact info: only expose name & role, never email/phone
        reporter: { select: { id: true, name: true, role: true } },
        _count: { select: { claims: true } },
      },
    }),
    prisma.lostFoundItem.count({ where }),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(items, total, { page, limit }),
  });
}

export async function getLostFoundDetail(req, res) {
  const item = await prisma.lostFoundItem.findUnique({
    where: { id: req.params.id },
    include: {
      reporter: { select: { id: true, name: true, role: true } },
      claims:
        req.user.role === 'ADMIN' || req.user.role === 'STAFF'
          ? {
              include: { claimant: { select: { id: true, name: true, role: true } } },
              orderBy: { createdAt: 'desc' },
            }
          : {
              where: { claimantId: req.user.id },
              orderBy: { createdAt: 'desc' },
            },
    },
  });

  if (!item) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Item not found.' },
    });
  }

  // If reporter is viewing their own item, also show claim proof details without exposing claimant email/phone
  if (item.reporterId === req.user.id && req.user.role === 'STUDENT') {
    item.claims = await prisma.lostFoundClaim.findMany({
      where: { itemId: item.id },
      include: { claimant: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  res.json({ success: true, data: { item } });
}

export async function createLostFoundItem(req, res) {
  const type = requireEnum(req.body.type, TYPES, 'type');
  const title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 160 });
  const description = requireNonEmptyString(req.body.description, 'Description', { min: 5, max: 4000 });
  const category = requireNonEmptyString(req.body.category, 'Category', { min: 2, max: 80 });
  const location = requireNonEmptyString(req.body.location, 'Location', { min: 2, max: 180 });
  const itemDate = req.body.itemDate ? new Date(req.body.itemDate) : new Date();
  if (Number.isNaN(itemDate.getTime())) throw validationError('Valid date is required.');
  const imageUrl = sanitizeHttpUrl(req.body.imageUrl, 'Item Image URL');

  const created = await prisma.lostFoundItem.create({
    data: {
      type,
      title,
      description,
      category,
      location,
      itemDate,
      imageUrl,
      reporterId: req.user.id,
    },
    include: {
      reporter: { select: { id: true, name: true, role: true } },
    },
  });

  res.status(201).json({ success: true, data: { item: created } });
}

export async function updateLostFoundStatus(req, res) {
  const existing = await prisma.lostFoundItem.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Item not found.' },
    });
  }

  const canManage =
    existing.reporterId === req.user.id ||
    req.user.role === 'ADMIN' ||
    (req.user.role === 'STAFF' && req.user.permissions.includes('moderate_community'));

  if (!canManage) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Not authorized to update this item.' },
    });
  }

  const status = requireEnum(req.body.status, STATUSES, 'status');
  const updated = await prisma.lostFoundItem.update({
    where: { id: existing.id },
    data: { status },
  });

  res.json({ success: true, data: { item: updated } });
}

export async function submitLostFoundClaim(req, res) {
  const item = await prisma.lostFoundItem.findUnique({ where: { id: req.params.id } });
  if (!item) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Item not found.' },
    });
  }

  if (item.status === 'RETURNED' || item.status === 'CLOSED') {
    throw validationError('This item is already closed or returned.');
  }

  if (item.reporterId === req.user.id) {
    throw validationError('You cannot submit a claim on your own item.');
  }

  const proofDetails = requireNonEmptyString(req.body.proofDetails, 'Proof Details', {
    min: 5,
    max: 2000,
  });

  const claim = await prisma.$transaction(async (tx) => {
    const created = await tx.lostFoundClaim.create({
      data: {
        itemId: item.id,
        claimantId: req.user.id,
        proofDetails,
      },
    });
    if (item.status === 'OPEN') {
      await tx.lostFoundItem.update({
        where: { id: item.id },
        data: { status: 'CLAIMED' },
      });
    }
    return created;
  });

  await createNotification({
    userId: item.reporterId,
    category: 'LOST_FOUND',
    title: 'New Claim Submitted',
    message: `Someone submitted a claim for "${item.title}".`,
    linkUrl: '/student/lost-found',
  });

  res.status(201).json({ success: true, data: { claim } });
}

export async function reviewLostFoundClaim(req, res) {
  const claim = await prisma.lostFoundClaim.findUnique({
    where: { id: req.params.claimId },
    include: { item: true },
  });

  if (!claim) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Claim not found.' },
    });
  }

  const canReview =
    claim.item.reporterId === req.user.id ||
    req.user.role === 'ADMIN' ||
    (req.user.role === 'STAFF' && req.user.permissions.includes('moderate_community'));

  if (!canReview) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Not authorized to review this claim.' },
    });
  }

  const decision = requireEnum(req.body.status, ['APPROVED', 'REJECTED'], 'status');
  const reviewNote = optionalString(req.body.reviewNote, { max: 500 });

  const updated = await prisma.$transaction(async (tx) => {
    const updatedClaim = await tx.lostFoundClaim.update({
      where: { id: claim.id },
      data: { status: decision, reviewNote, reviewedById: req.user.id },
    });

    if (decision === 'APPROVED') {
      await tx.lostFoundItem.update({
        where: { id: claim.itemId },
        data: { status: 'RETURNED' },
      });
    }
    return updatedClaim;
  });

  await createNotification({
    userId: claim.claimantId,
    category: 'LOST_FOUND',
    title: `Claim ${decision === 'APPROVED' ? 'Approved' : 'Declined'}`,
    message: `Your claim for "${claim.item.title}" was ${decision.toLowerCase()}.`,
    linkUrl: '/student/lost-found',
  });

  res.json({ success: true, data: { claim: updated } });
}
