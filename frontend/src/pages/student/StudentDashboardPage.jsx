import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Calendar,
  Megaphone,
  MessageSquare,
  Plus,
  Users,
  UsersRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, LoadingRows, formatDate, formatDateTime } from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

export function StudentDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/v1/dashboard/student')
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell>
      <div className="space-y-8">
        {/* Welcome + Profile Summary */}
        <div className="flex flex-col gap-5 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#2563EB]">Student Workspace</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#111827] dark:text-white">
              Welcome back, {user?.name}
            </h1>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              {user?.profile?.department || 'General Studies'}
              {user?.profile?.academicLevel ? ` · ${user.profile.academicLevel}` : ''}
              {user?.profile?.section ? ` · Section ${user.profile.section}` : ''}
              {user?.profile?.studentId ? ` · ID ${user.profile.studentId}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/student/resources"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Share Resource</span>
            </Link>
            <Link
              to="/student/study-groups"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <UsersRound className="h-3.5 w-3.5" />
              <span>Study Groups</span>
            </Link>
            <Link
              to="/student/feedback"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Submit Feedback</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        ) : (
          <>
            {/* Overview Metrics */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">Registered Events</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {data?.stats?.registeredEventsCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">My Study Groups</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {data?.stats?.myStudyGroupsCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">Club Memberships</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {data?.stats?.myClubsCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">Unread Alerts</div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#2563EB] tabular-nums">
                  {data?.stats?.unreadNotifications ?? 0}
                </div>
              </div>
            </div>

            {/* Primary Activity Grid */}
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Recent Announcements */}
              <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Recent Announcements</h2>
                  </div>
                  <Link to="/student/announcements" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    View all
                  </Link>
                </div>
                {!data?.recentAnnouncements?.length ? (
                  <EmptyState icon={Megaphone} title="No announcements yet" description="Official college notices will appear here." />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentAnnouncements.map((a) => (
                      <Link key={a.id} to="/student/announcements" className="block py-3 hover:opacity-80">
                        <div className="text-xs text-[#64748B] dark:text-slate-400">
                          {a.category} · {a.priority} · {formatDate(a.publishAt)}
                          {!a.isRead ? ' · Unread' : ''}
                        </div>
                        <div className="mt-1 text-sm font-semibold text-[#111827] dark:text-white">{a.title}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Upcoming Events */}
              <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Upcoming Events</h2>
                  </div>
                  <Link to="/student/events" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    Explore calendar
                  </Link>
                </div>
                {!data?.upcomingEvents?.length ? (
                  <EmptyState icon={Calendar} title="No upcoming events" description="Check back soon for campus workshops and seminars." />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.upcomingEvents.map((ev) => (
                      <Link key={ev.id} to="/student/events" className="block py-3 hover:opacity-80">
                        <div className="text-xs text-[#64748B] dark:text-slate-400">
                          {ev.category} · {formatDateTime(ev.startsAt)} · {ev.location}
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{ev.title}</span>
                          <span className="text-xs font-mono text-[#64748B] tabular-nums">
                            {ev._count?.registrations || 0}/{ev.capacity}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Latest Opportunities */}
              <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Latest Opportunities</h2>
                  </div>
                  <Link to="/student/opportunities" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    Browse all
                  </Link>
                </div>
                {!data?.latestOpportunities?.length ? (
                  <EmptyState icon={Award} title="No active opportunities" description="Scholarships, internships, and hackathons will appear here." />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.latestOpportunities.map((op) => (
                      <Link key={op.id} to="/student/opportunities" className="block py-3 hover:opacity-80">
                        <div className="text-xs text-[#64748B] dark:text-slate-400">
                          {op.type} · {op.organizer} · Due {formatDate(op.deadline)}
                        </div>
                        <div className="mt-1 text-sm font-semibold">{op.title}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Academic Resources */}
              <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Recent Academic Resources</h2>
                  </div>
                  <Link to="/student/resources" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    Open library
                  </Link>
                </div>
                {!data?.recentResources?.length ? (
                  <EmptyState icon={BookOpen} title="No approved resources yet" description="Upload lecture notes or lab guides in Resources." />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentResources.map((r) => (
                      <Link key={r.id} to="/student/resources" className="block py-3 hover:opacity-80">
                        <div className="text-xs text-[#64748B] dark:text-slate-400">
                          {r.subject} · {r.academicLevel} · {r.downloadsCount} downloads
                        </div>
                        <div className="mt-1 text-sm font-semibold">{r.title}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Study Group & Community Activity + Notifications */}
              <div className="lg:col-span-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <UsersRound className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Study Group Activity</h2>
                  </div>
                  <Link to="/student/study-groups" className="text-xs text-[#2563EB] hover:underline">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                {!data?.studyGroupActivity?.length ? (
                  <p className="text-sm text-slate-500">No recent study group discussions.</p>
                ) : (
                  <div className="space-y-3">
                    {data.studyGroupActivity.map((post) => (
                      <div key={post.id} className="border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0">
                        <div className="text-xs text-slate-500">
                          {post.group?.name} · {post.author?.name}
                        </div>
                        <p className="mt-1 text-sm line-clamp-2">{post.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="font-display text-base font-bold">Community Feed</h2>
                  </div>
                  <Link to="/student/community" className="text-xs text-[#2563EB] hover:underline">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                {!data?.communityActivity?.length ? (
                  <p className="text-sm text-slate-500">No community posts yet.</p>
                ) : (
                  <div className="space-y-3">
                    {data.communityActivity.map((post) => (
                      <div key={post.id} className="border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0">
                        <div className="text-xs text-slate-500">
                          {post.author?.name} · {post.category}
                        </div>
                        <p className="mt-1 text-sm line-clamp-2">{post.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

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
                  <div className="space-y-3">
                    {data.notifications.map((n) => (
                      <div key={n.id} className="border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</div>
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">{n.message}</p>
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
