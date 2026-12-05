import { Send } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ImageWithFallback, StatusNotice } from '../../components/CommonUI';
import { PublicLayout } from '../../layouts/PublicLayout';
import { apiRequest } from '../../services/apiClient';
import { STUDENT_MODULE_CARDS } from './HomePage';

export function AboutPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-6 py-16 space-y-10">
        <div>
          <p className="text-sm font-semibold text-[#2563EB]">About CampusConnect</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#111827] dark:text-white">
            One unified digital campus for communication, study, and community.
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-[#64748B] dark:text-slate-300">
            CampusConnect was built so institutions never have to scatter essential notices, academic notes,
            student clubs, events, and support workflows across unverified third-party tools.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800">
          <ImageWithFallback
            src="/src/assets/images/about_university_library_1796204999364.jpg"
            alt="CampusConnect library environment"
            className="aspect-[16/9] w-full object-cover"
            fallbackTitle="Campus Library"
          />
        </div>

        <div className="grid gap-8 md:grid-cols-3 border-t border-[#E2E8F0] dark:border-slate-800 pt-8">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111827] dark:text-white">Why It Was Created</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
              Students often miss urgent academic announcements or internship deadlines when updates live
              in fragmented chats. CampusConnect provides an authoritative, searchable home for every notice.
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#111827] dark:text-white">How It Connects Roles</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
              Role-scoped portals let students collaborate, faculty moderate resources and host events, and
              administrators govern access through invitation-only onboarding.
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#111827] dark:text-white">Privacy & Security</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
              Private student records are protected from public exposure, Lost & Found hides personal contact
              info, and anonymous feedback preserves student confidentiality.
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function FeaturesPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#2563EB]">Platform Modules</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#111827] dark:text-white">
            All 11 Student Modules & Role Controls
          </h1>
          <p className="mt-3 text-base text-[#64748B] dark:text-slate-400">
            Every logged-in student receives seamless access to all 11 modules below, backed by real-time
            notifications, internal messaging, and global search.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {STUDENT_MODULE_CARDS.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.number}
                className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[#64748B] dark:text-slate-400">
                    {mod.number}. {mod.name}
                  </span>
                  <Icon className="h-4 w-4 text-[#2563EB]" />
                </div>
                <h2 className="mt-3 font-display text-lg font-bold text-[#111827] dark:text-white">
                  {mod.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                  {mod.summary}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
          <div>
            <h3 className="font-display text-xl font-bold text-[#111827] dark:text-white">
              Already received your institutional invitation?
            </h3>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              Sign in with your verified credentials to access your dashboard.
            </p>
          </div>
          <Link
            to="/login"
            className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            Login to Portal
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest('/api/v1/public/contact', {
        method: 'POST',
        body: form,
        skipAuthRetry: true,
      });
      setNotice({ type: 'success', message: res.message });
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-sm font-semibold text-[#2563EB]">Contact Support</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#111827] dark:text-white">
          Get in touch with CampusConnect
        </h1>
        <p className="mt-3 text-base text-[#64748B] dark:text-slate-400">
          Need help with an invitation link, departmental permissions, or technical access? Send a note below.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-8 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-5"
        >
          {notice && (
            <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">Subject</label>
            <input
              type="text"
              required
              value={form.subject}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">Message</label>
            <textarea
              rows={5}
              required
              minLength={10}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{busy ? 'Sending...' : 'Send Message'}</span>
          </button>
        </form>
      </div>
    </PublicLayout>
  );
}

export function LegalPage({ kind }) {
  const isPrivacy = kind === 'privacy';
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-6 py-16 space-y-6">
        <p className="text-sm font-semibold text-[#2563EB]">CampusConnect Governance</p>
        <h1 className="font-display text-3xl font-bold text-[#111827] dark:text-white">
          {isPrivacy ? 'Privacy Policy' : 'Terms and Conditions'}
        </h1>
        <div className="space-y-4 text-sm leading-relaxed text-[#64748B] dark:text-slate-300">
          {isPrivacy ? (
            <>
              <p>
                CampusConnect stores institutional identity attributes, academic profiles, uploaded resources,
                and community activity strictly to operate authorized campus services.
              </p>
              <p>
                Personal email addresses, phone numbers, and student IDs are never exposed on public routes.
                Anonymous feedback submissions conceal submitter identity from administrative review tables.
              </p>
              <p>
                Passwords are salted and hashed with bcrypt, session tokens are rotated securely, and all
                sensitive administrative actions are recorded in the institutional audit log.
              </p>
            </>
          ) : (
            <>
              <p>
                Access to CampusConnect is granted solely through accounts provisioned by authorized college
                administrators. Sharing credentials or attempting unauthorized access to other role portals is prohibited.
              </p>
              <p>
                Members using Marketplace, Community, Resources, Study Groups, and Lost & Found agree to uphold
                academic integrity and respectful campus conduct. Reported items are subject to moderation review.
              </p>
            </>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
