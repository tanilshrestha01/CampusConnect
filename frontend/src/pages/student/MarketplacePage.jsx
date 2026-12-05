import { Bookmark, Edit3, Flag, MessageCircle, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ConfirmDialog,
  EmptyState,
  FileUploadControl,
  ImageWithFallback,
  LoadingRows,
  Modal,
  ReportModal,
  StatusNotice,
} from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

const CATEGORIES = ['ALL', 'BOOKS', 'STATIONERY', 'ELECTRONICS', 'ACADEMIC_MATERIALS', 'OTHER'];
const CONDITIONS = ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR'];

export function MarketplacePage() {
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();

  const [listings, setListings] = useState([]);
  const [tab, setTab] = useState('all'); // all | mine | saved
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    price: '',
    condition: 'LIKE_NEW',
    category: 'BOOKS',
    imageUrl: '/src/assets/images/marketplace_textbooks_desk_1796205001092.jpg',
  });

  const loadListings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (category !== 'ALL') params.set('category', category);
      if (tab === 'mine') params.set('mine', 'true');
      if (tab === 'saved') params.set('saved', 'true');
      if (search.trim()) params.set('q', search.trim());
      const data = await apiRequest(`/api/v1/marketplace?${params.toString()}`);
      setListings(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [category, tab, search]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/marketplace', {
        method: 'POST',
        body: { ...form, price: Number(form.price) },
      });
      setCreateOpen(false);
      setForm({
        title: '',
        description: '',
        price: '',
        condition: 'LIKE_NEW',
        category: 'BOOKS',
        imageUrl: '/src/assets/images/marketplace_textbooks_desk_1796205001092.jpg',
      });
      setNotice({ type: 'success', message: 'Listing published to Campus Marketplace.' });
      loadListings();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSave = async (id) => {
    const res = await apiRequest(`/api/v1/marketplace/${id}/save`, { method: 'POST', body: {} });
    setListings((prev) => prev.map((item) => (item.id === id ? { ...item, isSaved: res.isSaved } : item)));
  };

  const handleStatusChange = async (id, status) => {
    await apiRequest(`/api/v1/marketplace/${id}`, { method: 'PATCH', body: { status } });
    loadListings();
    if (selected?.id === id) setSelected((s) => ({ ...s, status }));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/marketplace/${editingItem.id}`, {
        method: 'PATCH',
        body: {
          title: editingItem.title,
          description: editingItem.description,
          price: Number(editingItem.price),
          condition: editingItem.condition,
          category: editingItem.category,
          imageUrl: editingItem.imageUrl,
        },
      });
      setEditingItem(null);
      setNotice({ type: 'success', message: 'Listing updated.' });
      loadListings();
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
      await apiRequest(`/api/v1/marketplace/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadListings();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Student Marketplace</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Buy, sell, or pass along textbooks, electronics, and academic supplies across campus.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Create Listing</span>
          </button>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${tab === 'all' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Browse All
              </button>
              <button
                type="button"
                onClick={() => setTab('saved')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${tab === 'saved' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Saved
              </button>
              <button
                type="button"
                onClick={() => setTab('mine')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${tab === 'mine' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                My Listings
              </button>
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'ALL' ? 'All Categories' : c.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search textbooks, calculators..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : listings.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No marketplace listings"
            description="Post your textbooks or academic equipment for fellow students."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => {
              const isOwner = item.sellerId === user?.id;
              const canDelete = isOwner || hasPermission('moderate_community');
              return (
                <div
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                      fallbackTitle={item.title}
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between text-xs text-[#64748B]">
                      <span>{item.category.replace('_', ' ')} · {item.condition.replace('_', ' ')}</span>
                      <span
                        className={`font-semibold ${
                          item.status === 'AVAILABLE'
                            ? 'text-emerald-600'
                            : item.status === 'RESERVED'
                            ? 'text-amber-600'
                            : 'text-slate-500'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="text-left font-display text-lg font-bold hover:text-[#2563EB] truncate"
                      >
                        {item.title}
                      </button>
                      <span className="font-mono text-base font-bold text-[#111827] dark:text-white tabular-nums shrink-0">
                        ${Number(item.price).toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 line-clamp-2 flex-1">
                      {item.description}
                    </p>
                    <div className="mt-3 text-xs text-[#64748B]">
                      Seller: {item.seller?.name}
                      {item.seller?.profile?.department ? ` · ${item.seller.profile.department}` : ''}
                    </div>
                    <div className="mt-4 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                      {!isOwner ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/messages?recipientId=${item.sellerId}`)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Message Seller</span>
                        </button>
                      ) : (
                        <select
                          value={item.status}
                          onChange={(e) => handleStatusChange(item.id, e.target.value)}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-medium"
                        >
                          <option value="AVAILABLE">Available</option>
                          <option value="RESERVED">Reserved</option>
                          <option value="SOLD">Sold</option>
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleSave(item.id)}
                        aria-label="Save listing"
                        className={`rounded-lg border p-2 ${
                          item.isSaved
                            ? 'border-[#2563EB] text-[#2563EB] bg-blue-50 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportTarget(item)}
                        aria-label="Report listing"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-400 hover:text-red-600"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingItem({
                              id: item.id,
                              title: item.title,
                              description: item.description,
                              price: String(item.price),
                              condition: item.condition,
                              category: item.category,
                              imageUrl: item.imageUrl || '',
                            })
                          }
                          aria-label="Edit listing"
                          className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-400 hover:text-[#2563EB]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label="Delete listing"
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

        <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title}>
          {selected && (
            <div className="space-y-4">
              <div className="font-mono text-2xl font-bold tabular-nums">${Number(selected.price).toFixed(2)}</div>
              <div className="text-xs text-slate-500">
                {selected.category.replace('_', ' ')} · {selected.condition.replace('_', ' ')} · Status: {selected.status}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{selected.description}</p>
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex items-center justify-between">
                <span className="text-xs text-slate-500">Listed by {selected.seller?.name}</span>
                {selected.sellerId !== user?.id && (
                  <button
                    type="button"
                    onClick={() => navigate(`/messages?recipientId=${selected.sellerId}`)}
                    className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Contact Seller
                  </button>
                )}
              </div>
            </div>
          )}
        </Modal>

        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Marketplace Listing">
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Item Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Introduction to Algorithms (4th Ed.)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium mb-1">Price ($)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <option key={c} value={c}>{c.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Condition</label>
                <select
                  value={form.condition}
                  onChange={(e) => setForm((f) => ({ ...f, condition: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>{c.replace('_', ' ')}</option>
                  ))}
                </select>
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
              folder="campusconnect/marketplace"
              label="Upload Product Photo"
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
                {busy ? 'Publishing...' : 'Publish Listing'}
              </button>
            </div>
          </form>
        </Modal>

        <Modal open={Boolean(editingItem)} onClose={() => setEditingItem(null)} title="Edit Marketplace Listing">
          {editingItem && (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Item Title</label>
                <input
                  type="text"
                  required
                  value={editingItem.title}
                  onChange={(e) => setEditingItem((f) => ({ ...f, title: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Price ($)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={editingItem.price}
                    onChange={(e) => setEditingItem((f) => ({ ...f, price: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Category</label>
                  <select
                    value={editingItem.category}
                    onChange={(e) => setEditingItem((f) => ({ ...f, category: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                      <option key={c} value={c}>{c.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Condition</label>
                  <select
                    value={editingItem.condition}
                    onChange={(e) => setEditingItem((f) => ({ ...f, condition: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>{c.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={editingItem.description}
                  onChange={(e) => setEditingItem((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <FileUploadControl
                kind="image"
                folder="campusconnect/marketplace"
                label="Replace Product Photo"
                value={editingItem.imageUrl}
                onChange={(url) => setEditingItem((f) => ({ ...f, imageUrl: url }))}
              />
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </Modal>

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
          danger
          busy={busy}
          title="Delete Listing"
          message={`Remove "${deleteTarget?.title}" from the marketplace?`}
          confirmLabel="Delete"
        />

        <ReportModal
          open={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="MARKETPLACE"
          targetId={reportTarget?.id}
          targetLabel={reportTarget?.title}
        />
      </div>
    </DashboardShell>
  );
}
