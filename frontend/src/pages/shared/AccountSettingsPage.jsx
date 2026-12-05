import { KeyRound, Laptop, MailCheck, ShieldCheck, Trash2, User } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { FileUploadControl, ImageWithFallback, StatusNotice, formatDateTime } from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

export function AccountSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();

  // Profile state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    bio: user?.profile?.bio || '',
    phone: user?.profile?.phone || '',
    avatarUrl: user?.profile?.avatarUrl || '',
    department: user?.profile?.department || '',
    staffDesignation: user?.profile?.staffDesignation || '',
    notifyAnnouncements: user?.profile?.notifyAnnouncements ?? true,
    notifyEvents: user?.profile?.notifyEvents ?? true,
    notifyMessages: user?.profile?.notifyMessages ?? true,
    themePreference: user?.profile?.themePreference || theme,
  });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);

  // Role-specific password state
  const isAdmin = user?.role === 'ADMIN';
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    verificationCode: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [codeSent, setCodeSent] = useState(false);
  const [codeBusy, setCodeBusy] = useState(false);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdNotice, setPwdNotice] = useState(null);

  // Active sessions
  const [sessions, setSessions] = useState([]);

  const loadSessions = useCallback(async () => {
    try {
      const data = await apiRequest('/api/v1/auth/sessions');
      setSessions(data.sessions || []);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileBusy(true);
    setProfileNotice(null);
    try {
      await apiRequest('/api/v1/profile', {
        method: 'PATCH',
        body: profileForm,
      });
      if (profileForm.themePreference) {
        setTheme(profileForm.themePreference);
      }
      await refreshUser();
      setProfileNotice({ type: 'success', message: 'Profile and preferences updated.' });
    } catch (err) {
      setProfileNotice({ type: 'error', message: err.message });
    } finally {
      setProfileBusy(false);
    }
  };

  // Administrator ONLY: request email verification code
  const handleSendAdminCode = async () => {
    if (!pwdForm.currentPassword) {
      setPwdNotice({ type: 'error', message: 'Enter your current password before requesting a code.' });
      return;
    }
    setCodeBusy(true);
    setPwdNotice(null);
    try {
      const res = await apiRequest('/api/v1/auth/admin/request-password-code', {
        method: 'POST',
        body: { currentPassword: pwdForm.currentPassword },
      });
      setCodeSent(true);
      setPwdNotice({ type: 'success', message: res.message });
    } catch (err) {
      setPwdNotice({ type: 'error', message: err.message });
    } finally {
      setCodeBusy(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdNotice(null);
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdNotice({ type: 'error', message: 'New password and confirmation do not match.' });
      return;
    }
    setPwdBusy(true);
    try {
      if (isAdmin) {
        // Admin requires currentPassword + verificationCode + newPassword + confirmPassword
        const res = await apiRequest('/api/v1/auth/admin/change-password', {
          method: 'POST',
          body: pwdForm,
        });
        setPwdNotice({ type: 'success', message: res.message });
        setCodeSent(false);
      } else {
        // Student & Staff: currentPassword + newPassword + confirmPassword ONLY (NO verification code / OTP)
        const res = await apiRequest('/api/v1/auth/change-password', {
          method: 'POST',
          body: {
            currentPassword: pwdForm.currentPassword,
            newPassword: pwdForm.newPassword,
            confirmPassword: pwdForm.confirmPassword,
          },
        });
        setPwdNotice({ type: 'success', message: res.message });
      }
      setPwdForm({ currentPassword: '', verificationCode: '', newPassword: '', confirmPassword: '' });
      loadSessions();
    } catch (err) {
      setPwdNotice({ type: 'error', message: err.message });
    } finally {
      setPwdBusy(false);
    }
  };

  const handleRevokeSession = async (id) => {
    await apiRequest(`/api/v1/auth/sessions/${id}`, { method: 'DELETE' });
    loadSessions();
  };

  return (
    <DashboardShell>
      <div className="space-y-8 max-w-4xl">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111827] dark:text-white">
            Profile & Account Settings
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Manage your campus identity, notification preferences, security credentials, and active sessions.
          </p>
        </div>

        {/* Profile Form */}
        <section className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4 mb-5">
            <User className="h-5 w-5 text-[#2563EB]" />
            <h2 className="font-display text-lg font-semibold">Profile & Preferences</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-5">
            {profileNotice && (
              <StatusNotice
                type={profileNotice.type}
                message={profileNotice.message}
                onDismiss={() => setProfileNotice(null)}
              />
            )}

            <div className="flex flex-wrap items-center gap-5">
              <div className="h-16 w-16 overflow-hidden rounded-full border border-slate-200 dark:border-slate-700">
                <ImageWithFallback
                  src={profileForm.avatarUrl}
                  alt={user?.name}
                  className="h-full w-full object-cover"
                  fallbackTitle={user?.name?.slice(0, 2)}
                />
              </div>
              <div className="space-y-1">
                <FileUploadControl
                  kind="image"
                  folder="campusconnect/avatars"
                  label="Upload Profile Photo"
                  value={profileForm.avatarUrl}
                  onChange={(url) => setProfileForm((f) => ({ ...f, avatarUrl: url }))}
                />
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {user?.email} · {user?.role}
                  {user?.profile?.studentId ? ` · ID ${user.profile.studentId}` : ''}
                  {user?.profile?.department ? ` · ${user.profile.department}` : ''}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Phone Number (Private)</label>
                <input
                  type="text"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+1 (555) 000-0000"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            {user?.role !== 'STUDENT' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Department</label>
                  <input
                    type="text"
                    value={profileForm.department}
                    onChange={(e) => setProfileForm((f) => ({ ...f, department: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Designation</label>
                  <input
                    type="text"
                    value={profileForm.staffDesignation}
                    onChange={(e) => setProfileForm((f) => ({ ...f, staffDesignation: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1.5">Bio</label>
              <textarea
                rows={3}
                value={profileForm.bio}
                onChange={(e) => setProfileForm((f) => ({ ...f, bio: e.target.value }))}
                placeholder="Share your academic interests, major, or office hours..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-2.5">
                <div className="text-sm font-medium">Notification Preferences</div>
                <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={profileForm.notifyAnnouncements}
                    onChange={(e) => setProfileForm((f) => ({ ...f, notifyAnnouncements: e.target.checked }))}
                  />
                  <span>Campus announcements</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={profileForm.notifyEvents}
                    onChange={(e) => setProfileForm((f) => ({ ...f, notifyEvents: e.target.checked }))}
                  />
                  <span>Event reminders</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={profileForm.notifyMessages}
                    onChange={(e) => setProfileForm((f) => ({ ...f, notifyMessages: e.target.checked }))}
                  />
                  <span>Direct messages</span>
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5">Theme Preference</label>
                <select
                  value={profileForm.themePreference}
                  onChange={(e) => setProfileForm((f) => ({ ...f, themePreference: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                >
                  <option value="light">Light Mode</option>
                  <option value="dark">Dark Mode</option>
                  <option value="system">System Default</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={profileBusy}
              className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {profileBusy ? 'Saving...' : 'Save Profile Settings'}
            </button>
          </form>
        </section>

        {/* Role-Specific Password Change */}
        <section className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-5">
            <div className="flex items-center gap-2.5">
              {isAdmin ? (
                <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
              ) : (
                <KeyRound className="h-5 w-5 text-[#2563EB]" />
              )}
              <div>
                <h2 className="font-display text-lg font-semibold">Change Password</h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {isAdmin
                    ? 'Administrator password updates require your current password and a single-use email verification code.'
                    : 'Update your password directly using your current password.'}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit} autoComplete="on" className="space-y-4 max-w-lg">
            {pwdNotice && (
              <StatusNotice type={pwdNotice.type} message={pwdNotice.message} onDismiss={() => setPwdNotice(null)} />
            )}

            <div>
              <label className="block text-sm font-medium mb-1.5">Current Password</label>
              <div className="flex gap-2">
                <input
                  type="password"
                  name="currentPassword"
                  autoComplete="current-password"
                  required
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm((f) => ({ ...f, currentPassword: e.target.value }))}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
                />
                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleSendAdminCode}
                    disabled={codeBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2563EB] px-3.5 py-2 text-xs font-semibold text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/30 whitespace-nowrap disabled:opacity-60"
                  >
                    <MailCheck className="h-4 w-4" />
                    <span>{codeBusy ? 'Sending...' : codeSent ? 'Resend Code' : 'Send Email Code'}</span>
                  </button>
                )}
              </div>
            </div>

            {isAdmin && (
              <div>
                <label className="block text-sm font-medium mb-1.5">
                  Email Verification Code (sent to {user.email})
                </label>
                <input
                  type="text"
                  name="verificationCode"
                  autoComplete="one-time-code"
                  required
                  value={pwdForm.verificationCode}
                  onChange={(e) => setPwdForm((f) => ({ ...f, verificationCode: e.target.value }))}
                  placeholder="Enter 6-digit verification code"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 font-mono text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1.5">New Password</label>
              <input
                type="password"
                name="newPassword"
                autoComplete="new-password"
                required
                minLength={8}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm((f) => ({ ...f, newPassword: e.target.value }))}
                placeholder="Min 8 chars, upper, lower & number"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">Confirm New Password</label>
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                required
                minLength={8}
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={pwdBusy}
              className="rounded-lg bg-[#111827] dark:bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {pwdBusy ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </section>

        {/* Session Management */}
        <section className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4 mb-5">
            <Laptop className="h-5 w-5 text-[#2563EB]" />
            <h2 className="font-display text-lg font-semibold">Active Sessions</h2>
          </div>

          {sessions.length === 0 ? (
            <p className="text-sm text-slate-500">No active refresh sessions recorded.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {s.userAgent || 'Browser Session'}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      IP {s.ipAddress || 'unknown'} · Started {formatDateTime(s.createdAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(s.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/50 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Revoke</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
