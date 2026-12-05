import { Compass, Plus, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  EmptyState,
  FileUploadControl,
  ImageWithFallback,
  LoadingRows,
  Modal,
  StatusNotice,
  formatDate,
} from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

export function ClubsPage() {
  const { user } = useAuth();
  const canCreateClub = user?.role === 'ADMIN' || user?.role === 'STAFF';

  const [clubs, setClubs] = useState([]);
  const [mineOnly, setMineOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeClub, setActiveClub] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [activityForm, setActivityForm] = useState({ kind: 'ACTIVITY', title: '', description: '', eventDate: '' });
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    category: 'Technology',
    coverImageUrl: '/src/assets/images/club_robotics_showcase_1796205002514.jpg',
    logoUrl: '',
  });

  const loadClubs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (mineOnly) params.set('mine', 'true');
      if (search.trim()) params.set('q', search.trim());
      const data = await apiRequest(`/api/v1/clubs?${params.toString()}`);
      setClubs(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [mineOnly, search]);

  useEffect(() => {
    loadClubs();
  }, [loadClubs]);

  const openClub = async (id) => {
    const data = await apiRequest(`/api/v1/clubs/${id}`);
    setActiveClub(data.club);
  };

  const handleRequestJoin = async (clubId) => {
    await apiRequest(`/api/v1/clubs/${clubId}/join`, { method: 'POST', body: {} });
    setNotice({ type: 'success', message: 'Club membership request submitted to organizer.' });
    loadClubs();
    if (activeClub?.id === clubId) openClub(clubId);
  };

  const handleReviewMembership = async (clubId, membershipId, status) => {
    await apiRequest(`/api/v1/clubs/${clubId}/members/${membershipId}`, {
      method: 'PATCH',
      body: { status },
    });
    openClub(clubId);
    loadClubs();
  };

  const handleAddActivity = async (e) => {
    e.preventDefault();
    if (!activeClub) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/clubs/${activeClub.id}/activities`, {
        method: 'POST',
        body: {
          ...activityForm,
          eventDate: activityForm.eventDate ? new Date(activityForm.eventDate).toISOString() : null,
        },
      });
      setActivityForm({ kind: 'ACTIVITY', title: '', description: '', eventDate: '' });
      openClub(activeClub.id);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateClub = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/clubs', { method: 'POST', body: form });
      setCreateOpen(false);
      setNotice({ type: 'success', message: 'Club added to directory.' });
      loadClubs();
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
            <h1 className="font-display text-2xl font-bold">College Clubs</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Explore student clubs, technical societies, cultural associations, and organizer activities.
            </p>
          </div>
          {canCreateClub && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Register Club</span>
            </button>
          )}
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 w-fit">
            <button
              type="button"
              onClick={() => setMineOnly(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${!mineOnly ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              Club Directory
            </button>
            <button
              type="button"
              onClick={() => setMineOnly(true)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${mineOnly ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              My Clubs
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clubs or categories..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : clubs.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No clubs found"
            description="Clubs registered by administration or faculty advisors will appear here."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {clubs.map((c) => (
              <div
                key={c.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <div className="aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <ImageWithFallback
                    src={c.coverImageUrl}
                    alt={c.name}
                    className="h-full w-full object-cover"
                    fallbackTitle={c.name}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#2563EB] font-semibold">{c.category}</div>
                  <button
                    type="button"
                    onClick={() => openClub(c.id)}
                    className="mt-1 text-left font-display text-lg font-bold hover:text-[#2563EB]"
                  >
                    {c.name}
                  </button>
                  <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 line-clamp-2 flex-1">
                    {c.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-[#64748B]">
                    <span>Organizer: {c.organizer?.name}</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Users className="h-3.5 w-3.5" /> {c.memberCount}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openClub(c.id)}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Club Details
                    </button>
                    {!c.myMembership && (
                      <button
                        type="button"
                        onClick={() => handleRequestJoin(c.id)}
                        className="flex-1 rounded-lg bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        Request to Join
                      </button>
                    )}
                    {c.myMembership?.status === 'PENDING' && (
                      <span className="flex items-center px-3 text-xs font-medium text-amber-600">Pending</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Club Detail Modal */}
        <Modal
          open={Boolean(activeClub)}
          onClose={() => setActiveClub(null)}
          title={activeClub?.name}
          subtitle={activeClub ? `${activeClub.category} · Organizer: ${activeClub.organizer?.name}` : ''}
          maxWidth="max-w-3xl"
        >
          {activeClub && (
            <div className="space-y-6">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{activeClub.description}</p>

              {(activeClub.organizerId === user?.id || user?.role === 'ADMIN') && (
                <>
                  {activeClub.pendingRequests?.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/60 dark:bg-amber-950/20 p-4 space-y-2">
                      <div className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                        Pending Club Applications ({activeClub.pendingRequests.length})
                      </div>
                      {activeClub.pendingRequests.map((reqItem) => (
                        <div key={reqItem.id} className="flex items-center justify-between text-xs">
                          <span>{reqItem.user?.name}</span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleReviewMembership(activeClub.id, reqItem.id, 'APPROVED')}
                              className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewMembership(activeClub.id, reqItem.id, 'REJECTED')}
                              className="rounded border border-slate-300 px-2.5 py-1 font-semibold"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAddActivity} className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="text-xs font-semibold">Post Club Activity / Announcement / Event</div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <select
                        value={activityForm.kind}
                        onChange={(e) => setActivityForm((f) => ({ ...f, kind: e.target.value }))}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      >
                        <option value="ACTIVITY">Activity</option>
                        <option value="ANNOUNCEMENT">Announcement</option>
                        <option value="EVENT">Club Event</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={activityForm.title}
                        onChange={(e) => setActivityForm((f) => ({ ...f, title: e.target.value }))}
                        placeholder="Title"
                        className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                    </div>
                    <textarea
                      rows={2}
                      required
                      value={activityForm.description}
                      onChange={(e) => setActivityForm((f) => ({ ...f, description: e.target.value }))}
                      placeholder="Details..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      Post Update
                    </button>
                  </form>
                </>
              )}

              <div>
                <h4 className="text-sm font-semibold mb-3">Club Activities, Notices & Events</h4>
                {activeClub.activities?.length === 0 ? (
                  <p className="text-xs text-slate-500">No club updates published yet.</p>
                ) : (
                  <div className="space-y-3">
                    {activeClub.activities?.map((act) => (
                      <div key={act.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 text-sm">
                        <div className="text-xs text-[#2563EB] font-semibold">
                          {act.kind} · {formatDate(act.eventDate || act.createdAt)}
                        </div>
                        <div className="mt-1 font-semibold">{act.title}</div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{act.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Modal>

        {/* Create Club Modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register College Club">
          <form onSubmit={handleCreateClub} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Club Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Robotics & Embedded Systems Society"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <input
                type="text"
                required
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Technology, Arts, Sports, Debate..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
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
            <FileUploadControl
              kind="image"
              folder="campusconnect/clubs"
              label="Upload Club Cover Image"
              value={form.coverImageUrl}
              onChange={(url) => setForm((f) => ({ ...f, coverImageUrl: url }))}
            />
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
                className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white"
              >
                {busy ? 'Creating...' : 'Create Club'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardShell>
  );
}
