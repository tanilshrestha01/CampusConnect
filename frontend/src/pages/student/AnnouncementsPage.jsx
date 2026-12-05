import { FileText, Megaphone, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  ConfirmDialog,
  EmptyState,
  FileUploadControl,
  LoadingRows,
  Modal,
  StatusNotice,
  formatDate,
} from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

const CATEGORIES = ['ALL', 'ACADEMIC', 'EXAMINATION', 'EVENTS', 'ADMINISTRATION', 'GENERAL'];

export function AnnouncementsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('manage_announcements');

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState(null);

  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'ACADEMIC',
    priority: 'NORMAL',
    isPinned: false,
    isFeatured: false,
    expiresAt: '',
    attachmentUrl: '',
    attachmentName: '',
  });
  const [busy, setBusy] = useState(false);

  const loadAnnouncements = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '10' });
        if (category !== 'ALL') params.set('category', category);
        if (search.trim()) params.set('q', search.trim());
        const data = await apiRequest(`/api/v1/announcements?${params.toString()}`);
        setItems(data.items || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch (err) {
        setNotice({ type: 'error', message: err.message });
      } finally {
        setLoading(false);
      }
    },
    [category, search]
  );

  useEffect(() => {
    loadAnnouncements(1);
  }, [loadAnnouncements]);

  const handleOpenDetail = async (item) => {
    setSelected(item);
    if (!item.isRead) {
      try {
        await apiRequest(`/api/v1/announcements/${item.id}`);
        setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, isRead: true } : x)));
      } catch {
        // Ignore read mark failure
      }
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/announcements', {
        method: 'POST',
        body: {
          ...form,
          expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        },
      });
      setCreateOpen(false);
      setForm({
        title: '',
        content: '',
        category: 'ACADEMIC',
        priority: 'NORMAL',
        isPinned: false,
        isFeatured: false,
        expiresAt: '',
        attachmentUrl: '',
        attachmentName: '',
      });
      setNotice({ type: 'success', message: 'Announcement published to campus notice board.' });
      loadAnnouncements(1);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/announcements/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadAnnouncements(pagination.page);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Announcements</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Official digital college notice board for academic, exam, event, and administrative notices.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Publish Announcement</span>
            </button>
          )}
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {/* Filters */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm'
                    : 'text-[#64748B] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All Notices' : cat.charAt(0) + cat.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search announcements..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No matching announcements"
            description="Adjust your search filter or check back when new campus notices are published."
          />
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-5 transition-colors bg-white dark:bg-slate-900 ${
                  item.isPinned
                    ? 'border-[#2563EB]/40'
                    : 'border-[#E2E8F0] dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(item)}
                    className="flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB]">
                          <Pin className="h-3 w-3" /> Pinned
                        </span>
                      )}
                      {item.isFeatured && <span className="font-semibold text-amber-600">Featured</span>}
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          item.priority === 'URGENT'
                            ? 'font-semibold text-red-600'
                            : item.priority === 'HIGH'
                            ? 'font-semibold text-amber-600'
                            : ''
                        }
                      >
                        {item.priority} Priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Published {formatDate(item.publishAt)}</span>
                      {item.expiresAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Expires {formatDate(item.expiresAt)}</span>
                        </>
                      )}
                      {!item.isRead && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#2563EB]">Unread</span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1.5 font-display text-lg font-bold text-[#111827] dark:text-white">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-300 line-clamp-2">
                      {item.content}
                    </p>
                    <div className="mt-2.5 text-xs text-[#64748B] dark:text-slate-400">
                      Posted by {item.author?.name || 'Administration'}
                      {item.attachmentUrl ? ' · Includes attachment' : ''}
                    </div>
                  </button>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label="Delete announcement"
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 text-sm">
                <span className="text-[#64748B] tabular-nums">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => loadAnnouncements(pagination.page - 1)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => loadAnnouncements(pagination.page + 1)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Detail Modal */}
        <Modal
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          title={selected?.title}
          subtitle={selected ? `${selected.category} · Published ${formatDate(selected.publishAt)} by ${selected.author?.name}` : ''}
          maxWidth="max-w-2xl"
        >
          {selected && (
            <div className="space-y-4">
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {selected.content}
              </div>
              {selected.attachmentUrl && (
                <a
                  href={selected.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-[#2563EB] hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <FileText className="h-4 w-4" />
                  <span>{selected.attachmentName || 'Download Attachment'}</span>
                </a>
              )}
            </div>
          )}
        </Modal>

        {/* Create Modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Publish Announcement" maxWidth="max-w-xl">
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Announcement Content</label>
              <textarea
                rows={5}
                required
                value={form.content}
                onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Expiry Date (Optional)</label>
                <input
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-center gap-5 pt-6">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isPinned}
                    onChange={(e) => setForm((f) => ({ ...f, isPinned: e.target.checked }))}
                  />
                  <span>Pin to top</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))}
                  />
                  <span>Featured</span>
                </label>
              </div>
            </div>
            <FileUploadControl
              kind="document"
              folder="campusconnect/announcements"
              label="Attach PDF / Notice File"
              value={form.attachmentUrl}
              onChange={(url, meta) =>
                setForm((f) => ({ ...f, attachmentUrl: url, attachmentName: meta.originalName }))
              }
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
                className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {busy ? 'Publishing...' : 'Publish'}
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
          danger
          busy={busy}
          title="Delete Announcement"
          message={`Remove "${deleteTarget?.title}" from the notice board?`}
          confirmLabel="Delete"
        />
      </div>
    </DashboardShell>
  );
}
