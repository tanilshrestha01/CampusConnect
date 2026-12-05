import {
  Bell,
  BookOpen,
  Calendar,
  Check,
  KeyRound,
  Megaphone,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, LoadingRows, StatusNotice, formatDate, formatDateTime } from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

const PERMISSION_LABELS = {
  manage_announcements: 'Manage Announcements',
  manage_events: 'Manage Events',
  manage_resources: 'Approve & Manage Resources',
  review_feedback: 'Review Student Feedback',
  manage_opportunities: 'Publish Opportunities',
  moderate_community: 'Moderate Community',
};

export function StaffDashboardPage() {
  const { user, hasPermission } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/v1/dashboard/staff');
      setData(res);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleResourceDecision = async (id, status) => {
    try {
      await apiRequest(`/api/v1/resources/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setNotice({
        type: 'success',
        message: `Resource marked ${status.toLowerCase()}.`,
      });
      loadDashboard();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const assignedPerms = data?.permissions || user?.permissions || [];

  return (
    <DashboardShell>
      <div className="space-y-8">
        {/* Welcome Banner */}
        <div className="flex flex-col gap-5 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#2563EB]">Faculty & Staff Portal</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#111827] dark:text-white">
              Welcome, {user?.name}
            </h1>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              {user?.profile?.staffDesignation || 'Faculty & Campus Staff'}
              {user?.profile?.department ? ` · ${user.profile.department}` : ''}
              {' · '}
              {assignedPerms.length} delegated permission{assignedPerms.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {hasPermission('manage_announcements') && (
              <Link
                to="/staff/announcements"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Post Announcement</span>
              </Link>
            )}
            {hasPermission('manage_events') && (
              <Link
                to="/staff/events"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Manage Events</span>
              </Link>
            )}
            <Link
              to="/staff/resources"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Resources</span>
            </Link>
            {hasPermission('review_feedback') && (
              <Link
                to="/staff/feedback"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Review Feedback</span>
              </Link>
            )}
          </div>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {loading ? (
          <LoadingRows count={4} />
        ) : (
          <>
            {/* Metrics Row */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">My Announcements</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {data?.stats?.myAnnouncementsCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">Events Organized</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {data?.stats?.myEventsCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">Pending Resource Reviews</div>
                <div className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums">
                  {data?.stats?.pendingResourcesCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">Open Feedback Queue</div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#2563EB] tabular-nums">
                  {data?.stats?.openFeedbackCount ?? 0}
                </div>
              </div>
            </div>

            {/* Assigned Permissions Summary */}
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111827] dark:text-white">
                <KeyRound className="h-4 w-4 text-[#2563EB]" />
                <span>Assigned Role Capabilities</span>
              </div>
              {assignedPerms.length === 0 ? (
                <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                  No elevated content management permissions have been assigned to your account yet. Contact your
                  Administrator if you need announcement, event, resource, or feedback privileges.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#64748B] dark:text-slate-300">
                  {assignedPerms.map((code) => (
                    <span key={code} className="inline-flex items-center gap-1.5 font-medium">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      {PERMISSION_LABELS[code] || code}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Pending Resource Approvals */}
              {hasPermission('manage_resources') && (
                <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-[#2563EB]" />
                      <h2 className="font-display text-base font-bold">Pending Resource Approvals</h2>
                    </div>
                    <Link to="/staff/resources" className="text-xs font-semibold text-[#2563EB] hover:underline">
                      Open library
                    </Link>
                  </div>
                  {!data?.pendingResources?.length ? (
                    <EmptyState
                      icon={BookOpen}
                      title="Approval queue is clear"
                      description="All uploaded study materials have been reviewed."
                    />
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.pendingResources.map((res) => (
                        <div key={res.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{res.title}</div>
                            <div className="text-xs text-[#64748B] dark:text-slate-400">
                              {res.subject} · Uploaded by {res.uploader?.name}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleResourceDecision(res.id, 'APPROVED')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResourceDecision(res.id, 'REJECTED')}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Feedback Queue */}
              {hasPermission('review_feedback') && (
                <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#2563EB]" />
                      <h2 className="font-display text-base font-bold">Student Feedback Queue</h2>
                    </div>
                    <Link to="/staff/feedback" className="text-xs font-semibold text-[#2563EB] hover:underline">
                      Review all
                    </Link>
                  </div>
                  {!data?.recentFeedback?.length ? (
                    <EmptyState
                      icon={MessageSquare}
                      title="No open feedback items"
                      description="New suggestions and issue reports will appear here."
                    />
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.recentFeedback.map((fb) => (
                        <Link key={fb.id} to="/staff/feedback" className="block py-3 hover:opacity-80">
                          <div className="flex items-center justify-between text-xs text-[#64748B]">
                            <span>
                              {fb.category.replace('_', ' ')} · {formatDate(fb.createdAt)}
                              {fb.isAnonymous ? ' · Anonymous' : ''}
                            </span>
                            <span className="font-semibold text-[#2563EB]">{fb.status.replace('_', ' ')}</span>
                          </div>
                          <div className="mt-1 text-sm font-semibold">{fb.subject}</div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Recent Announcements */}
              <div className="lg:col-span-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Recent Announcements</h2>
                  </div>
                </div>
                {!data?.recentAnnouncements?.length ? (
                  <p className="text-sm text-slate-500">No announcements published yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentAnnouncements.map((a) => (
                      <div key={a.id} className="py-3">
                        <div className="text-xs text-[#64748B]">
                          {a.category} · {formatDate(a.publishAt)}
                        </div>
                        <div className="mt-1 text-sm font-semibold">{a.title}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Upcoming Events */}
              <div className="lg:col-span-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Upcoming Events</h2>
                  </div>
                </div>
                {!data?.upcomingEvents?.length ? (
                  <p className="text-sm text-slate-500">No upcoming events scheduled.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.upcomingEvents.map((ev) => (
                      <div key={ev.id} className="py-3">
                        <div className="text-xs text-[#64748B]">
                          {formatDateTime(ev.startsAt)} · {ev._count?.registrations || 0}/{ev.capacity}
                        </div>
                        <div className="mt-1 text-sm font-semibold">{ev.title}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Notifications */}
              <div className="lg:col-span-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Notifications</h2>
                  </div>
                </div>
                {!data?.notifications?.length ? (
                  <p className="text-sm text-slate-500">No notifications yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.notifications.map((n) => (
                      <div key={n.id} className="py-3">
                        <div className="text-xs font-semibold">{n.title}</div>
                        <p className="mt-0.5 text-xs text-[#64748B] line-clamp-2">{n.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
