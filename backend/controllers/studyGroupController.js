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

export async function listStudyGroups(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 12, maxLimit: 50 });
  const scope = req.query.scope || 'discover'; // discover | mine | recommended
  const q = (req.query.q || '').trim();

  const where = {};
  if (scope === 'mine') {
    where.memberships = { some: { userId: req.user.id, status: 'APPROVED' } };
  } else if (scope === 'recommended' && req.user.profile?.academicLevel) {
    where.academicLevel = { contains: req.user.profile.academicLevel, mode: 'insensitive' };
  }

  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { subject: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [groups, total] = await Promise.all([
    prisma.studyGroup.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        leader: { select: { id: true, name: true } },
        _count: {
          select: {
            memberships: { where: { status: 'APPROVED' } },
            posts: true,
          },
        },
        memberships: {
          where: { userId: req.user.id },
          select: { status: true, role: true },
        },
      },
    }),
    prisma.studyGroup.count({ where }),
  ]);

  const enriched = groups.map((g) => ({
    ...g,
    memberCount: g._count.memberships,
    postsCount: g._count.posts,
    myMembership: g.memberships[0] || null,
    _count: undefined,
    memberships: undefined,
  }));

  res.json({
    success: true,
    data: buildPaginatedResponse(enriched, total, { page, limit }),
  });
}

export async function getStudyGroupDetail(req, res) {
  const group = await prisma.studyGroup.findUnique({
    where: { id: req.params.id },
    include: {
      leader: { select: { id: true, name: true, email: true } },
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
        orderBy: { joinedAt: 'asc' },
      },
      posts: {
        include: {
          author: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!group) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Study group not found.' },
    });
  }

  const myMembership = group.memberships.find((m) => m.userId === req.user.id) || null;
  const isMember = myMembership?.status === 'APPROVED' || req.user.role === 'ADMIN';
  const isLeader = group.leaderId === req.user.id || req.user.role === 'ADMIN';

  res.json({
    success: true,
    data: {
      group: {
        ...group,
        myMembership,
        members: isMember
          ? group.memberships.filter((m) => m.status === 'APPROVED')
          : [],
        pendingRequests: isLeader
          ? group.memberships.filter((m) => m.status === 'PENDING')
          : [],
        posts: group.isPrivate && !isMember ? [] : group.posts,
        memberships: undefined,
      },
    },
  });
}

export async function createStudyGroup(req, res) {
  const name = requireNonEmptyString(req.body.name, 'Group Name', { min: 3, max: 140 });
  const description = requireNonEmptyString(req.body.description, 'Description', { min: 5, max: 3000 });
  const subject = requireNonEmptyString(req.body.subject, 'Subject', { min: 2, max: 120 });
  const academicLevel = requireNonEmptyString(req.body.academicLevel, 'Academic Level', {
    min: 1,
    max: 80,
  });
  const coverImageUrl = sanitizeHttpUrl(req.body.coverImageUrl, 'Cover Image URL');
  const isPrivate = req.body.isPrivate === true;

  const created = await prisma.$transaction(async (tx) => {
    const group = await tx.studyGroup.create({
      data: {
        name,
        description,
        subject,
        academicLevel,
        coverImageUrl,
        isPrivate,
        leaderId: req.user.id,
      },
    });
    await tx.studyGroupMembership.create({
      data: {
        groupId: group.id,
        userId: req.user.id,
        role: 'LEADER',
        status: 'APPROVED',
      },
    });
    return group;
  });

  res.status(201).json({ success: true, data: { group: created } });
}

export async function joinStudyGroup(req, res) {
  const group = await prisma.studyGroup.findUnique({ where: { id: req.params.id } });
  if (!group) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Study group not found.' },
    });
  }

  const existing = await prisma.studyGroupMembership.findUnique({
    where: { groupId_userId: { groupId: group.id, userId: req.user.id } },
  });

  if (existing && existing.status === 'APPROVED') {
    throw validationError('You are already a member of this study group.');
  }

  const status = group.isPrivate ? 'PENDING' : 'APPROVED';
  const membership = await prisma.studyGroupMembership.upsert({
    where: { groupId_userId: { groupId: group.id, userId: req.user.id } },
    update: { status },
    create: { groupId: group.id, userId: req.user.id, status, role: 'MEMBER' },
  });

  if (status === 'PENDING') {
    await createNotification({
      userId: group.leaderId,
      category: 'STUDY_GROUP',
      title: 'Study Group Join Request',
      message: `${req.user.name} requested to join "${group.name}".`,
      linkUrl: '/student/study-groups',
    });
  }

  res.json({ success: true, data: { membership } });
}

export async function leaveStudyGroup(req, res) {
  const group = await prisma.studyGroup.findUnique({ where: { id: req.params.id } });
  if (!group) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Study group not found.' },
    });
  }
  if (group.leaderId === req.user.id) {
    throw validationError('Group leaders cannot leave without transferring or deleting the group.');
  }

  await prisma.studyGroupMembership.deleteMany({
    where: { groupId: group.id, userId: req.user.id },
  });

  res.json({ success: true, data: { message: 'Left study group.' } });
}

export async function reviewStudyGroupRequest(req, res) {
  const group = await prisma.studyGroup.findUnique({ where: { id: req.params.id } });
  if (!group) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Study group not found.' },
    });
  }
  if (group.leaderId !== req.user.id && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Only the group leader or admin can review requests.' },
    });
  }

  const status = requireEnum(req.body.status, ['APPROVED', 'REJECTED'], 'status');
  const updated = await prisma.studyGroupMembership.update({
    where: { id: req.params.membershipId },
    data: { status },
  });

  await createNotification({
    userId: updated.userId,
    category: 'STUDY_GROUP',
    title: `Study Group Request ${status === 'APPROVED' ? 'Approved' : 'Declined'}`,
    message: `Your request to join "${group.name}" was ${status.toLowerCase()}.`,
    linkUrl: '/student/study-groups',
  });

  res.json({ success: true, data: { membership: updated } });
}

export async function createStudyGroupPost(req, res) {
  const group = await prisma.studyGroup.findUnique({ where: { id: req.params.id } });
  if (!group) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Study group not found.' },
    });
  }

  const membership = await prisma.studyGroupMembership.findUnique({
    where: { groupId_userId: { groupId: group.id, userId: req.user.id } },
  });

  if ((!membership || membership.status !== 'APPROVED') && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Join this study group before posting.' },
    });
  }

  const content = requireNonEmptyString(req.body.content, 'Post Content', { min: 2, max: 4000 });
  const attachmentUrl = sanitizeHttpUrl(req.body.attachmentUrl, 'Attachment URL');
  const attachmentName = optionalString(req.body.attachmentName, { max: 160 });

  const post = await prisma.studyGroupPost.create({
    data: {
      groupId: group.id,
      authorId: req.user.id,
      content,
      attachmentUrl,
      attachmentName,
    },
    include: {
      author: { select: { id: true, name: true } },
    },
  });

  res.status(201).json({ success: true, data: { post } });
}

export async function deleteStudyGroup(req, res) {
  const group = await prisma.studyGroup.findUnique({ where: { id: req.params.id } });
  if (!group) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Study group not found.' },
    });
  }
  if (group.leaderId !== req.user.id && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Not authorized to delete this group.' },
    });
  }
  await prisma.studyGroup.delete({ where: { id: group.id } });
  res.json({ success: true, data: { message: 'Study group deleted.' } });
}
