import { prisma } from '../database/prisma.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import {
  optionalString,
  requireEnum,
  requireNonEmptyString,
  sanitizeHttpUrl,
  validationError,
} from '../validators/schemas.js';

const CATEGORIES = ['ACADEMIC', 'CULTURAL', 'SPORTS', 'TECHNICAL', 'WORKSHOP', 'SEMINAR', 'OTHER'];

export async function listEvents(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 12, maxLimit: 50 });
  const category = req.query.category;
  const q = (req.query.q || '').trim();
  const mineOnly = req.query.mine === 'true';
  const featuredOnly = req.query.featured === 'true';

  const where = {};
  if (category && CATEGORIES.includes(category)) where.category = category;
  if (featuredOnly) where.isFeatured = true;
  if (mineOnly) {
    where.registrations = { some: { userId: req.user.id, status: 'REGISTERED' } };
  }
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { location: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ isFeatured: 'desc' }, { startsAt: 'asc' }],
      include: {
        organizer: { select: { id: true, name: true, role: true } },
        _count: { select: { registrations: { where: { status: 'REGISTERED' } } } },
        registrations: { where: { userId: req.user.id }, select: { id: true, status: true, attended: true } },
      },
    }),
    prisma.event.count({ where }),
  ]);

  const enriched = events.map((ev) => ({
    ...ev,
    registeredCount: ev._count.registrations,
    isRegistered: ev.registrations.some((r) => r.status === 'REGISTERED'),
    myRegistration: ev.registrations[0] || null,
    _count: undefined,
    registrations: undefined,
  }));

  res.json({
    success: true,
    data: buildPaginatedResponse(enriched, total, { page, limit }),
  });
}

export async function getEventDetail(req, res) {
  const event = await prisma.event.findUnique({
    where: { id: req.params.id },
    include: {
      organizer: { select: { id: true, name: true, role: true } },
      _count: { select: { registrations: { where: { status: 'REGISTERED' } } } },
      registrations: {
        where: { userId: req.user.id },
        select: { id: true, status: true, attended: true, registeredAt: true },
      },
    },
  });

  if (!event) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Event not found.' },
    });
  }

  let attendees = undefined;
  if (req.user.role === 'ADMIN' || req.user.role === 'STAFF') {
    attendees = await prisma.eventRegistration.findMany({
      where: { eventId: event.id, status: 'REGISTERED' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            profile: { select: { studentId: true, department: true } },
          },
        },
      },
      orderBy: { registeredAt: 'asc' },
    });
  }

  res.json({
    success: true,
    data: {
      event: {
        ...event,
        registeredCount: event._count.registrations,
        isRegistered: event.registrations.some((r) => r.status === 'REGISTERED'),
        myRegistration: event.registrations[0] || null,
        attendees,
        _count: undefined,
        registrations: undefined,
      },
    },
  });
}

export async function createEvent(req, res) {
  const title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 200 });
  const description = requireNonEmptyString(req.body.description, 'Description', { min: 10, max: 8000 });
  const category = requireEnum(req.body.category || 'ACADEMIC', CATEGORIES, 'category');
  const location = requireNonEmptyString(req.body.location, 'Location', { min: 2, max: 200 });
  const startsAt = new Date(req.body.startsAt);
  if (Number.isNaN(startsAt.getTime())) throw validationError('Valid start date/time is required.');
  const endsAt = req.body.endsAt ? new Date(req.body.endsAt) : null;
  const capacity = Math.max(1, Math.min(10000, Number.parseInt(req.body.capacity, 10) || 100));
  const isFeatured = req.body.isFeatured === true;
  const imageUrl = sanitizeHttpUrl(req.body.imageUrl, 'Event Image URL');
  const attachmentUrl = sanitizeHttpUrl(req.body.attachmentUrl, 'Attachment URL');
  const organizerName = optionalString(req.body.organizerName, { max: 140 }) || req.user.name;

  const created = await prisma.event.create({
    data: {
      title,
      description,
      category,
      location,
      startsAt,
      endsAt,
      capacity,
      isFeatured,
      imageUrl,
      attachmentUrl,
      organizerName,
      organizerId: req.user.id,
    },
  });

  await recordAuditLog({
    actorId: req.user.id,
    action: 'EVENT_CREATED',
    targetType: 'EVENT',
    targetId: created.id,
    metadata: { title, startsAt },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: { event: created } });
}

