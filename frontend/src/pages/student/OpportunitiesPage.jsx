import { Award, Bookmark, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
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

const TYPES = ['ALL', 'SCHOLARSHIP', 'INTERNSHIP', 'HACKATHON', 'COMPETITION', 'WORKSHOP', 'SEMINAR'];

export function OpportunitiesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('manage_opportunities');

  const [items, setItems] = useState([]);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [savedOnly, setSavedOnly] = useState(false);
  const [includeExpired, setIncludeExpired] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    type: 'INTERNSHIP',
    title: '',
    description: '',
    organizer: '',
    eligibility: '',
    instructions: '',
    applicationUrl: '',
    deadline: '',
    attachmentUrl: '',
  });

  const loadOpportunities = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (typeFilter !== 'ALL') params.set('type', typeFilter);
      if (savedOnly) params.set('saved', 'true');
      if (includeExpired) params.set('includeExpired', 'true');
      if (search.trim()) params.set('q', search.trim());
      const data = await apiRequest(`/api/v1/opportunities?${params.toString()}`);
      setItems(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [typeFilter, savedOnly, includeExpired, search]);

  useEffect(() => {
    loadOpportunities();
  }, [loadOpportunities]);

  const handleToggleSave = async (id) => {
    const res = await apiRequest(`/api/v1/opportunities/${id}/save`, { method: 'POST', body: {} });
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, isSaved: res.isSaved } : item)));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/opportunities', {
        method: 'POST',
        body: { ...form, deadline: new Date(form.deadline).toISOString() },
      });
      setCreateOpen(false);
      setForm({
        type: 'INTERNSHIP',
        title: '',
        description: '',
        organizer: '',
        eligibility: '',
        instructions: '',
        applicationUrl: '',
        deadline: '',
        attachmentUrl: '',
      });
      setNotice({ type: 'success', message: 'Opportunity published.' });
      loadOpportunities();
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
      await apiRequest(`/api/v1/opportunities/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadOpportunities();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Opportunities</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Scholarships, internships, hackathons, competitions, workshops, and seminars for students.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Post Opportunity</span>
            </button>
          )}
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === 'ALL' ? 'All Types' : t}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                savedOnly
                  ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              Saved Only
            </button>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeExpired}
                onChange={(e) => setIncludeExpired(e.target.checked)}
              />
              <span>Show past deadlines</span>
            </label>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search scholarships, internships..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No opportunities match your filter"
            description="Check back soon or adjust your category and deadline filters."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {items.map((op) => {
              const expired = new Date(op.deadline) < new Date();
              return (
                <div
                  key={op.id}
                  className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#64748B]">
                      <span className="font-semibold text-[#2563EB]">{op.type}</span>
                      <span className={expired ? 'text-red-600 font-medium' : 'font-mono tabular-nums'}>
                        {expired ? 'Expired' : `Deadline ${formatDate(op.deadline)}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(op)}
                      className="mt-2 text-left font-display text-lg font-bold hover:text-[#2563EB]"
                    >
                      {op.title}
                    </button>
                    <p className="mt-1 text-xs font-medium text-[#64748B]">{op.organizer}</p>
                    <p className="mt-2.5 text-sm text-[#64748B] dark:text-slate-300 line-clamp-3">
                      {op.description}
                    </p>
                    <p className="mt-3 text-xs text-[#64748B]">
                      <strong className="text-[#111827] dark:text-slate-200">Eligibility:</strong> {op.eligibility}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelected(op)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        View Instructions
                      </button>
                      {op.applicationUrl && !expired && (
                        <a
                          href={op.applicationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <span>Apply</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleSave(op.id)}
                        aria-label="Save opportunity"
                        className={`rounded-lg border p-2 ${
                          op.isSaved ? 'border-[#2563EB] text-[#2563EB]' : 'border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(op)}
                          aria-label="Delete opportunity"
                          className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Modal
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          title={selected?.title}
          subtitle={selected ? `${selected.type} · ${selected.organizer} · Deadline ${formatDate(selected.deadline)}` : ''}
          maxWidth="max-w-2xl"
        >
          {selected && (
            <div className="space-y-4 text-sm">
              <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{selected.description}</p>
              <div>
                <h4 className="font-semibold">Eligibility</h4>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{selected.eligibility}</p>
              </div>
              {selected.instructions && (
                <div>
                  <h4 className="font-semibold">Application Instructions</h4>
                  <p className="mt-1 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{selected.instructions}</p>
                </div>
              )}
              <div className="flex flex-wrap gap-3 pt-2">
                {selected.applicationUrl && (
                  <a
                    href={selected.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <span>Open Application Portal</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {selected.attachmentUrl && (
                  <a
                    href={selected.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
                  >
                    View Guidelines Document
                  </a>
                )}
              </div>
            </div>
          )}
        </Modal>

        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Post Opportunity">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {TYPES.filter((t) => t !== 'ALL').map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Deadline</label>
                <input
                  type="date"
                  required
                  value={form.deadline}
                  onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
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
                <label className="block text-sm font-medium mb-1">Organizer</label>
                <input
                  type="text"
                  required
                  value={form.organizer}
                  onChange={(e) => setForm((f) => ({ ...f, organizer: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Application URL</label>
                <input
                  type="url"
                  value={form.applicationUrl}
                  onChange={(e) => setForm((f) => ({ ...f, applicationUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Eligibility</label>
              <input
                type="text"
                required
                value={form.eligibility}
                onChange={(e) => setForm((f) => ({ ...f, eligibility: e.target.value }))}
                placeholder="Open to 3rd and 4th year Computer Science students"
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
            <div>
              <label className="block text-sm font-medium mb-1">Application Instructions</label>
              <textarea
                rows={2}
                value={form.instructions}
                onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <FileUploadControl
              kind="document"
              folder="campusconnect/opportunities"
              label="Attach Brochure PDF"
              value={form.attachmentUrl}
              onChange={(url) => setForm((f) => ({ ...f, attachmentUrl: url }))}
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
                className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {busy ? 'Posting...' : 'Publish'}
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
          title="Delete Opportunity"
          message={`Remove "${deleteTarget?.title}"?`}
          confirmLabel="Delete"
        />
      </div>
    </DashboardShell>
  );
}
