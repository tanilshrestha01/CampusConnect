import { Flag, MapPin, Plus, Search, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  EmptyState,
  FileUploadControl,
  ImageWithFallback,
  LoadingRows,
  Modal,
  ReportModal,
  StatusNotice,
  formatDate,
} from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

export function LostFoundPage() {
  const { user, hasPermission } = useAuth();
  const [items, setItems] = useState([]);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [claimProof, setClaimProof] = useState('');
  const [reportTarget, setReportTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    type: 'LOST',
    title: '',
    description: '',
    category: 'Electronics',
    location: '',
    itemDate: new Date().toISOString().slice(0, 10),
    imageUrl: '',
  });

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (typeFilter !== 'ALL') params.set('type', typeFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('q', search.trim());
      const data = await apiRequest(`/api/v1/lost-found?${params.toString()}`);
      setItems(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter, search]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const openDetail = async (id) => {
    const data = await apiRequest(`/api/v1/lost-found/${id}`);
    setSelected(data.item);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/lost-found', {
        method: 'POST',
        body: { ...form, itemDate: new Date(form.itemDate).toISOString() },
      });
      setCreateOpen(false);
      setForm({
        type: 'LOST',
        title: '',
        description: '',
        category: 'Electronics',
        location: '',
        itemDate: new Date().toISOString().slice(0, 10),
        imageUrl: '',
      });
      setNotice({ type: 'success', message: 'Lost & Found report published.' });
      loadItems();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitClaim = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/lost-found/${selected.id}/claims`, {
        method: 'POST',
        body: { proofDetails: claimProof },
      });
      setClaimProof('');
      setNotice({ type: 'success', message: 'Claim submitted safely without exposing personal contacts.' });
      await openDetail(selected.id);
      loadItems();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    await apiRequest(`/api/v1/lost-found/${id}/status`, {
      method: 'PATCH',
      body: { status },
    });
    if (selected?.id === id) openDetail(id);
    loadItems();
  };

  const handleReviewClaim = async (claimId, decision) => {
    await apiRequest(`/api/v1/lost-found/claims/${claimId}`, {
      method: 'PATCH',
      body: { status: decision },
    });
    if (selected) openDetail(selected.id);
    loadItems();
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Lost & Found</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Report lost or found belongings and verify ownership safely through campus-mediated claims.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Report Item</span>
          </button>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {['ALL', 'LOST', 'FOUND'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    typeFilter === t ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {t === 'ALL' ? 'All Items' : t === 'LOST' ? 'Lost Items' : 'Found Items'}
                </button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="CLAIMED">Claimed</option>
              <option value="RETURNED">Returned</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items or locations..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No Lost & Found items"
            description="Report a misplaced or found item using the button above."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                {item.imageUrl && (
                  <div className="aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                      fallbackTitle={item.title}
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span className={item.type === 'LOST' ? 'font-semibold text-red-600' : 'font-semibold text-emerald-600'}>
                      {item.type} · {item.category}
                    </span>
                    <span className="font-medium">{item.status}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDetail(item.id)}
                    className="mt-1.5 text-left font-display text-lg font-bold hover:text-[#2563EB]"
                  >
                    {item.title}
                  </button>
                  <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 line-clamp-2 flex-1">
                    {item.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {item.location}
                    </span>
                    <span>{formatDate(item.itemDate)}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(item.id)}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      View Details & Claims
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTarget(item)}
                      aria-label="Report item"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-400 hover:text-red-600"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Detail Modal */}
        <Modal
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          title={selected?.title}
          subtitle={selected ? `${selected.type} · ${selected.category} · Status: ${selected.status}` : ''}
          maxWidth="max-w-2xl"
        >
          {selected && (
            <div className="space-y-5">
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{selected.description}</p>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-3.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#2563EB] shrink-0" />
                <span>
                  Reported by {selected.reporter?.name}. Personal email and phone details are hidden for privacy.
                </span>
              </div>

              {(selected.reporterId === user?.id || hasPermission('moderate_community')) && (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <span className="text-xs font-medium text-slate-500 mr-2">Update status:</span>
                  {['OPEN', 'CLAIMED', 'RETURNED', 'CLOSED'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusChange(selected.id, st)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border ${
                        selected.status === st
                          ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}

              {/* Claim submission for other students */}
              {selected.reporterId !== user?.id && selected.status !== 'RETURNED' && selected.status !== 'CLOSED' && (
                <form onSubmit={handleSubmitClaim} className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <label className="block text-sm font-semibold">Submit Ownership Claim</label>
                  <textarea
                    rows={3}
                    required
                    minLength={5}
                    value={claimProof}
                    onChange={(e) => setClaimProof(e.target.value)}
                    placeholder="Describe identifying marks, contents, or serial details to verify ownership..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    {busy ? 'Submitting...' : 'Submit Claim'}
                  </button>
                </form>
              )}

              {/* Claims review list */}
              {selected.claims && selected.claims.length > 0 && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                  <h4 className="text-sm font-semibold">Submitted Claims ({selected.claims.length})</h4>
                  {selected.claims.map((c) => (
                    <div key={c.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-sm">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{c.claimant?.name || 'Your Claim'}</span>
                        <span className="font-semibold">{c.status}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-200">{c.proofDetails}</p>
                      {(selected.reporterId === user?.id || hasPermission('moderate_community')) && c.status === 'PENDING' && (
                        <div className="mt-2.5 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleReviewClaim(c.id, 'APPROVED')}
                            className="rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                          >
                            Approve & Mark Returned
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewClaim(c.id, 'REJECTED')}
                            className="rounded border border-slate-200 px-3 py-1 text-xs font-semibold"
                          >
                            Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Modal>

        {/* Create Modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Report Lost or Found Item">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Report Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="LOST">Lost Item</option>
                  <option value="FOUND">Found Item</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option>Electronics</option>
                  <option>Books & Notes</option>
                  <option>ID Cards & Keys</option>
                  <option>Bags & Accessories</option>
                  <option>Other</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Item Name</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Silver Scientific Calculator"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={form.location}
                  onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                  placeholder="Library 2nd Floor"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={form.itemDate}
                  onChange={(e) => setForm((f) => ({ ...f, itemDate: e.target.value }))}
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
            <FileUploadControl
              kind="image"
              folder="campusconnect/lost-found"
              label="Upload Item Photo"
              value={form.imageUrl}
              onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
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
                {busy ? 'Publishing...' : 'Submit Report'}
              </button>
            </div>
          </form>
        </Modal>

        <ReportModal
          open={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="LOST_FOUND"
          targetId={reportTarget?.id}
          targetLabel={reportTarget?.title}
        />
      </div>
    </DashboardShell>
  );
}
