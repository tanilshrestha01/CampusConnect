import { prisma } from '../database/prisma.js';

export async function getStudentDashboard(req, res) {
  const userId = req.user.id;
  const now = new Date();

  const [
    unreadNotifications,
    registeredEventsCount,
    myStudyGroupsCount,
    myClubsCount,
    recentAnnouncements,
    upcomingEvents,
    latestOpportunities,
    recentResources,
    studyGroupActivity,
    communityActivity,
    notifications,
  ] = await Promise.all([
    prisma.notification.count({ where: { userId, isRead: false } }),
    prisma.eventRegistration.count({ where: { userId, status: 'REGISTERED' } }),
    prisma.studyGroupMembership.count({ where: { userId, status: 'APPROVED' } }),
    prisma.clubMembership.count({ where: { userId, status: 'APPROVED' } }),
    prisma.announcement.findMany({
      where: {
        publishAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: [{ isPinned: 'desc' }, { publishAt: 'desc' }],
      take: 4,
      include: {
        author: { select: { id: true, name: true, role: true } },
        reads: { where: { userId }, select: { id: true } },
      },
    }),
    prisma.event.findMany({
      where: { startsAt: { gte: now } },
      orderBy: { startsAt: 'asc' },
      take: 4,
      include: {
        _count: { select: { registrations: true } },
        registrations: { where: { userId }, select: { id: true, status: true } },
      },
    }),
    prisma.opportunity.findMany({
      where: { deadline: { gte: now } },
      orderBy: { deadline: 'asc' },
      take: 4,
    }),
    prisma.resource.findMany({
      where: { status: 'APPROVED' },
      orderBy: { createdAt: 'desc' },
      take: 4,
      include: {
        uploader: { select: { id: true, name: true } },
      },
    }),
    prisma.studyGroupPost.findMany({
      orderBy: { createdAt: 'desc' },
      take: 4,
      include: {
        author: { select: { id: true, name: true } },
        group: { select: { id: true, name: true, subject: true } },
      },
    }),
    prisma.communityPost.findMany({
      orderBy: { createdAt: 'desc' },
      take: 4,
      include: {
        author: { select: { id: true, name: true, profile: { select: { department: true } } } },
        _count: { select: { likes: true, comments: true } },
      },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  res.json({
    success: true,
    data: {
      stats: {
        unreadNotifications,
        registeredEventsCount,
        myStudyGroupsCount,
        myClubsCount,
      },
      recentAnnouncements: recentAnnouncements.map((a) => ({
        ...a,
        isRead: a.reads.length > 0,
      })),
      upcomingEvents,
      latestOpportunities,
      recentResources,
      studyGroupActivity,
      communityActivity,
      notifications,
    },
  });
}

export async function getStaffDashboard(req, res) {
  const userId = req.user.id;
  const permissions = req.user.permissions || [];
  const now = new Date();

  const [
    myAnnouncementsCount,
    myEventsCount,
    pendingResourcesCount,
    openFeedbackCount,
    recentAnnouncements,
    upcomingEvents,
    pendingResources,
    recentFeedback,
    notifications,
  ] = await Promise.all([
    prisma.announcement.count({ where: { authorId: userId } }),
    prisma.event.count({ where: { organizerId: userId } }),
    permissions.includes('manage_resources')
      ? prisma.resource.count({ where: { status: 'PENDING' } })
      : Promise.resolve(0),
    permissions.includes('review_feedback')
      ? prisma.feedback.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } })
      : Promise.resolve(0),
    prisma.announcement.findMany({
      orderBy: { publishAt: 'desc' },
      take: 4,
      include: { author: { select: { id: true, name: true } } },
    }),
    prisma.event.findMany({
      where: { startsAt: { gte: now } },
      orderBy: { startsAt: 'asc' },
      take: 4,
      include: { _count: { select: { registrations: true } } },
    }),
    permissions.includes('manage_resources')
      ? prisma.resource.findMany({
          where: { status: 'PENDING' },
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: { uploader: { select: { id: true, name: true } } },
        })
      : Promise.resolve([]),
    permissions.includes('review_feedback')
      ? prisma.feedback.findMany({
          where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS'] } },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            id: true,
            category: true,
            subject: true,
            status: true,
            isAnonymous: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  res.json({
    success: true,
    data: {
      stats: {
        myAnnouncementsCount,
        myEventsCount,
        pendingResourcesCount,
        openFeedbackCount,
      },
      permissions,
      recentAnnouncements,
      upcomingEvents,
      pendingResources,
      recentFeedback,
      notifications,
    },
  });
}

export async function globalSearch(req, res) {
  const q = (req.query.q || '').trim();
  if (q.length < 2) {
    return res.json({
      success: true,
      data: {
        announcements: [],
        events: [],
        resources: [],
        opportunities: [],
        marketplace: [],
        studyGroups: [],
        clubs: [],
        communityPosts: [],
      },
    });
  }

  const now = new Date();
  const [
    announcements,
    events,
    resources,
    opportunities,
    marketplace,
    studyGroups,
    clubs,
    communityPosts,
  ] = await Promise.all([
    prisma.announcement.findMany({
      where: {
        publishAt: { lte: now },
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { content: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, title: true, category: true, publishAt: true },
    }),
    prisma.event.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { location: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, title: true, category: true, startsAt: true, location: true },
    }),
    prisma.resource.findMany({
      where: {
        status: 'APPROVED',
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { subject: { contains: q, mode: 'insensitive' } },
          { topic: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, title: true, subject: true, academicLevel: true },
    }),
    prisma.opportunity.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { organizer: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, title: true, type: true, organizer: true, deadline: true },
    }),
    prisma.marketplaceListing.findMany({
      where: {
        status: 'AVAILABLE',
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, title: true, price: true, category: true },
    }),
    prisma.studyGroup.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { subject: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, name: true, subject: true, academicLevel: true },
    }),
    prisma.club.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { category: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, name: true, category: true },
    }),
    prisma.communityPost.findMany({
      where: {
        OR: [
          { content: { contains: q, mode: 'insensitive' } },
          { category: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, content: true, category: true, createdAt: true },
    }),
  ]);

  res.json({
    success: true,
    data: {
      announcements,
      events,
      resources,
      opportunities,
      marketplace,
      studyGroups,
      clubs,
      communityPosts,
    },
  });
}
