import { prisma } from '../database/prisma.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
  validationError,
} from '../validators/schemas.js';

const CATEGORIES = ['BOOKS', 'STATIONERY', 'ELECTRONICS', 'ACADEMIC_MATERIALS', 'OTHER'];
const CONDITIONS = ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR'];
const STATUSES = ['AVAILABLE', 'RESERVED', 'SOLD'];

export async function listMarketplace(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 12, maxLimit: 50 });
  const category = req.query.category;
  const condition = req.query.condition;
  const status = req.query.status;
  const savedOnly = req.query.saved === 'true';
  const mineOnly = req.query.mine === 'true';
  const q = (req.query.q || '').trim();

  const where = {};
  if (category && CATEGORIES.includes(category)) where.category = category;
  if (condition && CONDITIONS.includes(condition)) where.condition = condition;
  if (status && STATUSES.includes(status)) where.status = status;
  if (mineOnly) where.sellerId = req.user.id;
  if (savedOnly) where.savedBy = { some: { userId: req.user.id } };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.marketplaceListing.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            profile: { select: { department: true, academicLevel: true, avatarUrl: true } },
          },
        },
        savedBy: { where: { userId: req.user.id }, select: { id: true } },
      },
    }),
    prisma.marketplaceListing.count({ where }),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(
      items.map((item) => ({ ...item, isSaved: item.savedBy.length > 0, savedBy: undefined })),
      total,
      { page, limit }
    ),
  });
}

export async function createListing(req, res) {
  const title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 160 });
  const description = requireNonEmptyString(req.body.description, 'Description', { min: 5, max: 4000 });
  const price = Number(req.body.price);
  if (!Number.isFinite(price) || price < 0 || price > 100000) {
    throw validationError('Please enter a valid price between 0 and 100,000.');
  }
  const condition = requireEnum(req.body.condition || 'GOOD', CONDITIONS, 'condition');
  const category = requireEnum(req.body.category || 'BOOKS', CATEGORIES, 'category');
  const imageUrl = sanitizeHttpUrl(req.body.imageUrl, 'Product Image URL');

  const created = await prisma.marketplaceListing.create({
    data: {
      title,
      description,
      price,
      condition,
      category,
      imageUrl,
      sellerId: req.user.id,
    },
    include: {
      seller: {
        select: {
          id: true,
          name: true,
          profile: { select: { department: true, academicLevel: true, avatarUrl: true } },
        },
      },
    },
  });

  res.status(201).json({ success: true, data: { listing: { ...created, isSaved: false } } });
}

export async function updateListing(req, res) {
  const existing = await prisma.marketplaceListing.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Listing not found.' },
    });
  }

  const canEdit = existing.sellerId === req.user.id || req.user.role === 'ADMIN';
  if (!canEdit) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'You can only edit your own listings.' },
    });
  }

  const data = {};
  if (req.body.title) data.title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 160 });
  if (req.body.description) data.description = requireNonEmptyString(req.body.description, 'Description', { min: 5, max: 4000 });
  if (req.body.price !== undefined) {
    const price = Number(req.body.price);
    if (!Number.isFinite(price) || price < 0) throw validationError('Invalid price.');
    data.price = price;
  }
  if (req.body.condition) data.condition = requireEnum(req.body.condition, CONDITIONS, 'condition');
  if (req.body.category) data.category = requireEnum(req.body.category, CATEGORIES, 'category');
  if (req.body.status) data.status = requireEnum(req.body.status, STATUSES, 'status');

  const updated = await prisma.marketplaceListing.update({
    where: { id: existing.id },
    data,
  });

  res.json({ success: true, data: { listing: updated } });
}

export async function deleteListing(req, res) {
  const existing = await prisma.marketplaceListing.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Listing not found.' },
    });
  }

  const canDelete =
    existing.sellerId === req.user.id ||
    req.user.role === 'ADMIN' ||
    (req.user.role === 'STAFF' && req.user.permissions.includes('moderate_community'));

  if (!canDelete) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Not authorized to delete this listing.' },
    });
  }

  await prisma.marketplaceListing.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { message: 'Listing deleted.' } });
}

export async function toggleSaveListing(req, res) {
  const existing = await prisma.savedListing.findUnique({
    where: { listingId_userId: { listingId: req.params.id, userId: req.user.id } },
  });

  if (existing) {
    await prisma.savedListing.delete({ where: { id: existing.id } });
    return res.json({ success: true, data: { isSaved: false } });
  }

  await prisma.savedListing.create({
    data: { listingId: req.params.id, userId: req.user.id },
  });

  res.json({ success: true, data: { isSaved: true } });
}
