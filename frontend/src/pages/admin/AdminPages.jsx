import {
  Ban,
  CheckCircle2,
  Copy,
  FileCheck,
  Flag,
  KeyRound,
  Mail,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ConfirmDialog,
  EmptyState,
  LoadingRows,
  Modal,
  StatusNotice,
  formatDateTime,
} from '../../components/CommonUI';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

// =========================================================================
// 1. ADMINISTRATOR OVERVIEW & METRICS
// =========================================================================
export function AdminDashboardPage() {
  const [metrics, setMetrics] = useState(null);
  const [contactMessages, setContactMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [m, msgs] = await Promise.all([
        apiRequest('/api/v1/admin/metrics'),
        apiRequest('/api/v1/admin/contact-messages'),
      ]);
      setMetrics(m);
      setContactMessages(msgs.messages || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMessageStatus = async (id, status) => {
    await apiRequest(`/api/v1/admin/contact-messages/${id}`, {
      method: 'PATCH',
      body: { status },
    });
    loadData();
  };

  const metricCards = metrics
    ? [
        { label: 'Total Users', value: metrics.totalUsers },
        { label: 'Students', value: metrics.totalStudents },
        { label: 'Teacher / Staff', value: metrics.totalStaff },
        { label: 'Active Accounts', value: metrics.activeAccounts, accent: 'text-emerald-600' },
        { label: 'Suspended Accounts', value: metrics.suspendedAccounts, accent: 'text-red-600' },
        { label: 'Pending Invitations', value: metrics.pendingInvitations, accent: 'text-amber-600' },
        { label: 'Announcements', value: metrics.totalAnnouncements },
        { label: 'Campus Events', value: metrics.totalEvents },
        { label: 'Event Registrations', value: metrics.eventRegistrations },
        { label: 'Academic Resources', value: metrics.totalResources },
        { label: 'Marketplace Listings', value: metrics.marketplaceListings },
        { label: 'Community Posts', value: metrics.communityPosts },
        { label: 'Open Feedback', value: metrics.openFeedback, accent: 'text-[#2563EB]' },
        { label: 'Open Moderation Reports', value: metrics.openReports, accent: 'text-red-600' },
      ]
    : [];

  return (
    <DashboardShell>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#2563EB]">CampusConnect Control Center</p>
            <h1 className="mt-1 font-display text-2xl font-bold">Platform Administration</h1>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              Monitor campus activity, provision student and staff accounts, assign permissions, and audit security.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Provision User</span>
            </Link>
            <Link
              to="/admin/invitations"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Invitations</span>
            </Link>
            <Link
              to="/admin/reports"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Reports</span>
            </Link>
            <Link
              to="/admin/audit-logs"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileCheck className="h-3.5 w-3.5" />
              <span>Audit Logs</span>
            </Link>
          </div>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {loading ? (
          <LoadingRows count={4} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {metricCards.map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                >
                  <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">{card.label}</div>
                  <div className={`mt-2 font-mono text-2xl font-bold tabular-nums ${card.accent || ''}`}>
                    {card.value ?? 0}
                  </div>
                </div>
              ))}
            </div>

            {/* Public Website Contact Form Submissions */}
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold">Public Contact Inquiries</h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Messages submitted via the public CampusConnect Contact page.
                  </p>
                </div>
              </div>
              {contactMessages.length === 0 ? (
                <p className="text-sm text-[#64748B]">No contact inquiries submitted yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {contactMessages.slice(0, 12).map((msg) => (
                    <div key={msg.id} className="py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="text-xs text-[#64748B]">
                          {msg.name} ({msg.email}) · {formatDateTime(msg.createdAt)}
                        </div>
                        <div className="mt-1 text-sm font-semibold">{msg.subject}</div>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{msg.message}</p>
                      </div>
                      <select
                        value={msg.status}
                        onChange={(e) => handleMessageStatus(msg.id, e.target.value)}
                        aria-label={`Update status for ${msg.subject}`}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium shrink-0"
                      >
                        <option value="NEW">New</option>
                        <option value="REVIEWED">Reviewed</option>
                        <option value="RESOLVED">Resolved</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}

// =========================================================================
// 2. USER & PERMISSION MANAGEMENT
// =========================================================================
export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [notice, setNotice] = useState(null);
  const [inviteBanner, setInviteBanner] = useState(null);
  const [resentInvitation, setResentInvitation] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    role: 'STUDENT',
    studentId: '',
    academicLevel: '',
    section: '',
    department: '',
    staffDesignation: '',
    permissions: [],
  });

  const [editForm, setEditForm] = useState({
    name: '',
    role: 'STUDENT',
    status: 'ACTIVE',
    studentId: '',
    academicLevel: '',
    section: '',
    department: '',
    staffDesignation: '',
    permissions: [],
  });

  const loadPermissions = useCallback(async () => {
    try {
      const res = await apiRequest('/api/v1/admin/permissions');
      setPermissions(res.permissions || []);
    } catch {
      // Ignore
    }
  }, []);

  const loadUsers = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '15' });
        if (search.trim()) params.set('q', search.trim());
        if (roleFilter) params.set('role', roleFilter);
        if (statusFilter) params.set('status', statusFilter);
        const res = await apiRequest(`/api/v1/admin/users?${params.toString()}`);
        setUsers(res.items || []);
        setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch (err) {
        setNotice({ type: 'error', message: err.message });
      } finally {
        setLoading(false);
      }
    },
    [search, roleFilter, statusFilter]
  );

  useEffect(() => {
    loadPermissions();
  }, [loadPermissions]);

  useEffect(() => {
    loadUsers(1);
  }, [loadUsers]);

  const togglePerm = (list, code) =>
    list.includes(code) ? list.filter((c) => c !== code) : [...list, code];

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest('/api/v1/admin/users', {
        method: 'POST',
        body: createForm,
      });
      setCreateOpen(false);
      setCreateForm({
        name: '',
        email: '',
        role: 'STUDENT',
        studentId: '',
        academicLevel: '',
        section: '',
        department: '',
        staffDesignation: '',
        permissions: [],
      });
      const fullLink = `${window.location.origin}${res.invitation.activationPath}`;
      setInviteBanner({
        email: res.user.email,
        emailSent: res.invitation.emailSent,
        emailConfigured: res.invitation.emailConfigured,
        link: fullLink,
      });
      loadUsers(1);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const openEditModal = (u) => {
    setEditTarget(u);
    setEditForm({
      name: u.name || '',
      role: u.role,
      status: u.status,
      studentId: u.profile?.studentId || '',
      academicLevel: u.profile?.academicLevel || '',
      section: u.profile?.section || '',
      department: u.profile?.department || '',
      staffDesignation: u.profile?.staffDesignation || '',
      permissions: u.permissions || [],
    });
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/admin/users/${editTarget.id}`, {
        method: 'PATCH',
        body: editForm,
      });
      setEditTarget(null);
      setNotice({ type: 'success', message: 'User account and permissions updated.' });
      loadUsers(pagination.page);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction.type === 'DELETE') {
        await apiRequest(`/api/v1/admin/users/${confirmAction.user.id}`, {
          method: 'DELETE',
        });
        setNotice({
          type: 'success',
          message: `${confirmAction.user.name} and related records were permanently deleted.`,
        });
      } else if (confirmAction.type === 'REVOKE') {
        await apiRequest(`/api/v1/admin/users/${confirmAction.user.id}/access`, {
          method: 'DELETE',
        });
        setNotice({ type: 'success', message: 'Access revoked and active sessions terminated.' });
      } else {
        await apiRequest(`/api/v1/admin/users/${confirmAction.user.id}`, {
          method: 'PATCH',
          body: { status: confirmAction.nextStatus },
        });
        setNotice({
          type: 'success',
          message: `${confirmAction.user.name} updated to ${confirmAction.nextStatus}.`,
        });
      }
      setConfirmAction(null);
      loadUsers(confirmAction.type === 'DELETE' ? 1 : pagination.page);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleResendInvitation = async (user) => {
    if (!user.latestInvitationId) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest(`/api/v1/admin/invitations/${user.latestInvitationId}/resend`, {
        method: 'POST',
        body: {},
      });
      setResentInvitation({
        email: user.email,
        emailSent: res.emailSent,
        emailConfigured: res.emailConfigured,
        link: `${window.location.origin}${res.activationPath}`,
      });
      loadUsers(pagination.page);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const copyText = (text) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setNotice({ type: 'success', message: 'Activation link copied to clipboard.' });
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">User & Access Management</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Create Student or Teacher/Staff accounts, trigger email invitations, and manage delegated permissions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" />
            <span>Create Account</span>
          </button>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {inviteBanner && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-blue-900 dark:text-blue-200">
                Account provisioned for {inviteBanner.email}
              </div>
              <button
                type="button"
                onClick={() => setInviteBanner(null)}
                className="text-xs text-blue-700 dark:text-blue-300 hover:underline"
              >
                Dismiss
              </button>
            </div>
            <p className="mt-1 text-xs text-blue-800 dark:text-blue-300">
              {inviteBanner.emailSent
                ? 'Activation email sent via Gmail SMTP. Direct single-use link:'
                : inviteBanner.emailConfigured
                  ? 'Account created, but email delivery failed. Check Render logs; share this single-use activation link directly:'
                  : 'SMTP email is not configured; share this single-use activation link directly:'}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded-md bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs border border-blue-200 dark:border-blue-900">
                {inviteBanner.link}
              </code>
              <button
                type="button"
                onClick={() => copyText(inviteBanner.link)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
          </div>
        )}

        {resentInvitation && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-4 text-sm">
            <div className="font-semibold text-blue-900 dark:text-blue-200">
              New activation link for {resentInvitation.email}
            </div>
            <p className="mt-1 text-xs text-blue-800 dark:text-blue-300">
              {resentInvitation.emailSent
                ? 'A new activation email was sent. The previous invitation link is no longer valid.'
                : resentInvitation.emailConfigured
                  ? 'Email delivery failed. Check Render logs and share this new single-use link directly:'
                  : 'SMTP is not configured. Share this new single-use link directly:'}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded-md bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs border border-blue-200 dark:border-blue-900">
                {resentInvitation.link}
              </code>
              <button
                type="button"
                onClick={() => copyText(resentInvitation.link)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
            >
              <option value="">All Roles</option>
              <option value="STUDENT">Student</option>
              <option value="STAFF">Teacher / Staff</option>
              <option value="ADMIN">Administrator</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING">Pending Activation</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, ID..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={5} />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching user accounts"
            description="Adjust your search filter or create a new Student or Teacher/Staff account."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs text-[#64748B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Role & Department</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Permissions</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[#111827] dark:text-white">{u.name}</div>
                      <div className="text-xs text-[#64748B]">{u.email}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-semibold">
                        {u.role}
                        {u.profile?.studentId ? ` · ${u.profile.studentId}` : ''}
                      </div>
                      <div className="text-[#64748B]">
                        {u.profile?.department || '—'}
                        {u.profile?.staffDesignation ? ` · ${u.profile.staffDesignation}` : ''}
                        {u.profile?.academicLevel ? ` · ${u.profile.academicLevel}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold">
                      <span
                        className={
                          u.status === 'ACTIVE'
                            ? 'text-emerald-600'
                            : u.status === 'PENDING'
                            ? 'text-amber-600'
                            : 'text-red-600'
                        }
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B] max-w-xs">
                      {u.role === 'ADMIN'
                        ? 'Full Administrator Access'
                        : u.permissions?.length
                        ? u.permissions.join(', ')
                        : 'Standard Role Access'}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Edit
                      </button>
                      {u.role !== 'ADMIN' && u.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'STATUS',
                              nextStatus: 'SUSPENDED',
                              user: u,
                              title: 'Suspend Account',
                              message: `Suspend ${u.name}? Active sessions will be revoked immediately.`,
                            })
                          }
                          className="rounded-lg border border-amber-200 dark:border-amber-900/50 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-400"
                        >
                          Suspend
                        </button>
                      )}
                      {u.role !== 'ADMIN' && (u.status === 'SUSPENDED' || u.status === 'INACTIVE') && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'STATUS',
                              nextStatus: 'ACTIVE',
                              user: u,
                              title: 'Reactivate Account',
                              message: `Restore ACTIVE access for ${u.name}?`,
                            })
                          }
                          className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                        >
                          Activate
                        </button>
                      )}
                      {u.role !== 'ADMIN' && u.status !== 'INACTIVE' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'REVOKE',
                              user: u,
                              title: 'Revoke Access',
                              message: `Permanently revoke campus access and pending invitations for ${u.name}?`,
                            })
                          }
                          className="rounded-lg border border-red-200 dark:border-red-900/50 px-2.5 py-1 text-xs font-medium text-red-600"
                        >
                          Revoke
                        </button>
                      )}
                      {u.role !== 'ADMIN' && u.status === 'PENDING' && u.latestInvitationId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleResendInvitation(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                        >
                          <RefreshCw className="h-3 w-3" /> Resend link
                        </button>
                      )}
                      {u.role !== 'ADMIN' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'DELETE',
                              user: u,
                              title: 'Permanently Delete Account',
                              message: `Permanently delete ${u.name} (${u.email})? This cannot be undone. The account's related records, including content they created, will also be deleted.`,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 px-2.5 py-1 text-xs font-medium text-red-600"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 px-4 py-3 text-xs">
                <span className="text-[#64748B] tabular-nums">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} accounts)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => loadUsers(pagination.page - 1)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => loadUsers(pagination.page + 1)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Create User Modal */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Create Student or Staff Account"
          subtitle="An invitation email with a single-use activation link will be generated."
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Institutional Email</label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Account Role</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="STUDENT">Student</option>
                  <option value="STAFF">Teacher / Staff</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Department</label>
                <input
                  type="text"
                  value={createForm.department}
                  onChange={(e) => setCreateForm((f) => ({ ...f, department: e.target.value }))}
                  placeholder="Computer Science"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {createForm.role === 'STUDENT' ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Student ID</label>
                  <input
                    type="text"
                    value={createForm.studentId}
                    onChange={(e) => setCreateForm((f) => ({ ...f, studentId: e.target.value }))}
                    placeholder="CC-2026-001"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Academic Level</label>
                  <input
                    type="text"
                    value={createForm.academicLevel}
                    onChange={(e) => setCreateForm((f) => ({ ...f, academicLevel: e.target.value }))}
                    placeholder="Sophomore / 2nd Year"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Section</label>
                  <input
                    type="text"
                    value={createForm.section}
                    onChange={(e) => setCreateForm((f) => ({ ...f, section: e.target.value }))}
                    placeholder="A"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1">Staff Designation</label>
                  <input
                    type="text"
                    value={createForm.staffDesignation}
                    onChange={(e) => setCreateForm((f) => ({ ...f, staffDesignation: e.target.value }))}
                    placeholder="Assistant Professor / Student Affairs Coordinator"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Assign Staff Permissions</label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {permissions.map((perm) => (
                      <label
                        key={perm.code}
                        className="flex items-start gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={createForm.permissions.includes(perm.code)}
                          onChange={() =>
                            setCreateForm((f) => ({
                              ...f,
                              permissions: togglePerm(f.permissions, perm.code),
                            }))
                          }
                          className="mt-0.5"
                        />
                        <div>
                          <div className="font-semibold">{perm.code}</div>
                          <div className="text-[#64748B]">{perm.description}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {busy ? 'Creating & Inviting...' : 'Create Account & Send Invite'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Edit User & Permissions Modal */}
        <Modal
          open={Boolean(editTarget)}
          onClose={() => setEditTarget(null)}
          title={`Edit User: ${editTarget?.name || ''}`}
          maxWidth="max-w-2xl"
        >
          {editTarget && (
            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Department</label>
                  <input
                    type="text"
                    value={editForm.department}
                    onChange={(e) => setEditForm((f) => ({ ...f, department: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {editTarget.role !== 'ADMIN' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium mb-1">Role</label>
                    <select
                      value={editForm.role}
                      onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    >
                      <option value="STUDENT">Student</option>
                      <option value="STAFF">Teacher / Staff</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Account Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    >
                      <option value="PENDING">Pending</option>
                      <option value="ACTIVE">Active</option>
                      <option value="SUSPENDED">Suspended</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>
                  </div>
                </div>
              )}

              {editForm.role === 'STAFF' && (
                <div>
                  <label className="block text-sm font-medium mb-2">Delegated Staff Permissions</label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {permissions.map((perm) => (
                      <label
                        key={perm.code}
                        className="flex items-start gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={editForm.permissions.includes(perm.code)}
                          onChange={() =>
                            setEditForm((f) => ({
                              ...f,
                              permissions: togglePerm(f.permissions, perm.code),
                            }))
                          }
                          className="mt-0.5"
                        />
                        <div>
                          <div className="font-semibold">{perm.code}</div>
                          <div className="text-[#64748B]">{perm.description}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm"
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
          open={Boolean(confirmAction)}
          onClose={() => setConfirmAction(null)}
          onConfirm={handleConfirmStatusChange}
          danger={
            confirmAction?.type === 'DELETE' ||
            confirmAction?.type === 'REVOKE' ||
            confirmAction?.nextStatus === 'SUSPENDED'
          }
          busy={busy}
          title={confirmAction?.title}
          message={confirmAction?.message}
          confirmLabel={confirmAction?.type === 'DELETE' ? 'Delete Permanently' : 'Confirm'}
        />
      </div>
    </DashboardShell>
  );
}

// =========================================================================
// 3. INVITATION MANAGEMENT
// =========================================================================
export function AdminInvitationsPage() {
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [resentLink, setResentLink] = useState('');
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/v1/admin/invitations?limit=40');
      setInvitations(res.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvitations();
  }, [loadInvitations]);

  const handleResend = async (inv) => {
    setBusy(true);
    try {
      const res = await apiRequest(`/api/v1/admin/invitations/${inv.id}/resend`, {
        method: 'POST',
        body: {},
      });
      setResentLink(`${window.location.origin}${res.activationPath}`);
      setNotice({
        type: res.emailSent ? 'success' : 'info',
        message: res.emailSent
          ? `New single-use invitation emailed to ${inv.user?.email}.`
          : `New single-use invitation generated for ${inv.user?.email}, but the email was not delivered. Share the link below directly.`,
      });
      loadInvitations();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/admin/invitations/${revokeTarget.id}/revoke`, {
        method: 'POST',
        body: {},
      });
      setRevokeTarget(null);
      setNotice({ type: 'success', message: 'Invitation token revoked.' });
      loadInvitations();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const getStatus = (inv) => {
    if (inv.usedAt) return { label: 'Used', cls: 'text-emerald-600' };
    if (inv.revokedAt) return { label: 'Revoked', cls: 'text-red-600' };
    if (new Date(inv.expiresAt) < new Date()) return { label: 'Expired', cls: 'text-amber-600' };
    return { label: 'Pending', cls: 'text-[#2563EB]' };
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Account Invitations</h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Track pending, activated, expired, and revoked onboarding tokens.
          </p>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {resentLink && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-4 text-xs">
            <div className="font-semibold text-blue-900 dark:text-blue-200 mb-1.5">Refreshed Activation Link</div>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded bg-white dark:bg-slate-900 px-3 py-1.5 font-mono">
                {resentLink}
              </code>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(resentLink)}
                className="rounded-lg bg-[#2563EB] px-3 py-1.5 font-semibold text-white"
              >
                Copy
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <LoadingRows count={4} />
        ) : invitations.length === 0 ? (
          <EmptyState
            icon={Mail}
            title="No invitations issued yet"
            description="Create a Student or Teacher/Staff account in Users to dispatch your first invitation."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs text-[#64748B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Recipient</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Invite State</th>
                  <th className="px-4 py-3 font-semibold">Expires</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invitations.map((inv) => {
                  const st = getStatus(inv);
                  return (
                    <tr key={inv.id}>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold">{inv.user?.name}</div>
                        <div className="text-xs text-[#64748B]">{inv.user?.email}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium">{inv.user?.role}</td>
                      <td className={`px-4 py-3.5 text-xs font-semibold ${st.cls}`}>{st.label}</td>
                      <td className="px-4 py-3.5 text-xs font-mono text-[#64748B] tabular-nums">
                        {formatDateTime(inv.expiresAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                        {inv.user?.status !== 'ACTIVE' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleResend(inv)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <RefreshCw className="h-3 w-3" /> Resend
                          </button>
                        )}
                        {!inv.usedAt && !inv.revokedAt && (
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(inv)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 px-2.5 py-1 text-xs font-medium text-red-600"
                          >
                            <Ban className="h-3 w-3" /> Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <ConfirmDialog
          open={Boolean(revokeTarget)}
          onClose={() => setRevokeTarget(null)}
          onConfirm={handleRevoke}
          danger
          busy={busy}
          title="Revoke Invitation"
          message={`Invalidate the onboarding link for ${revokeTarget?.user?.email}?`}
          confirmLabel="Revoke Token"
        />
      </div>
    </DashboardShell>
  );
}

// =========================================================================
// 4. MODERATION REPORTS
// =========================================================================
export function AdminReportsPage() {
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ status: 'RESOLVED', resolutionNote: '', removeContent: false });
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      const res = await apiRequest(`/api/v1/admin/reports${q}`);
      setReports(res.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleResolve = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/admin/reports/${selected.id}`, {
        method: 'PATCH',
        body: form,
      });
      setSelected(null);
      setNotice({ type: 'success', message: 'Moderation report updated.' });
      loadReports();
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
            <h1 className="font-display text-2xl font-bold">Content Moderation Reports</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Review flagged posts, listings, resources, and lost & found items.
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
          >
            <option value="">All Reports</option>
            <option value="OPEN">Open</option>
            <option value="REVIEWED">Reviewed</option>
            <option value="RESOLVED">Resolved</option>
            <option value="DISMISSED">Dismissed</option>
          </select>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {loading ? (
          <LoadingRows count={4} />
        ) : reports.length === 0 ? (
          <EmptyState
            icon={Flag}
            title="No moderation reports"
            description="Reported campus items will appear here for review."
          />
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="text-xs text-[#64748B]">
                    {r.targetType} · Reported by {r.reporter?.name} · {formatDateTime(r.createdAt)}
                  </div>
                  <div className="mt-1 font-semibold text-sm">{r.reason}</div>
                  {r.details && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{r.details}</p>}
                  {r.resolutionNote && (
                    <p className="mt-2 text-xs text-emerald-600">Resolution: {r.resolutionNote}</p>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-semibold text-[#2563EB]">{r.status}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(r);
                      setForm({ status: 'RESOLVED', resolutionNote: r.resolutionNote || '', removeContent: false });
                    }}
                    className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Resolve Moderation Report">
          {selected && (
            <form onSubmit={handleResolve} className="space-y-4">
              <div className="text-xs text-[#64748B]">
                Target: {selected.targetType} ({selected.targetId})
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Outcome Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="RESOLVED">Resolved</option>
                  <option value="REVIEWED">Reviewed</option>
                  <option value="DISMISSED">Dismissed</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Resolution Note</label>
                <textarea
                  rows={3}
                  value={form.resolutionNote}
                  onChange={(e) => setForm((f) => ({ ...f, resolutionNote: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-red-600">
                <input
                  type="checkbox"
                  checked={form.removeContent}
                  onChange={(e) => setForm((f) => ({ ...f, removeContent: e.target.checked }))}
                />
                <span>Remove or reject the reported target content</span>
              </label>
              <div className="flex justify-end gap-3 pt-2">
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
                  {busy ? 'Saving...' : 'Save Decision'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    </DashboardShell>
  );
}

// =========================================================================
// 5. AUDIT LOGS
// =========================================================================
export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '25' });
        if (actionFilter.trim()) params.set('action', actionFilter.trim());
        const res = await apiRequest(`/api/v1/admin/audit-logs?${params.toString()}`);
        setLogs(res.items || []);
        setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
      } finally {
        setLoading(false);
      }
    },
    [actionFilter]
  );

  useEffect(() => {
    loadLogs(1);
  }, [loadLogs]);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Security Audit Logs</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Immutable ledger of logins, password changes, user provisioning, permission edits, and moderation.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              placeholder="Filter action (e.g. PASSWORD, USER)..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={5} />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={FileCheck}
            title="No audit events found"
            description="Administrative and security events will be recorded automatically."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[#64748B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Target</th>
                  <th className="px-4 py-3 font-semibold">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#111827] dark:text-white">
                      {log.action}
                    </td>
                    <td className="px-4 py-3">
                      {log.actor ? `${log.actor.name} (${log.actor.role})` : 'System'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#64748B]">
                      {log.targetType} {log.targetId ? `· ${log.targetId.slice(0, 12)}` : ''}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#64748B]">{log.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 px-4 py-3 text-xs">
                <span className="text-[#64748B] tabular-nums">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => loadLogs(pagination.page - 1)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => loadLogs(pagination.page + 1)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

// =========================================================================
// 6. PLATFORM SETTINGS
// =========================================================================
export function AdminSettingsPage() {
  const [form, setForm] = useState({
    platformName: 'CampusConnect',
    allowContactForm: true,
    requireResourceApproval: true,
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    apiRequest('/api/v1/admin/settings')
      .then((res) => {
        if (res.settings) {
          setForm({
            platformName: res.settings.platformName || 'CampusConnect',
            allowContactForm: Boolean(res.settings.allowContactForm),
            requireResourceApproval: Boolean(res.settings.requireResourceApproval),
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiRequest('/api/v1/admin/settings', { method: 'PATCH', body: form });
      setNotice({ type: 'success', message: 'Platform configuration updated.' });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="font-display text-2xl font-bold">Platform Configuration</h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Configure institutional governance defaults and public contact availability.
          </p>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        {loading ? (
          <LoadingRows count={2} />
        ) : (
          <form
            onSubmit={handleSave}
            className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Settings className="h-5 w-5 text-[#2563EB]" />
              <h2 className="font-display text-lg font-semibold">System Settings</h2>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">Institution / Platform Title</label>
              <input
                type="text"
                required
                value={form.platformName}
                onChange={(e) => setForm((f) => ({ ...f, platformName: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={form.requireResourceApproval}
                onChange={(e) => setForm((f) => ({ ...f, requireResourceApproval: e.target.checked }))}
                className="mt-1"
              />
              <div>
                <div className="font-medium">Require Faculty/Admin approval for student resources</div>
                <div className="text-xs text-[#64748B]">
                  Student uploads wait in Pending status until verified by authorized staff or administrator.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={form.allowContactForm}
                onChange={(e) => setForm((f) => ({ ...f, allowContactForm: e.target.checked }))}
                className="mt-1"
              />
              <div>
                <div className="font-medium">Accept public website contact inquiries</div>
                <div className="text-xs text-[#64748B]">
                  Enables visitors on the public Contact page to submit inquiries stored in Neon PostgreSQL.
                </div>
              </div>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Link
                to="/settings"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Manage personal admin password (with email code)</span>
              </Link>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{busy ? 'Saving...' : 'Save Configuration'}</span>
              </button>
            </div>
          </form>
        )}

        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start gap-3 text-xs text-[#64748B]">
          <Shield className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
          <div>
            Initial administrator bootstrap (`setup-admin`) is permanently locked once an administrator exists. Public
            account registration is disabled across the platform.
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