export async function updateEvent(req, res) {
  const existing = await prisma.event.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Event not found.' },
    });
  }

  const data = {};
  if (req.body.title) data.title = requireNonEmptyString(req.body.title, 'Title', { min: 3, max: 200 });
  if (req.body.description) data.description = requireNonEmptyString(req.body.description, 'Description', { min: 10, max: 8000 });
  if (req.body.category) data.category = requireEnum(req.body.category, CATEGORIES, 'category');
  if (req.body.location) data.location = requireNonEmptyString(req.body.location, 'Location', { min: 2, max: 200 });
  if (req.body.startsAt) data.startsAt = new Date(req.body.startsAt);
  if (req.body.endsAt !== undefined) data.endsAt = req.body.endsAt ? new Date(req.body.endsAt) : null;
  if (req.body.capacity) data.capacity = Math.max(1, Math.min(10000, Number.parseInt(req.body.capacity, 10) || 100));
  if (typeof req.body.isFeatured === 'boolean') data.isFeatured = req.body.isFeatured;

  const updated = await prisma.event.update({
    where: { id: existing.id },
    data,
  });

  res.json({ success: true, data: { event: updated } });
}

export async function deleteEvent(req, res) {
  const existing = await prisma.event.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Event not found.' },
    });
  }

  await prisma.event.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { message: 'Event deleted.' } });
}

export async function registerForEvent(req, res) {
  const eventId = req.params.id;
  const userId = req.user.id;

  const registration = await prisma.$transaction(
    async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        const err = new Error('Event not found.');
        err.statusCode = 404;
        throw err;
      }

      const existing = await tx.eventRegistration.findUnique({
        where: { eventId_userId: { eventId, userId } },
      });

      if (existing && existing.status === 'REGISTERED') {
        const err = new Error('You are already registered for this event.');
        err.statusCode = 409;
        throw err;
      }

      const count = await tx.eventRegistration.count({
        where: { eventId, status: 'REGISTERED' },
      });

      if (count >= event.capacity) {
        const err = new Error('This event has reached full capacity.');
        err.statusCode = 409;
        throw err;
      }

      if (existing) {
        return tx.eventRegistration.update({
          where: { id: existing.id },
          data: { status: 'REGISTERED' },
        });
      }

      return tx.eventRegistration.create({
        data: { eventId, userId, status: 'REGISTERED' },
      });
    },
    { isolationLevel: 'Serializable' }
  );

  await createNotification({
    userId,
    category: 'EVENT',
    title: 'Event Registration Confirmed',
    message: 'Your seat has been reserved. View details in My Registered Events.',
    linkUrl: '/student/events',
  });

  res.status(201).json({ success: true, data: { registration } });
}

export async function cancelEventRegistration(req, res) {
  const existing = await prisma.eventRegistration.findUnique({
    where: {
      eventId_userId: { eventId: req.params.id, userId: req.user.id },
    },
  });

  if (!existing || existing.status !== 'REGISTERED') {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_REGISTERED', message: 'Active registration not found.' },
    });
  }

  await prisma.eventRegistration.update({
    where: { id: existing.id },
    data: { status: 'CANCELLED' },
  });

  res.json({ success: true, data: { message: 'Event registration cancelled.' } });
}

export async function markEventAttendance(req, res) {
  const { registrationId } = req.params;
  const attended = req.body.attended === true;

  const updated = await prisma.eventRegistration.update({
    where: { id: registrationId },
    data: { attended },
  });

  res.json({ success: true, data: { registration: updated } });
}
