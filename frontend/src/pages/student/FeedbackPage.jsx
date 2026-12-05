import { MessageSquare, Plus, Shield } from 'lucide-react';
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

const CATEGORIES = [
  'SUGGESTIONS',
  'COMPLAINTS',
  'ACADEMIC_ISSUES',
  'INFRASTRUCTURE',
  'ADMINISTRATION',
  'FACILITIES',
  'OTHER',
];
const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];

export function FeedbackPage({ reviewMode = false }) {
  const { hasPermission } = useAuth();
  const canReview = hasPermission('review_feedback');
  const showReviewQueue = reviewMode && canReview;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    category: 'SUGGESTIONS',
    subject: '',
    message: '',
    attachmentUrl: '',
    isAnonymous: false,
  });

  const [responseForm, setResponseForm] = useState({ status: 'UNDER_REVIEW', message: '' });

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = showReviewQueue ? '/api/v1/feedback' : '/api/v1/feedback/mine';
      const data = await apiRequest(endpoint);
      setItems(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [showReviewQueue]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/feedback', { method: 'POST', body: form });
      setCreateOpen(false);
      setForm({ category: 'SUGGESTIONS', subject: '', message: '', attachmentUrl: '', isAnonymous: false });
      setNotice({ type: 'success', message: 'Your feedback has been logged and assigned a tracking record.' });
      loadFeedback();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/feedback/${selected.id}/respond`, {
        method: 'POST',
        body: responseForm,
      });
      setSelected(null);
      setResponseForm({ status: 'UNDER_REVIEW', message: '' });
      setNotice({ type: 'success', message: 'Feedback response saved and submitter notified.' });
      loadFeedback();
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
            <h1 className="font-display text-2xl font-bold">
              {showReviewQueue ? 'Campus Feedback Review' : 'Feedback & Campus Issues'}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              {showReviewQueue
                ? 'Review student submissions, update resolution statuses, and post official responses.'
                : 'Submit suggestions, complaints, or facility issues—optionally anonymously—and track official resolution.'}
            </p>
          </div>
          {!showReviewQueue && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Submit Feedback</span>
            </button>
          )}
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {loading ? (
          <LoadingRows count={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title={showReviewQueue ? 'No feedback submissions to review' : 'No feedback submitted yet'}
            description={
              showReviewQueue
                ? 'Student suggestions and campus issue reports will appear here.'
                : 'Use Submit Feedback to report a campus issue or share a suggestion.'
            }
          />
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span>
                    {item.category.replace('_', ' ')} · Submitted {formatDateTime(item.createdAt)}
                    {item.isAnonymous ? ' · Anonymous' : ''}
                    {showReviewQueue && item.submitter?.name ? ` · By ${item.submitter.name}` : ''}
                  </span>
                  <span
                    className={`font-semibold ${
                      item.status === 'RESOLVED'
                        ? 'text-emerald-600'
                        : item.status === 'REJECTED'
                        ? 'text-red-600'
                        : 'text-[#2563EB]'
                    }`}
                  >
                    {item.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-bold">{item.subject}</h3>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                      {item.message}
                    </p>
                  </div>
                  {showReviewQueue && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(item);
                        setResponseForm({ status: item.status, message: '' });
                      }}
                      className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white shrink-0"
                    >
                      Review / Respond
                    </button>
                  )}
                </div>

                {item.responses?.length > 0 && (
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                    <div className="text-xs font-semibold text-[#111827] dark:text-slate-200">
                      Official Responses
                    </div>
                    {item.responses.map((resp) => (
                      <div key={resp.id} className="rounded-lg bg-slate-50 dark:bg-slate-800 p-3 text-xs">
                        <div className="font-semibold text-[#2563EB]">
                          {resp.responder?.name} ({resp.responder?.role}) · {formatDateTime(resp.createdAt)}
                        </div>
                        <p className="mt-1 text-slate-700 dark:text-slate-200">{resp.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Submit Feedback Modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Submit Campus Feedback">
          <form onSubmit={handleSubmitFeedback} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Subject</label>
              <input
                type="text"
                required
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="Brief summary of your issue or suggestion"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Details</label>
              <textarea
                rows={4}
                required
                minLength={10}
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <FileUploadControl
              kind="image"
              folder="campusconnect/feedback"
              label="Optional Screenshot / Photo"
              value={form.attachmentUrl}
              onChange={(url) => setForm((f) => ({ ...f, attachmentUrl: url }))}
            />
            <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={form.isAnonymous}
                onChange={(e) => setForm((f) => ({ ...f, isAnonymous: e.target.checked }))}
              />
              <Shield className="h-4 w-4 text-[#2563EB] shrink-0" />
              <span>Submit anonymously (your name and email are withheld from reviewers)</span>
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
                className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white"
              >
                {busy ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Staff/Admin Review Modal */}
        <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Respond to Feedback">
          {selected && (
            <form onSubmit={handleRespond} className="space-y-4">
              <div className="text-sm font-semibold">{selected.subject}</div>
              <p className="text-xs text-slate-500">{selected.message}</p>
              <div>
                <label className="block text-sm font-medium mb-1">Update Status</label>
                <select
                  value={responseForm.status}
                  onChange={(e) => setResponseForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Official Response</label>
                <textarea
                  rows={4}
                  value={responseForm.message}
                  onChange={(e) => setResponseForm((f) => ({ ...f, message: e.target.value }))}
                  placeholder="Provide resolution notes or next steps..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white"
                >
                  {busy ? 'Saving...' : 'Save Update'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    </DashboardShell>
  );
}
