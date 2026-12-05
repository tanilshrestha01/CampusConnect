import { prisma } from '../database/prisma.js';
import { createNotification } from '../services/notificationService.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';
import { requireNonEmptyString, sanitizeHttpUrl } from '../validators/schemas.js';

export async function listCommunityPosts(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 12, maxLimit: 50 });
  const sort = req.query.sort === 'popular' ? 'popular' : 'latest';
  const category = (req.query.category || '').trim();
  const bookmarkedOnly = req.query.bookmarked === 'true';
  const q = (req.query.q || '').trim();

  const where = {};
  if (category) where.category = { equals: category, mode: 'insensitive' };
  if (bookmarkedOnly) where.bookmarks = { some: { userId: req.user.id } };
  if (q) {
    where.OR = [
      { content: { contains: q, mode: 'insensitive' } },
      { category: { contains: q, mode: 'insensitive' } },
    ];
  }

  const orderBy =
    sort === 'popular'
      ? [{ likes: { _count: 'desc' } }, { createdAt: 'desc' }]
      : [{ createdAt: 'desc' }];

  const [posts, total] = await Promise.all([
    prisma.communityPost.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        author: {
          select: {
            id: true,
            name: true,
            role: true,
            profile: { select: { avatarUrl: true, department: true, academicLevel: true } },
          },
        },
        likes: { select: { userId: true, reaction: true } },
        bookmarks: { where: { userId: req.user.id }, select: { id: true } },
        comments: {
          where: { parentId: null },
          orderBy: { createdAt: 'asc' },
          include: {
            author: {
              select: {
                id: true,
                name: true,
                role: true,
                profile: { select: { avatarUrl: true } },
              },
            },
            replies: {
              orderBy: { createdAt: 'asc' },
              include: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    role: true,
                    profile: { select: { avatarUrl: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.communityPost.count({ where }),
  ]);

  const enriched = posts.map((post) => ({
    ...post,
    likeCount: post.likes.length,
    isLiked: post.likes.some((l) => l.userId === req.user.id),
    isBookmarked: post.bookmarks.length > 0,
    likes: undefined,
    bookmarks: undefined,
  }));

  res.json({
    success: true,
    data: buildPaginatedResponse(enriched, total, { page, limit }),
  });
}

export async function createCommunityPost(req, res) {
  const category = requireNonEmptyString(req.body.category || 'General', 'Category', {
    min: 2,
    max: 60,
  });
  const content = requireNonEmptyString(req.body.content, 'Post Content', { min: 2, max: 5000 });
  const imageUrl = sanitizeHttpUrl(req.body.imageUrl, 'Image URL');

  const post = await prisma.communityPost.create({
    data: {
      category,
      content,
      imageUrl,
      authorId: req.user.id,
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          role: true,
          profile: { select: { avatarUrl: true, department: true, academicLevel: true } },
        },
      },
    },
  });

  res.status(201).json({
    success: true,
    data: {
      post: { ...post, likeCount: 0, isLiked: false, isBookmarked: false, comments: [] },
    },
  });
}

export async function updateCommunityPost(req, res) {
  const existing = await prisma.communityPost.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Post not found.' },
    });
  }

  if (existing.authorId !== req.user.id && req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'You can only edit your own posts.' },
    });
  }

  const content = requireNonEmptyString(req.body.content, 'Post Content', { min: 2, max: 5000 });
  const category = req.body.category
    ? requireNonEmptyString(req.body.category, 'Category', { min: 2, max: 60 })
    : existing.category;

  const updated = await prisma.communityPost.update({
    where: { id: existing.id },
    data: { content, category },
  });

  res.json({ success: true, data: { post: updated } });
}

export async function deleteCommunityPost(req, res) {
  const existing = await prisma.communityPost.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Post not found.' },
    });
  }

  const canDelete =
    existing.authorId === req.user.id ||
    req.user.role === 'ADMIN' ||
    (req.user.role === 'STAFF' && req.user.permissions.includes('moderate_community'));

  if (!canDelete) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Not authorized to delete this post.' },
    });
  }

  await prisma.communityPost.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { message: 'Post deleted.' } });
}

export async function toggleLikePost(req, res) {
  const existing = await prisma.postLike.findUnique({
    where: { postId_userId: { postId: req.params.id, userId: req.user.id } },
  });

  if (existing) {
    await prisma.postLike.delete({ where: { id: existing.id } });
    return res.json({ success: true, data: { isLiked: false } });
  }

  const post = await prisma.communityPost.findUnique({ where: { id: req.params.id } });
  if (!post) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Post not found.' },
    });
  }

  await prisma.postLike.create({
    data: { postId: post.id, userId: req.user.id, reaction: req.body.reaction || 'LIKE' },
  });

  if (post.authorId !== req.user.id) {
    await createNotification({
      userId: post.authorId,
      category: 'COMMUNITY',
      title: 'New Post Reaction',
      message: `${req.user.name} liked your community post.`,
      linkUrl: '/student/community',
    });
  }

  res.json({ success: true, data: { isLiked: true } });
}

export async function toggleBookmarkPost(req, res) {
  const existing = await prisma.postBookmark.findUnique({
    where: { postId_userId: { postId: req.params.id, userId: req.user.id } },
  });
  if (existing) {
    await prisma.postBookmark.delete({ where: { id: existing.id } });
    return res.json({ success: true, data: { isBookmarked: false } });
  }
  await prisma.postBookmark.create({
    data: { postId: req.params.id, userId: req.user.id },
  });
  res.json({ success: true, data: { isBookmarked: true } });
}

export async function addComment(req, res) {
  const post = await prisma.communityPost.findUnique({ where: { id: req.params.id } });
  if (!post) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Post not found.' },
    });
  }

  const content = requireNonEmptyString(req.body.content, 'Comment', { min: 1, max: 2000 });
  const parentId = req.body.parentId || null;

  const comment = await prisma.postComment.create({
    data: {
      postId: post.id,
      authorId: req.user.id,
      parentId,
      content,
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          role: true,
          profile: { select: { avatarUrl: true } },
        },
      },
      replies: true,
    },
  });

  if (post.authorId !== req.user.id) {
    await createNotification({
      userId: post.authorId,
      category: 'COMMUNITY',
      title: 'New Comment',
      message: `${req.user.name} commented on your post.`,
      linkUrl: '/student/community',
    });
  }

  res.status(201).json({ success: true, data: { comment } });
}
