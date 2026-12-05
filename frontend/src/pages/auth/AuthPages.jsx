import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldAlert, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { StatusNotice } from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/apiClient';

function AuthCardShell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#0B1120] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <Link to="/" className="inline-flex items-center gap-2.5 text-xl font-bold text-[#111827] dark:text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111827] dark:bg-[#2563EB] text-white text-sm font-extrabold">
              CC
            </span>
            <span className="font-display">CampusConnect</span>
          </Link>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#111827] dark:text-white">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-7 shadow-sm">
          {children}
        </div>
        <div className="mt-6 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#111827] dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to public website</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, setupStatus, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      if (user.role === 'ADMIN') navigate('/admin/dashboard', { replace: true });
      else if (user.role === 'STAFF') navigate('/staff/dashboard', { replace: true });
      else navigate('/student/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const loggedIn = await login({ email, password, rememberMe });
      if (loggedIn.role === 'ADMIN') navigate('/admin/dashboard', { replace: true });
      else if (loggedIn.role === 'STAFF') navigate('/staff/dashboard', { replace: true });
      else navigate('/student/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardShell
      title="Sign in to CampusConnect"
      subtitle="Use the institutional credentials activated from your invitation."
    >
      <div className="space-y-5">
        {!setupStatus.databaseConnected && (
          <StatusNotice
            type="info"
            message="Neon PostgreSQL database is not connected yet. Configure DATABASE_URL in environment secrets and run Prisma migrations to enable live login."
          />
        )}

        {setupStatus.setupRequired && (
          <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-4 text-sm text-blue-900 dark:text-blue-200">
            <p className="font-semibold">Initial Installation Detected</p>
            <p className="mt-1 text-xs leading-relaxed">
              No administrator account exists yet. Complete the one-time initial administrator setup before
              creating student or staff accounts.
            </p>
            <Link
              to="/setup-admin"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Run One-Time Administrator Setup</span>
            </Link>
          </div>
        )}

        {error && <StatusNotice type="error" message={error} onDismiss={() => setError('')} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 pl-3.5 pr-10 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span>Remember me</span>
            </label>
            <Link to="/forgot-password" className="font-medium text-[#2563EB] hover:underline">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {busy ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <p className="border-t border-slate-200 dark:border-slate-800 pt-4 text-center text-xs text-[#64748B] dark:text-slate-400">
          New accounts are issued exclusively by your college administrator via email invitation.
        </p>
      </div>
    </AuthCardShell>
  );
}

export function SetupAdminPage() {
  const { setupStatus, fetchSetupStatus } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  if (!setupStatus.databaseConnected) {
    return (
      <AuthCardShell title="Initial Administrator Setup" subtitle="Connect Neon PostgreSQL first.">
        <StatusNotice
          type="info"
          message="DATABASE_URL is not configured in the server environment yet. Connect your Neon PostgreSQL database and apply Prisma migrations, then reload this page."
        />
      </AuthCardShell>
    );
  }

  if (!setupStatus.setupRequired) {
    return (
      <AuthCardShell
        title="Setup Permanently Locked"
        subtitle="An initial administrator account already exists."
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <Lock className="h-5 w-5" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Initial administrator creation can only run once per installation and has been permanently
            disabled for security.
          </p>
          <Link
            to="/login"
            className="inline-block rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Go to Login
          </Link>
        </div>
      </AuthCardShell>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (form.password !== form.confirmPassword) {
      setNotice({ type: 'error', message: 'Password and confirmation password do not match.' });
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/api/v1/auth/setup-admin', {
        method: 'POST',
        body: form,
        skipAuthRetry: true,
      });
      await fetchSetupStatus();
      setNotice({ type: 'success', message: res.message });
      setTimeout(() => navigate('/login', { replace: true }), 1400);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardShell
      title="Initial Administrator Setup"
      subtitle="Create the single founding administrator account. This setup locks permanently after completion."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {notice && <StatusNotice type={notice.type} message={notice.message} />}
        <div>
          <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
            Administrator Name
          </label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Dr. Elena Vance"
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
            Administrator Email
          </label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="admin@college.edu"
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
            Password
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            placeholder="Min 8 chars, upper, lower & number"
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
            Confirm Password
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={form.confirmPassword}
            onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
            placeholder="Repeat password"
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-[#111827] dark:bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
        >
          {busy ? 'Creating Administrator...' : 'Create Initial Administrator'}
        </button>
      </form>
    </AuthCardShell>
  );
}

export function ActivateAccountPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [inviteInfo, setInviteInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!token) {
      setError('Missing invitation token in link.');
      setLoading(false);
      return;
    }
    apiRequest(`/api/v1/auth/invitations/${encodeURIComponent(token)}`, { skipAuthRetry: true })
      .then((data) => setInviteInfo(data))
      .catch((err) => setError(err.message || 'Invitation is invalid or expired.'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Password and confirmation password do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/api/v1/auth/activate-account', {
        method: 'POST',
        body: { token, password, confirmPassword },
        skipAuthRetry: true,
      });
      setSuccess(res.message);
      setTimeout(() => navigate('/login', { replace: true }), 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardShell
      title="Activate Your Account"
      subtitle="Choose a strong password to complete your CampusConnect onboarding."
    >
      {loading ? (
        <p className="text-center text-sm text-slate-500">Validating your invitation...</p>
      ) : error && !inviteInfo ? (
        <div className="space-y-4 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-red-600" />
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          <p className="text-xs text-slate-500">Ask your campus administrator to resend your invitation.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {inviteInfo && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3.5 text-sm">
              <div className="flex items-center gap-2 font-semibold text-[#111827] dark:text-white">
                <UserCheck className="h-4 w-4 text-[#2563EB]" />
                <span>{inviteInfo.name}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {inviteInfo.email} · {inviteInfo.role}
              </p>
            </div>
          )}

          {error && <StatusNotice type="error" message={error} />}
          {success && <StatusNotice type="success" message={success} />}

          <div>
            <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
              Set Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, upper, lower & number"
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
              Confirm Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy || Boolean(success)}
            className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? 'Activating Account...' : 'Activate Account'}
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: { email },
        skipAuthRetry: true,
      });
      setNotice({ type: 'success', message: res.message });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardShell
      title="Reset your password"
      subtitle="Enter your account email and we will send password reset instructions."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {notice && <StatusNotice type={notice.type} message={notice.message} />}
        <div>
          <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
            Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@college.edu"
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {busy ? 'Sending...' : 'Send Reset Instructions'}
        </button>
        <div className="text-center text-sm">
          <Link to="/login" className="font-medium text-[#2563EB] hover:underline">
            Back to Login
          </Link>
        </div>
      </form>
    </AuthCardShell>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (newPassword !== confirmPassword) {
      setNotice({ type: 'error', message: 'Passwords do not match.' });
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/api/v1/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword, confirmPassword },
        skipAuthRetry: true,
      });
      setNotice({ type: 'success', message: res.message });
      setTimeout(() => navigate('/login', { replace: true }), 1500);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardShell title="Choose a new password" subtitle="Enter a strong new password below.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {notice && <StatusNotice type={notice.type} message={notice.message} />}
        <div>
          <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
            New Password
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
            Confirm New Password
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {busy ? 'Updating...' : 'Reset Password'}
        </button>
      </form>
    </AuthCardShell>
  );
}
