import { env } from '../config/env.js';
import { prisma } from '../database/prisma.js';
import { uploadFileToCloudinary } from '../services/cloudinaryService.js';
import { createNotification } from '../services/notificationService.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  optionalString,
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
  validationError,
} from '../validators/schemas.js';

export async function listResources(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 12, maxLimit: 50 });
  const subject = (req.query.subject || '').trim();
  const academicLevel = (req.query.academicLevel || '').trim();
  const sort = req.query.sort === 'popular' ? 'popular' : 'recent';
  const bookmarkedOnly = req.query.bookmarked === 'true';
  const statusFilter = req.query.status;
  const q = (req.query.q || '').trim();

  const canViewAllStatuses =
    req.user.role === 'ADMIN' ||
    (req.user.role === 'STAFF' && req.user.permissions.includes('manage_resources'));

  const where = {};
  if (canViewAllStatuses && statusFilter && ['PENDING', 'APPROVED', 'REJECTED'].includes(statusFilter)) {
    where.status = statusFilter;
  } else if (!canViewAllStatuses) {
    where.OR = [{ status: 'APPROVED' }, { uploaderId: req.user.id }];
  }

  if (subject) where.subject = { contains: subject, mode: 'insensitive' };
  if (academicLevel) where.academicLevel = { contains: academicLevel, mode: 'insensitive' };
  if (bookmarkedOnly) where.bookmarks = { some: { userId: req.user.id } };
  if (q) {
    where.AND = [
      {
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { subject: { contains: q, mode: 'insensitive' } },
          { topic: { contains: q, mode: 'insensitive' } },
        ],
      },
    ];
  }

  const orderBy = sort === 'popular' ? { downloadsCount: 'desc' } : { createdAt: 'desc' };

  const [items, total] = await Promise.all([
    prisma.resource.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        uploader: { select: { id: true, name: true, role: true } },
        bookmarks: { where: { userId: req.user.id }, select: { id: true } },
        ratings: { select: { rating: true, userId: true } },
      },
    }),
    prisma.resource.count({ where }),
  ]);

  const enriched = items.map((r) => {
    const avgRating =
      r.ratings.length > 0
        ? Number((r.ratings.reduce((sum, item) => sum + item.rating, 0) / r.ratings.length).toFixed(1))
        : 0;
    const myRating = r.ratings.find((item) => item.userId === req.user.id)?.rating || 0;
    return {
      ...r,
      isBookmarked: r.bookmarks.length > 0,
      avgRating,
      ratingCount: r.ratings.length,
      myRating,
      bookmarks: undefined,
      ratings: undefined,
    };
  });

  res.json({
    success: true,
    data: buildPaginatedResponse(enriched, total, { page, limit }),
  });
}

export async function createResource(req, res) {
  const title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 200 });
  const description = optionalString(req.body.description, { max: 3000 });
  const subject = requireNonEmptyString(req.body.subject, 'Subject', { min: 2, max: 120 });
  const academicLevel = requireNonEmptyString(req.body.academicLevel, 'Academic Level', {
    min: 1,
    max: 80,
  });
  const topic = requireNonEmptyString(req.body.topic, 'Topic / Chapter', { min: 2, max: 140 });

  let fileUrl = sanitizeHttpUrl(req.body.fileUrl, 'Resource File URL');
  let fileName = optionalString(req.body.fileName, { max: 180 }) || title;
  let fileType = optionalString(req.body.fileType, { max: 80 }) || 'application/pdf';
  let fileSize = Number.parseInt(req.body.fileSize, 10) || 0;

  if (req.files && req.files.length > 0) {
    const uploaded = await uploadFileToCloudinary(req.files[0], {
      folder: 'campusconnect/resources',
      kind: 'document',
      uploadedById: req.user.id,
    });
    fileUrl = uploaded.url;
    fileName = uploaded.originalName;
    fileType = uploaded.mimeType;
    fileSize = uploaded.sizeBytes;
  }

  if (!fileUrl) {
    throw validationError('Please upload a PDF or document file (or provide a valid resource URL).');
  }

  const config = await prisma.systemConfig.findUnique({ where: { id: 'singleton' } });
  const autoApprove =
    req.user.role === 'ADMIN' ||
    req.user.role === 'STAFF' ||
    config?.requireResourceApproval === false;

  const created = await prisma.resource.create({
    data: {
      title,
      description,
      subject,
      academicLevel,
      topic,
      fileUrl,
      fileName,
      fileType,
      fileSize,
      status: autoApprove ? 'APPROVED' : 'PENDING',
      uploaderId: req.user.id,
    },
    include: {
      uploader: { select: { id: true, name: true, role: true } },
    },
  });

  res.status(201).json({ success: true, data: { resource: created } });
}

