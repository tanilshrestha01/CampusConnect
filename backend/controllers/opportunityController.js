import { prisma } from '../database/prisma.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  optionalString,
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
  validationError,
} from '../validators/schemas.js';

const TYPES = ['SCHOLARSHIP', 'INTERNSHIP', 'HACKATHON', 'COMPETITION', 'WORKSHOP', 'SEMINAR'];

export async function listOpportunities(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 12, maxLimit: 50 });
  const type = req.query.type;
  const savedOnly = req.query.saved === 'true';
  const includeExpired = req.query.includeExpired === 'true';
  const q = (req.query.q || '').trim();

  const where = {};
  if (type && TYPES.includes(type)) where.type = type;
  if (!includeExpired) where.deadline = { gte: new Date() };
  if (savedOnly) where.savedBy = { some: { userId: req.user.id } };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { organizer: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      skip,
      take: limit,
      orderBy: { deadline: 'asc' },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        savedBy: { where: { userId: req.user.id }, select: { id: true } },
      },
    }),
    prisma.opportunity.count({ where }),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(
      items.map((o) => ({ ...o, isSaved: o.savedBy.length > 0, savedBy: undefined })),
      total,
      { page, limit }
    ),
  });
}

export async function createOpportunity(req, res) {
  const type = requireEnum(req.body.type, TYPES, 'type');
  const title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 200 });
  const description = requireNonEmptyString(req.body.description, 'Description', { min: 10, max: 8000 });
  const organizer = requireNonEmptyString(req.body.organizer, 'Organizer', { min: 2, max: 160 });
  const eligibility = requireNonEmptyString(req.body.eligibility, 'Eligibility', { min: 2, max: 1000 });
  const instructions = optionalString(req.body.instructions, { max: 3000 });
  const applicationUrl = sanitizeHttpUrl(req.body.applicationUrl, 'Application Link');
  const attachmentUrl = sanitizeHttpUrl(req.body.attachmentUrl, 'Attachment URL');
  const deadline = new Date(req.body.deadline);
  if (Number.isNaN(deadline.getTime())) throw validationError('Valid deadline date is required.');

  const created = await prisma.opportunity.create({
    data: {
      type,
      title,
      description,
      organizer,
      eligibility,
      instructions,
      applicationUrl,
      attachmentUrl,
      deadline,
      createdById: req.user.id,
    },
  });

  res.status(201).json({ success: true, data: { opportunity: created } });
}

export async function deleteOpportunity(req, res) {
  const existing = await prisma.opportunity.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Opportunity not found.' },
    });
  }
  await prisma.opportunity.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { message: 'Opportunity removed.' } });
}

export async function toggleSaveOpportunity(req, res) {
  const existing = await prisma.savedOpportunity.findUnique({
    where: { opportunityId_userId: { opportunityId: req.params.id, userId: req.user.id } },
  });

  if (existing) {
    await prisma.savedOpportunity.delete({ where: { id: existing.id } });
    return res.json({ success: true, data: { isSaved: false } });
  }

  await prisma.savedOpportunity.create({
    data: { opportunityId: req.params.id, userId: req.user.id },
  });

  res.json({ success: true, data: { isSaved: true } });
}
