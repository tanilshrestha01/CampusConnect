import { BookOpen, Bookmark, Check, Download, Eye, Flag, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  ConfirmDialog,
  EmptyState,
  FileUploadControl,
  LoadingRows,
  Modal,
  ReportModal,
  StatusNotice,
  formatDate,
} from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Not available';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ResourcesPage() {
  const { user, hasPermission } = useAuth();
  const canApprove = hasPermission('manage_resources');

  const [resources, setResources] = useState([]);
  const [sort, setSort] = useState('recent'); // recent | popular
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [previewResource, setPreviewResource] = useState(null);
  const [previewFileUrl, setPreviewFileUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    subject: '',
    academicLevel: '',
    topic: '',
    fileUrl: '',
    fileName: '',
    fileType: 'application/pdf',
    fileSize: 0,
  });

  const loadResources = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sort, limit: '30' });
      if (bookmarkedOnly) params.set('bookmarked', 'true');
      if (canApprove && statusFilter) params.set('status', statusFilter);
      if (search.trim()) params.set('q', search.trim());
      const data = await apiRequest(`/api/v1/resources?${params.toString()}`);
      setResources(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [sort, bookmarkedOnly, canApprove, statusFilter, search]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  useEffect(() => {
    if (!previewResource || previewResource.fileType !== 'application/pdf') {
      setPreviewFileUrl('');
      setPreviewLoading(false);
      setPreviewError('');
      return undefined;
    }

    let active = true;
    let objectUrl;
    setPreviewFileUrl('');
    setPreviewError('');
    setPreviewLoading(true);
    apiRequest(`/api/v1/resources/${previewResource.id}/file?inline=true`, { responseType: 'blob' })
      .then((file) => {
        objectUrl = URL.createObjectURL(file);
        if (active) setPreviewFileUrl(objectUrl);
      })
      .catch((err) => {
        if (active) setPreviewError(err.message);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewResource]);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/resources', { method: 'POST', body: form });
      setCreateOpen(false);
      setForm({
        title: '',
        description: '',
        subject: '',
        academicLevel: '',
        topic: '',
        fileUrl: '',
        fileName: '',
        fileType: 'application/pdf',
        fileSize: 0,
      });
      setNotice({
        type: 'success',
        message: canApprove
          ? 'Resource uploaded and approved.'
          : 'Resource uploaded! It is queued for faculty/admin approval.',
      });
      loadResources();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (resItem) => {
    try {
      const res = await apiRequest(`/api/v1/resources/${resItem.id}/download`, {
        method: 'POST',
        body: {},
      });
      setResources((prev) =>
        prev.map((r) => (r.id === resItem.id ? { ...r, downloadsCount: res.downloadsCount } : r))
      );
      if (!res.fileUrl.includes('res.cloudinary.com')) {
        window.location.assign(res.fileUrl);
        return;
      }

      const file = await apiRequest(`/api/v1/resources/${resItem.id}/file`, { responseType: 'blob' });
      const objectUrl = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = resItem.fileName || resItem.title || 'resource';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleBookmark = async (id) => {
    const res = await apiRequest(`/api/v1/resources/${id}/bookmark`, { method: 'POST', body: {} });
    setResources((prev) => prev.map((r) => (r.id === id ? { ...r, isBookmarked: res.isBookmarked } : r)));
  };

  const handleRate = async (id, rating) => {
    await apiRequest(`/api/v1/resources/${id}/rate`, { method: 'POST', body: { rating } });
    loadResources();
  };

  const handleApproval = async (id, status) => {
    await apiRequest(`/api/v1/resources/${id}/status`, { method: 'PATCH', body: { status } });
    loadResources();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/resources/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadResources();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Academic Resources</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Faculty-reviewed PDFs, lecture notes, lab sheets, and study guides powered by Cloudinary storage.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Upload Resource</span>
          </button>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setSort('recent')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${sort === 'recent' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Recent
              </button>
              <button
                type="button"
                onClick={() => setSort('popular')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${sort === 'popular' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Popular
              </button>
            </div>
            <button
              type="button"
              onClick={() => setBookmarkedOnly((v) => !v)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                bookmarkedOnly
                  ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              Bookmarked
            </button>
            {canApprove && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
              >
                <option value="">All Approval States</option>
                <option value="PENDING">Pending Approval</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            )}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, topic, title..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : resources.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No study resources found"
            description="Upload PDF notes or lecture guides to build your department library."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {resources.map((r) => {
              const canDelete = r.uploaderId === user?.id || canApprove;
              return (
                <div
                  key={r.id}
                  className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#64748B]">
                      <span>{r.subject} · {r.academicLevel}</span>
                      <span
                        className={`font-semibold ${
                          r.status === 'APPROVED'
                            ? 'text-emerald-600'
                            : r.status === 'PENDING'
                            ? 'text-amber-600'
                            : 'text-red-600'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-[#111827] dark:text-white">
                      {r.title}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-[#2563EB]">Topic: {r.topic}</p>
                    {r.description && (
                      <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400 line-clamp-2">
                        {r.description}
                      </p>
                    )}
                    <div className="mt-3 text-xs text-[#64748B] font-mono tabular-nums">
                      Uploaded by {r.uploader?.name} · {formatDate(r.createdAt)} · {r.downloadsCount} downloads
                    </div>
                    <div className="mt-2 flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => handleRate(r.id, star)}
                          aria-label={`Rate ${star} stars`}
                          className={`p-0.5 ${
                            star <= (r.myRating || Math.round(r.avgRating))
                              ? 'text-amber-500'
                              : 'text-slate-300 dark:text-slate-700'
                          }`}
                        >
                          <Star className="h-3.5 w-3.5 fill-current" />
                        </button>
                      ))}
                      <span className="ml-1.5 text-xs text-[#64748B] font-mono tabular-nums">
                        {r.avgRating || '—'} ({r.ratingCount})
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    {canApprove && r.status === 'PENDING' && (
                      <div className="flex gap-2 pb-1">
                        <button
                          type="button"
                          onClick={() => handleApproval(r.id, 'APPROVED')}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproval(r.id, 'REJECTED')}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 py-1.5 text-xs font-semibold text-red-600"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewResource(r)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(r)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBookmark(r.id)}
                        aria-label="Bookmark resource"
                        className={`rounded-lg border p-2 ${
                          r.isBookmarked ? 'border-[#2563EB] text-[#2563EB]' : 'border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportTarget(r)}
                        aria-label="Report resource"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-400 hover:text-red-600"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(r)}
                          aria-label="Delete resource"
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

        {/* Document Preview Modal */}
        <Modal
          open={Boolean(previewResource)}
          onClose={() => setPreviewResource(null)}
          title={previewResource?.title}
          subtitle={previewResource ? `${previewResource.subject} · ${previewResource.topic}` : ''}
          maxWidth="max-w-4xl"
        >
          {previewResource && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {previewResource.description || 'No description provided.'}
              </p>
              <dl className="grid gap-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Subject</dt>
                  <dd className="mt-1 text-sm font-medium">{previewResource.subject}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Academic level</dt>
                  <dd className="mt-1 text-sm font-medium">{previewResource.academicLevel}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Topic</dt>
                  <dd className="mt-1 text-sm font-medium">{previewResource.topic}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Uploaded by</dt>
                  <dd className="mt-1 text-sm font-medium">{previewResource.uploader?.name || 'Unknown'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">File</dt>
                  <dd className="mt-1 break-all text-sm font-medium">{previewResource.fileName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Format and size</dt>
                  <dd className="mt-1 text-sm font-medium">
                    {previewResource.fileType || 'Unknown format'} · {formatFileSize(previewResource.fileSize)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Uploaded</dt>
                  <dd className="mt-1 text-sm font-medium">{formatDate(previewResource.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Downloads</dt>
                  <dd className="mt-1 text-sm font-medium">{previewResource.downloadsCount}</dd>
                </div>
              </dl>
              {previewResource.fileType === 'application/pdf' && (
                <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                  {previewLoading && (
                    <p className="p-4 text-sm text-slate-500 dark:text-slate-400">Loading PDF preview...</p>
                  )}
                  {previewError && (
                    <p className="p-4 text-sm text-red-600 dark:text-red-400">{previewError}</p>
                  )}
                  {previewFileUrl && (
                    <iframe
                      title={`${previewResource.title} PDF preview`}
                      src={previewFileUrl}
                      className="h-[65vh] w-full"
                    />
                  )}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleDownload(previewResource)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Download className="h-4 w-4" />
                  <span>Download {previewResource.fileName}</span>
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Upload Modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Upload Academic Resource">
          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Resource Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Data Structures Lecture Notes - Trees & Graphs"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                  placeholder="CS-204"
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
                  placeholder="2nd Year / B.Sc."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Chapter / Topic</label>
                <input
                  type="text"
                  required
                  value={form.topic}
                  onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
                  placeholder="Graph Traversal"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <FileUploadControl
              kind="document"
              folder="campusconnect/resources"
              label="Upload PDF / Document to Cloudinary"
              value={form.fileUrl}
              onChange={(url, meta) =>
                setForm((f) => ({
                  ...f,
                  fileUrl: url,
                  fileName: meta.originalName,
                  fileType: meta.mimeType,
                  fileSize: meta.sizeBytes,
                }))
              }
            />
            <div>
              <label className="block text-xs text-slate-500 mb-1">Or paste an institutional document URL</label>
              <input
                type="url"
                value={form.fileUrl}
                onChange={(e) => setForm((f) => ({ ...f, fileUrl: e.target.value }))}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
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
                {busy ? 'Uploading...' : 'Submit Resource'}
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
          title="Delete Resource"
          message={`Remove "${deleteTarget?.title}" from the resource library?`}
          confirmLabel="Delete"
        />

        <ReportModal
          open={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="RESOURCE"
          targetId={reportTarget?.id}
          targetLabel={reportTarget?.title}
        />
      </div>
    </DashboardShell>
  );
}
