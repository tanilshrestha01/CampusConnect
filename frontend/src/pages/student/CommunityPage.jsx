import { Bookmark, Edit3, Flag, Heart, MessageCircle, Search, Share2, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  ConfirmDialog,
  EmptyState,
  FileUploadControl,
  ImageWithFallback,
  LoadingRows,
  ReportModal,
  StatusNotice,
  formatDateTime,
} from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

const POST_CATEGORIES = ['General', 'Academics', 'Campus Life', 'Tech & Projects', 'Questions'];

export function CommunityPage() {
  const { user, hasPermission } = useAuth();
  const [posts, setPosts] = useState([]);
  const [sort, setSort] = useState('latest'); // latest | popular
  const [categoryFilter, setCategoryFilter] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const [newPost, setNewPost] = useState({ category: 'General', content: '', imageUrl: '' });
  const [posting, setPosting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [commentInputs, setCommentInputs] = useState({});
  const [replyInputs, setReplyInputs] = useState({});
  const [activeReplyBox, setActiveReplyBox] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sort, limit: '25' });
      if (categoryFilter) params.set('category', categoryFilter);
      if (bookmarkedOnly) params.set('bookmarked', 'true');
      if (search.trim()) params.set('q', search.trim());
      const data = await apiRequest(`/api/v1/community/posts?${params.toString()}`);
      setPosts(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [sort, categoryFilter, bookmarkedOnly, search]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!newPost.content.trim()) return;
    setPosting(true);
    try {
      await apiRequest('/api/v1/community/posts', { method: 'POST', body: newPost });
      setNewPost({ category: 'General', content: '', imageUrl: '' });
      loadPosts();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId) => {
    const res = await apiRequest(`/api/v1/community/posts/${postId}/like`, { method: 'POST', body: {} });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, isLiked: res.isLiked, likeCount: p.likeCount + (res.isLiked ? 1 : -1) }
          : p
      )
    );
  };

  const handleBookmark = async (postId) => {
    const res = await apiRequest(`/api/v1/community/posts/${postId}/bookmark`, { method: 'POST', body: {} });
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, isBookmarked: res.isBookmarked } : p)));
  };

  const handleAddComment = async (postId, parentId = null) => {
    const text = parentId ? replyInputs[parentId] : commentInputs[postId];
    if (!text?.trim()) return;
    await apiRequest(`/api/v1/community/posts/${postId}/comments`, {
      method: 'POST',
      body: { content: text.trim(), parentId },
    });
    if (parentId) {
      setReplyInputs((r) => ({ ...r, [parentId]: '' }));
      setActiveReplyBox(null);
    } else {
      setCommentInputs((c) => ({ ...c, [postId]: '' }));
    }
    loadPosts();
  };

  const handleSaveEdit = async (postId) => {
    await apiRequest(`/api/v1/community/posts/${postId}`, {
      method: 'PATCH',
      body: { content: editContent },
    });
    setEditingId(null);
    loadPosts();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiRequest(`/api/v1/community/posts/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    loadPosts();
  };

  const handleShare = (post) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${window.location.origin}/student/community?post=${post.id}`);
      setNotice({ type: 'success', message: 'Post link copied to clipboard.' });
    }
  };

  return (
    <DashboardShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Student Community</h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Share campus updates, project demos, study tips, and thoughtful discussions with verified peers.
          </p>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {/* Composer */}
        <form
          onSubmit={handleCreatePost}
          className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <textarea
            rows={3}
            required
            value={newPost.content}
            onChange={(e) => setNewPost((p) => ({ ...p, content: e.target.value }))}
            placeholder="Share something helpful with the campus community..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={newPost.category}
                onChange={(e) => setNewPost((p) => ({ ...p, category: e.target.value }))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium"
              >
                {POST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <FileUploadControl
                kind="image"
                folder="campusconnect/community"
                label="Attach Image"
                value={newPost.imageUrl}
                onChange={(url) => setNewPost((p) => ({ ...p, imageUrl: url }))}
              />
            </div>
            <button
              type="submit"
              disabled={posting}
              className="rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {posting ? 'Posting...' : 'Publish Post'}
            </button>
          </div>
        </form>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setSort('latest')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${sort === 'latest' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Latest
              </button>
              <button
                type="button"
                onClick={() => setSort('popular')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${sort === 'popular' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Popular
              </button>
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
            >
              <option value="">All Topics</option>
              {POST_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setBookmarkedOnly((v) => !v)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                bookmarkedOnly ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              Bookmarked
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search feed..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={3} />
        ) : posts.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No community posts yet"
            description="Start the conversation by sharing an update or campus question above."
          />
        ) : (
          <div className="space-y-5">
            {posts.map((post) => {
              const isAuthor = post.authorId === user?.id;
              const canDelete = isAuthor || hasPermission('moderate_community');
              return (
                <article
                  key={post.id}
                  className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="font-semibold text-sm text-[#111827] dark:text-white">
                        {post.author?.name}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {post.category}
                        {post.author?.profile?.department ? ` · ${post.author.profile.department}` : ''}
                        {' · '}
                        {formatDateTime(post.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isAuthor && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(post.id);
                            setEditContent(post.content);
                          }}
                          aria-label="Edit post"
                          className="rounded-lg p-1.5 text-slate-400 hover:text-[#2563EB]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(post)}
                          aria-label="Delete post"
                          className="rounded-lg p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReportTarget({ type: 'COMMUNITY_POST', id: post.id, label: post.content.slice(0, 60) })}
                        aria-label="Report post"
                        className="rounded-lg p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Flag className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {editingId === post.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(post.id)}
                          className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {post.content}
                    </p>
                  )}

                  {post.imageUrl && (
                    <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                      <ImageWithFallback
                        src={post.imageUrl}
                        alt="Community post"
                        className="max-h-96 w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between border-y border-slate-100 dark:border-slate-800 py-2.5 text-xs text-slate-500">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleLike(post.id)}
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          post.isLiked ? 'text-red-600' : 'hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${post.isLiked ? 'fill-current' : ''}`} />
                        <span className="font-mono tabular-nums">{post.likeCount}</span>
                      </button>
                      <span className="inline-flex items-center gap-1.5">
                        <MessageCircle className="h-4 w-4" />
                        <span className="font-mono tabular-nums">{post.comments?.length || 0}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleBookmark(post.id)}
                        className={`inline-flex items-center gap-1 ${post.isBookmarked ? 'text-[#2563EB] font-semibold' : ''}`}
                      >
                        <Bookmark className="h-4 w-4" />
                        <span>{post.isBookmarked ? 'Saved' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShare(post)}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <Share2 className="h-4 w-4" />
                        <span>Share</span>
                      </button>
                    </div>
                  </div>

                  {/* Comments & Replies */}
                  <div className="space-y-3">
                    {post.comments?.map((c) => (
                      <div key={c.id} className="space-y-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{c.author?.name}</span>
                          <span className="text-slate-400">{formatDateTime(c.createdAt)}</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">{c.content}</p>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setActiveReplyBox(activeReplyBox === c.id ? null : c.id)}
                            className="font-medium text-[#2563EB] hover:underline"
                          >
                            Reply
                          </button>
                        </div>

                        {activeReplyBox === c.id && (
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              value={replyInputs[c.id] || ''}
                              onChange={(e) => setReplyInputs((r) => ({ ...r, [c.id]: e.target.value }))}
                              placeholder="Write a reply..."
                              className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddComment(post.id, c.id)}
                              className="rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Reply
                            </button>
                          </div>
                        )}

                        {c.replies?.length > 0 && (
                          <div className="mt-2 space-y-2 border-t border-slate-200 dark:border-slate-700 pt-2 pl-3">
                            {c.replies.map((rep) => (
                              <div key={rep.id}>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">{rep.author?.name}: </span>
                                <span className="text-slate-700 dark:text-slate-300">{rep.content}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={commentInputs[post.id] || ''}
                        onChange={(e) => setCommentInputs((c) => ({ ...c, [post.id]: e.target.value }))}
                        placeholder="Add a comment..."
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(post.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Comment
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
          danger
          title="Delete Post"
          message="Permanently delete this community post and its comments?"
          confirmLabel="Delete"
        />

        <ReportModal
          open={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType={reportTarget?.type || 'COMMUNITY_POST'}
          targetId={reportTarget?.id}
          targetLabel={reportTarget?.label}
        />
      </div>
    </DashboardShell>
  );
}
