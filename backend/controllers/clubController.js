import { prisma } from '../database/prisma.js';
import { createNotification } from '../services/notificationService.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
} from '../validators/schemas.js';

export async function listClubs(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 12, maxLimit: 50 });
  const category = (req.query.category || '').trim();
  const mineOnly = req.query.mine === 'true';
  const q = (req.query.q || '').trim();

  const where = {};
  if (category) where.category = { equals: category, mode: 'insensitive' };
  if (mineOnly) where.memberships = { some: { userId: req.user.id, status: 'APPROVED' } };
  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { category: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [clubs, total] = await Promise.all([
    prisma.club.findMany({
      where,
      skip,
      take: limit,
      orderBy: { name: 'asc' },
      include: {
        organizer: { select: { id: true, name: true } },
        _count: { select: { memberships: { where: { status: 'APPROVED' } }, activities: true } },
        memberships: { where: { userId: req.user.id }, select: { status: true, role: true } },
      },
    }),
    prisma.club.count({ where }),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResponse(
      clubs.map((c) => ({
        ...c,
        memberCount: c._count.memberships,
        activityCount: c._count.activities,
        myMembership: c.memberships[0] || null,
        _count: undefined,
        memberships: undefined,
      })),
      total,
      { page, limit }
    ),
  });
}

export async function getClubDetail(req, res) {
  const club = await prisma.club.findUnique({
    where: { id: req.params.id },
    include: {
      organizer: { select: { id: true, name: true } },
      memberships: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              profile: { select: { department: true, academicLevel: true } },
            },
          },
        },
      },
      activities: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!club) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Club not found.' },
    });
  }

  const isOrganizerOrAdmin = club.organizerId === req.user.id || req.user.role === 'ADMIN';
  const myMembership = club.memberships.find((m) => m.userId === req.user.id) || null;

  res.json({
    success: true,
    data: {
      club: {
        ...club,
        myMembership,
        members: club.memberships.filter((m) => m.status === 'APPROVED'),
        pendingRequests: isOrganizerOrAdmin
          ? club.memberships.filter((m) => m.status === 'PENDING')
          : [],
        memberships: undefined,
      },
    },
  });
}

export async function createClub(req, res) {
  const name = requireNonEmptyString(req.body.name, 'Club Name', { min: 3, max: 140 });
  const description = requireNonEmptyString(req.body.description, 'Description', { min: 10, max: 5000 });
  const category = requireNonEmptyString(req.body.category, 'Category', { min: 2, max: 80 });
  const logoUrl = sanitizeHttpUrl(req.body.logoUrl, 'Logo URL');
  const coverImageUrl = sanitizeHttpUrl(req.body.coverImageUrl, 'Cover Image URL');

  const created = await prisma.$transaction(async (tx) => {
    const club = await tx.club.create({
      data: {
        name,
        description,
        category,
        logoUrl,
        coverImageUrl,
        organizerId: req.user.id,
      },
    });
    await tx.clubMembership.create({
      data: {
        clubId: club.id,
        userId: req.user.id,
        role: 'ORGANIZER',
        status: 'APPROVED',
      },
    });
    return club;
  });

  res.status(201).json({ success: true, data: { club: created } });
}

export async function requestJoinClub(req, res) {
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Club not found.' },
    });
  }

  const membership = await prisma.clubMembership.upsert({
    where: { clubId_userId: { clubId: club.id, userId: req.user.id } },
    update: { status: 'PENDING' },
    create: { clubId: club.id, userId: req.user.id, status: 'PENDING', role: 'MEMBER' },
  });

  await createNotification({
    userId: club.organizerId,
    category: 'CLUB',
    title: 'Club Membership Request',
    message: `${req.user.name} applied to join ${club.name}.`,
    linkUrl: '/student/clubs',
  });

  res.json({ success: true, data: { membership } });
}

export async function reviewClubMembership(req, res) {
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Club not found.' },
    });
  }

  if (club.organizerId !== req.user.id && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Only club organizers or admins can approve members.' },
    });
  }

  const status = requireEnum(req.body.status, ['APPROVED', 'REJECTED'], 'status');
  const updated = await prisma.clubMembership.update({
    where: { id: req.params.membershipId },
    data: { status },
  });

  await createNotification({
    userId: updated.userId,
    category: 'CLUB',
    title: `Club Application ${status === 'APPROVED' ? 'Approved' : 'Declined'}`,
    message: `Your membership request for ${club.name} was ${status.toLowerCase()}.`,
    linkUrl: '/student/clubs',
  });

  res.json({ success: true, data: { membership: updated } });
}

export async function createClubActivity(req, res) {
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Club not found.' },
    });
  }

  if (club.organizerId !== req.user.id && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Only club organizers or admins can post club activities.' },
    });
  }

  const kind = requireEnum(req.body.kind || 'ACTIVITY', ['ACTIVITY', 'ANNOUNCEMENT', 'EVENT'], 'kind');
  const title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 180 });
  const description = requireNonEmptyString(req.body.description, 'Description', { min: 5, max: 4000 });
  const eventDate = req.body.eventDate ? new Date(req.body.eventDate) : null;

  const activity = await prisma.clubActivity.create({
    data: { clubId: club.id, kind, title, description, eventDate },
  });

  res.status(201).json({ success: true, data: { activity } });
}

export async function deleteClub(req, res) {
  await prisma.club.delete({ where: { id: req.params.id } });
  res.json({ success: true, data: { message: 'Club removed.' } });
}