export async function recordResourceDownload(req, res) {
  const resource = await prisma.resource.findUnique({ where: { id: req.params.id } });
  if (!resource) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Resource not found.' },
    });
  }

  if (
    resource.status !== 'APPROVED' &&
    resource.uploaderId !== req.user.id &&
    req.user.role === 'STUDENT'
  ) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Resource is awaiting approval.' },
    });
  }

  const updated = await prisma.resource.update({
    where: { id: resource.id },
    data: { downloadsCount: { increment: 1 } },
  });

  res.json({
    success: true,
    data: { fileUrl: updated.fileUrl, downloadsCount: updated.downloadsCount },
  });
}

export async function serveResourceFile(req, res) {
  const resource = await prisma.resource.findUnique({ where: { id: req.params.id } });
  if (!resource) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Resource not found.' },
    });
  }

  if (
    resource.status !== 'APPROVED' &&
    resource.uploaderId !== req.user.id &&
    req.user.role === 'STUDENT'
  ) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Resource is awaiting approval.' },
    });
  }

  let fileUrl;
  try {
    fileUrl = new URL(resource.fileUrl);
  } catch {
    return res.status(422).json({
      success: false,
      error: { code: 'INVALID_FILE_URL', message: 'This resource file URL is invalid.' },
    });
  }

  const cloudName = env.cloudinary.cloudName;
  if (
    fileUrl.hostname !== 'res.cloudinary.com' ||
    !cloudName ||
    !fileUrl.pathname.startsWith(`/${cloudName}/raw/upload/`)
  ) {
    return res.status(422).json({
      success: false,
      error: { code: 'UNSUPPORTED_FILE_SOURCE', message: 'This resource cannot be served as an uploaded file.' },
    });
  }

  const upstream = await fetch(fileUrl);
  if (!upstream.ok) {
    const err = new Error(`Cloudinary could not return this resource file (HTTP ${upstream.status}).`);
    err.statusCode = 502;
    throw err;
  }

  const safeName = String(resource.fileName || 'resource')
    .replace(/[\\/"\r\n]/g, '_')
    .trim() || 'resource';
  const asciiName = safeName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const disposition = req.query.inline === 'true' ? 'inline' : 'attachment';

  res.setHeader('Content-Type', resource.fileType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`
  );
  res.setHeader('Cache-Control', 'private, no-store');
  const contentLength = upstream.headers.get('content-length');
  if (contentLength) res.setHeader('Content-Length', contentLength);
  res.end(Buffer.from(await upstream.arrayBuffer()));
}

export async function toggleBookmarkResource(req, res) {
  const existing = await prisma.resourceBookmark.findUnique({
    where: { resourceId_userId: { resourceId: req.params.id, userId: req.user.id } },
  });
  if (existing) {
    await prisma.resourceBookmark.delete({ where: { id: existing.id } });
    return res.json({ success: true, data: { isBookmarked: false } });
  }
  await prisma.resourceBookmark.create({
    data: { resourceId: req.params.id, userId: req.user.id },
  });
  res.json({ success: true, data: { isBookmarked: true } });
}

export async function rateResource(req, res) {
  const rating = Number.parseInt(req.body.rating, 10);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw validationError('Rating must be a whole number from 1 to 5.');
  }

  await prisma.resourceRating.upsert({
    where: { resourceId_userId: { resourceId: req.params.id, userId: req.user.id } },
    update: { rating },
    create: { resourceId: req.params.id, userId: req.user.id, rating },
  });

  res.json({ success: true, data: { rating } });
}

export async function approveOrRejectResource(req, res) {
  const status = requireEnum(req.body.status, ['APPROVED', 'REJECTED'], 'status');
  const updated = await prisma.resource.update({
    where: { id: req.params.id },
    data: { status },
  });

  await createNotification({
    userId: updated.uploaderId,
    category: 'RESOURCE',
    title: `Resource ${status === 'APPROVED' ? 'Approved' : 'Declined'}`,
    message: `"${updated.title}" has been ${status.toLowerCase()}.`,
    linkUrl: '/student/resources',
  });

  res.json({ success: true, data: { resource: updated } });
}

export async function deleteResource(req, res) {
  const existing = await prisma.resource.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Resource not found.' },
    });
  }
  const canDelete =
    existing.uploaderId === req.user.id ||
    req.user.role === 'ADMIN' ||
    (req.user.role === 'STAFF' && req.user.permissions.includes('manage_resources'));
  if (!canDelete) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Not authorized to remove this resource.' },
    });
  }
  await prisma.resource.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { message: 'Resource deleted.' } });
}
