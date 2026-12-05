import { Lock, Plus, Search, Send, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  EmptyState,
  FileUploadControl,
  LoadingRows,
  Modal,
  StatusNotice,
  formatDateTime,
} from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

export function StudyGroupsPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [scope, setScope] = useState('discover'); // discover | mine | recommended
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeGroup, setActiveGroup] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [postContent, setPostContent] = useState('');
  const [postAttachmentUrl, setPostAttachmentUrl] = useState('');
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    subject: '',
    academicLevel: user?.profile?.academicLevel || '',
    isPrivate: false,
    coverImageUrl: '',
  });

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ scope, limit: '30' });
      if (search.trim()) params.set('q', search.trim());
      const data = await apiRequest(`/api/v1/study-groups?${params.toString()}`);
      setGroups(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [scope, search]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const openGroup = async (id) => {
    const data = await apiRequest(`/api/v1/study-groups/${id}`);
    setActiveGroup(data.group);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/study-groups', { method: 'POST', body: form });
      setCreateOpen(false);
      setForm({
        name: '',
        description: '',
        subject: '',
        academicLevel: user?.profile?.academicLevel || '',
        isPrivate: false,
        coverImageUrl: '',
      });
      setNotice({ type: 'success', message: 'Study group created.' });
      loadGroups();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (id) => {
    const res = await apiRequest(`/api/v1/study-groups/${id}/join`, { method: 'POST', body: {} });
    setNotice({
      type: 'success',
      message: res.membership?.status === 'PENDING' ? 'Join request sent to group leader.' : 'Joined study group.',
    });
    loadGroups();
    if (activeGroup?.id === id) openGroup(id);
  };

  const handleLeave = async (id) => {
    await apiRequest(`/api/v1/study-groups/${id}/leave`, { method: 'DELETE' });
    setActiveGroup(null);
    loadGroups();
  };

  const handleReviewRequest = async (groupId, membershipId, status) => {
    await apiRequest(`/api/v1/study-groups/${groupId}/members/${membershipId}`, {
      method: 'PATCH',
      body: { status },
    });
    openGroup(groupId);
    loadGroups();
  };

  const handlePostDiscussion = async (e) => {
    e.preventDefault();
    if (!postContent.trim() || !activeGroup) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/study-groups/${activeGroup.id}/posts`, {
        method: 'POST',
        body: { content: postContent, attachmentUrl: postAttachmentUrl || null },
      });
      setPostContent('');
      setPostAttachmentUrl('');
      openGroup(activeGroup.id);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Study Groups</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Collaborate with classmates in subject-focused public and private peer study spaces.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Create Study Group</span>
          </button>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {[
              { id: 'discover', label: 'Discover' },
              { id: 'mine', label: 'My Groups' },
              { id: 'recommended', label: 'Recommended' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setScope(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  scope === t.id ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search groups or subjects..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title="No study groups found"
            description="Create a study group for your course and invite classmates."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span>{g.subject} · {g.academicLevel}</span>
                    {g.isPrivate && (
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Lock className="h-3 w-3" /> Private
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openGroup(g.id)}
                    className="mt-2 text-left font-display text-lg font-bold hover:text-[#2563EB]"
                  >
                    {g.name}
                  </button>
                  <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 line-clamp-2">
                    {g.description}
                  </p>
                  <div className="mt-3 text-xs text-[#64748B] font-mono tabular-nums">
                    Leader: {g.leader?.name} · {g.memberCount} members · {g.postsCount} posts
                  </div>
                </div>

                <div className="mt-4 flex gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => openGroup(g.id)}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Open Space
                  </button>
                  {!g.myMembership && (
                    <button
                      type="button"
                      onClick={() => handleJoin(g.id)}
                      className="flex-1 rounded-lg bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      {g.isPrivate ? 'Request Join' : 'Join Group'}
                    </button>
                  )}
                  {g.myMembership?.status === 'PENDING' && (
                    <span className="flex items-center px-3 text-xs font-medium text-amber-600">Pending</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active Study Group Workspace Modal */}
        <Modal
          open={Boolean(activeGroup)}
          onClose={() => setActiveGroup(null)}
          title={activeGroup?.name}
          subtitle={activeGroup ? `${activeGroup.subject} · ${activeGroup.academicLevel} · Led by ${activeGroup.leader?.name}` : ''}
          maxWidth="max-w-3xl"
        >
          {activeGroup && (
            <div className="space-y-6">
              <p className="text-sm text-slate-600 dark:text-slate-300">{activeGroup.description}</p>

              <div className="space-y-2 border-y border-slate-100 dark:border-slate-800 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Active Members ({activeGroup.members?.length || 0})
                  </div>
                  {activeGroup.myMembership?.status === 'APPROVED' && activeGroup.leaderId !== user?.id && (
                    <button
                      type="button"
                      onClick={() => handleLeave(activeGroup.id)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600"
                    >
                      Leave Group
                    </button>
                  )}
                  {!activeGroup.myMembership && (
                    <button
                      type="button"
                      onClick={() => handleJoin(activeGroup.id)}
                      className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      {activeGroup.isPrivate ? 'Request to Join' : 'Join Group'}
                    </button>
                  )}
                </div>
                {activeGroup.members?.length > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-slate-400">
                    {activeGroup.members.map((m) => (
                      <span key={m.id}>
                        {m.user?.name}
                        {m.role === 'LEADER' ? ' (Leader)' : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Leader pending join requests */}
              {activeGroup.pendingRequests && activeGroup.pendingRequests.length > 0 && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-2">
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    Pending Join Requests ({activeGroup.pendingRequests.length})
                  </div>
                  {activeGroup.pendingRequests.map((reqItem) => (
                    <div key={reqItem.id} className="flex items-center justify-between text-xs">
                      <span>{reqItem.user?.name}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleReviewRequest(activeGroup.id, reqItem.id, 'APPROVED')}
                          className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewRequest(activeGroup.id, reqItem.id, 'REJECTED')}
                          className="rounded border border-slate-300 px-2.5 py-1 font-semibold"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Discussions */}
              {activeGroup.myMembership?.status === 'APPROVED' || user?.role === 'ADMIN' ? (
                <>
                  <form onSubmit={handlePostDiscussion} className="space-y-3">
                    <textarea
                      rows={2}
                      required
                      value={postContent}
                      onChange={(e) => setPostContent(e.target.value)}
                      placeholder="Share study notes, ask a question, or coordinate a session..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <FileUploadControl
                        kind="document"
                        folder="campusconnect/study-groups"
                        label="Attach Resource"
                        value={postAttachmentUrl}
                        onChange={(url) => setPostAttachmentUrl(url)}
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Post Update</span>
                      </button>
                    </div>
                  </form>

                  <div className="space-y-3 max-h-72 overflow-y-auto">
                    {activeGroup.posts?.length === 0 ? (
                      <p className="text-xs text-slate-500">No group discussions yet.</p>
                    ) : (
                      activeGroup.posts?.map((p) => (
                        <div key={p.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 text-sm">
                          <div className="text-xs text-slate-500">
                            {p.author?.name} · {formatDateTime(p.createdAt)}
                          </div>
                          <p className="mt-1.5 text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{p.content}</p>
                          {p.attachmentUrl && (
                            <a
                              href={p.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-block text-xs font-semibold text-[#2563EB] hover:underline"
                            >
                              View Shared Attachment
                            </a>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  Join this study group to participate in discussions and access shared study files.
                </p>
              )}
            </div>
          )}
        </Modal>

        {/* Create Modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Study Group">
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Group Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Algorithms Exam Prep Circle"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                  placeholder="Computer Science"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Academic Level</label>
                <input
                  type="text"
                  required
                  value={form.academicLevel}
                  onChange={(e) => setForm((f) => ({ ...f, academicLevel: e.target.value }))}
                  placeholder="3rd Year"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isPrivate}
                onChange={(e) => setForm((f) => ({ ...f, isPrivate: e.target.checked }))}
              />
              <span>Private group (requires leader approval to join)</span>
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {busy ? 'Creating...' : 'Create Group'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardShell>
  );
}
