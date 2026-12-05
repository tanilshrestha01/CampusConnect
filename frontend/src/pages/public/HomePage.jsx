import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Compass,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Users,
  UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ImageWithFallback, StatusNotice } from '../../components/CommonUI';
import { PublicLayout } from '../../layouts/PublicLayout';
import { apiRequest } from '../../services/apiClient';

export const STUDENT_MODULE_CARDS = [
  {
    number: '01',
    name: 'Dashboard',
    summary: 'Personal overview uniting class notices, upcoming registrations, opportunities, and study group momentum in one view.',
    icon: LayoutDashboard,
    span: 'lg:col-span-2',
  },
  {
    number: '02',
    name: 'Announcements',
    summary: 'Verified college notice board organized by Academic, Examination, Events, and Administration categories with pinned alerts.',
    icon: Megaphone,
    span: 'lg:col-span-1',
  },
  {
    number: '03',
    name: 'Events',
    summary: 'Calendar and list discovery for campus symposia, workshops, and cultural programs with seat-capacity tracking.',
    icon: Calendar,
    span: 'lg:col-span-1',
  },
  {
    number: '04',
    name: 'Lost & Found',
    summary: 'Privacy-safe lost and found registry allowing item verification claims without exposing personal phone or email details.',
    icon: Search,
    span: 'lg:col-span-1',
  },
  {
    number: '05',
    name: 'Marketplace',
    summary: 'Campus-only textbook, electronics, and academic gear exchange with direct internal messaging between verified students.',
    icon: ShoppingBag,
    span: 'lg:col-span-1',
  },
  {
    number: '06',
    name: 'Opportunities',
    summary: 'Curated scholarships, internships, hackathons, and competitions with clear eligibility notes and deadline reminders.',
    icon: Award,
    span: 'lg:col-span-1',
  },
  {
    number: '07',
    name: 'Resources',
    summary: 'Faculty-approved PDF lecture notes, lab manuals, and study guides indexed by subject, academic level, and topic.',
    icon: BookOpen,
    span: 'lg:col-span-2',
  },
  {
    number: '08',
    name: 'Study Groups',
    summary: 'Public and invite-only peer study rooms with dedicated discussions, shared files, and leader-managed memberships.',
    icon: UsersRound,
    span: 'lg:col-span-1',
  },
  {
    number: '09',
    name: 'Clubs',
    summary: 'Official college club directory showcasing student societies, organizer updates, member approvals, and club calendars.',
    icon: Compass,
    span: 'lg:col-span-1',
  },
  {
    number: '10',
    name: 'Community',
    summary: 'Moderated campus discussion feed for student updates, photography, nested comment threads, and bookmarked ideas.',
    icon: Users,
    span: 'lg:col-span-1',
  },
  {
    number: '11',
    name: 'Feedback',
    summary: 'Confidential and transparent issue reporting for academic, facility, and administrative improvements with official status updates.',
    icon: MessageSquare,
    span: 'lg:col-span-3',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Administrator provisions account',
    detail: 'Your college administrator creates your verified student or teacher/staff profile with department, section, and role.',
  },
  {
    step: '02',
    title: 'User receives secure invitation',
    detail: 'CampusConnect emails a single-use, time-limited invitation link directly to your institutional email address.',
  },
  {
    step: '03',
    title: 'Account activation & password setup',
    detail: 'Open your private invitation link to set a strong password and activate your account.',
  },
  {
    step: '04',
    title: 'Authenticated portal login',
    detail: 'Sign in with your verified credentials via protected session authentication.',
  },
  {
    step: '05',
    title: 'Role-specific workspace opens',
    detail: 'Access your Student, Teacher/Staff, or Administrator workspace tailored to your exact responsibilities.',
  },
];

export function HomePage() {
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [contactBusy, setContactBusy] = useState(false);
  const [contactNotice, setContactNotice] = useState(null);

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setContactBusy(true);
    setContactNotice(null);
    try {
      const res = await apiRequest('/api/v1/public/contact', {
        method: 'POST',
        body: contactForm,
        skipAuthRetry: true,
      });
      setContactNotice({ type: 'success', message: res.message });
      setContactForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setContactNotice({ type: 'error', message: err.message });
    } finally {
      setContactBusy(false);
    }
  };

  return (
    <PublicLayout>
      {/* HERO SECTION */}
      <section id="top" className="border-b border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-12 lg:items-stretch lg:py-24">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-semibold text-[#2563EB]">Smart Digital Campus Ecosystem</p>
            <h1
              className="mt-3 font-display font-extrabold tracking-tight text-[#111827] dark:text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
            >
              Your Campus, Connected.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#64748B] dark:text-slate-300 sm:text-lg">
              A smarter digital campus where students, teachers, and administrators connect,
              collaborate, share knowledge, and stay updated.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <span>Login</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-semibold text-[#111827] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Explore Features
              </a>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 dark:border-slate-800 pt-6">
              <div>
                <div className="font-mono text-2xl font-bold text-[#111827] dark:text-white tabular-nums">11</div>
                <div className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">Integrated student modules</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-[#111827] dark:text-white tabular-nums">3</div>
                <div className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">Role-isolated workspaces</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-[#111827] dark:text-white tabular-nums">100%</div>
                <div className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">Admin-verified onboarding</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              <ImageWithFallback
                src="/src/assets/images/hero_campus_commons_1796204999322.jpg"
                alt="Students collaborating inside a sunlit university commons"
                className="h-full w-full object-cover"
                fallbackTitle="CampusConnect Commons"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT SECTION */}
      <section id="about" className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
              <ImageWithFallback
                src="/src/assets/images/about_university_library_1796204999364.jpg"
                alt="Modern academic library and study space"
                className="aspect-[4/3] w-full object-cover"
                fallbackTitle="Academic Library Collaboration"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <p className="text-sm font-semibold text-[#2563EB]">About CampusConnect</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#111827] dark:text-white" style={{ textWrap: 'balance' }}>
              Built to replace scattered campus spreadsheets, chat groups, and paper notice boards.
            </h2>
            <p className="text-base leading-relaxed text-[#64748B] dark:text-slate-300">
              Colleges often rely on disconnected portals, informal messaging threads, and physical bulletin
              boards for critical notices, academic notes, club coordination, and student support. CampusConnect
              consolidates every academic and community workflow into one institution-managed platform.
            </p>
            <div className="grid gap-6 pt-2 sm:grid-cols-2">
              <div className="border-t border-[#E2E8F0] dark:border-slate-800 pt-4">
                <h3 className="text-base font-semibold text-[#111827] dark:text-white">Verified Academic Trust</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                  Every member is invited and verified by college administration—keeping discussions, resources,
                  and marketplace exchanges strictly within your institution.
                </p>
              </div>
              <div className="border-t border-[#E2E8F0] dark:border-slate-800 pt-4">
                <h3 className="text-base font-semibold text-[#111827] dark:text-white">Connected Across Every Role</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                  Students collaborate effortlessly, faculty curate trusted study resources and events, and
                  administrators maintain full oversight with clear audit trails.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES SECTION (All 11 Student Modules) */}
      <section id="features" className="border-y border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-950 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#2563EB]">11 Integrated Student Modules</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111827] dark:text-white" style={{ textWrap: 'balance' }}>
              Everything students need for academic momentum and campus life.
            </h2>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {STUDENT_MODULE_CARDS.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.number}
                  className={`${mod.span} rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-6 transition-colors hover:border-[#2563EB]/50`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#64748B] dark:text-slate-400">
                      {mod.number}. {mod.name}
                    </span>
                    <Icon className="h-4 w-4 text-[#2563EB]" />
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-[#111827] dark:text-white">
                    {mod.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                    {mod.summary}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#2563EB]">Invitation-First Onboarding</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111827] dark:text-white" style={{ textWrap: 'balance' }}>
            How accounts are provisioned and activated
          </h2>
          <p className="mt-3 text-base text-[#64748B] dark:text-slate-400">
            CampusConnect does not allow unverified public sign-ups. Every student and staff account follows
            a five-step institutional activation flow.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-5">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="font-mono text-sm font-bold text-[#2563EB]">{item.step}</div>
              <h3 className="mt-3 font-display text-base font-bold text-[#111827] dark:text-white">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* BENEFITS BY ROLE */}
      <section className="border-y border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-950 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#2563EB]">Designed for Every Campus Role</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111827] dark:text-white">
              Clear value for students, faculty, and administration
            </h2>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-7">
              <h3 className="font-display text-xl font-bold text-[#111827] dark:text-white">For Students</h3>
              <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
                Stay ahead of deadlines, discover campus life, and collaborate with peers safely.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-[#111827] dark:text-slate-200">
                <li>· Instant access to pinned academic and exam notices</li>
                <li>· One-click event registration and study group collaboration</li>
                <li>· Verified study resources, marketplace, and career opportunities</li>
                <li>· Confidential feedback submissions with tracked resolutions</li>
              </ul>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-7">
              <h3 className="font-display text-xl font-bold text-[#111827] dark:text-white">For Teachers & Staff</h3>
              <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
                Manage academic communication and departmental initiatives with clear permissions.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-[#111827] dark:text-slate-200">
                <li>· Publish targeted announcements and department updates</li>
                <li>· Host workshops and track student event attendance</li>
                <li>· Review and approve shared academic PDFs and study notes</li>
                <li>· Respond to student feedback assigned to your scope</li>
              </ul>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#111827] p-7 text-white">
              <div className="flex items-center gap-2 text-blue-400 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4" />
                <span>For Administrators</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-bold">Total Institutional Control</h3>
              <p className="mt-2 text-sm text-slate-300">
                Maintain complete governance over accounts, moderation, and audit compliance.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-200">
                <li>· Provision student and staff accounts via secure single-use invites</li>
                <li>· Assign granular staff permissions and suspend accounts instantly</li>
                <li>· Review moderation reports across all community modules</li>
                <li>· Inspect complete audit logs and enforce email-verified admin security</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT SECTION */}
      <section id="contact" className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-[#2563EB]">Contact Administration</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111827] dark:text-white">
              Have questions about campus onboarding?
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#64748B] dark:text-slate-400">
              Reach out to the campus digital operations desk if you need assistance activating your
              invitation or onboarding a department.
            </p>
            <div className="mt-8 space-y-4 border-t border-[#E2E8F0] dark:border-slate-800 pt-6 text-sm text-[#64748B] dark:text-slate-400">
              <p><strong className="text-[#111827] dark:text-white">Email:</strong> campus-support@campusconnect.edu</p>
              <p><strong className="text-[#111827] dark:text-white">Office:</strong> Student Innovation Center, Room 204</p>
              <p><strong className="text-[#111827] dark:text-white">Hours:</strong> Monday – Friday, 8:30 AM – 5:30 PM</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleContactSubmit}
              className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-5"
            >
              {contactNotice && (
                <StatusNotice
                  type={contactNotice.type}
                  message={contactNotice.message}
                  onDismiss={() => setContactNotice(null)}
                />
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="alex.rivera@college.edu"
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.subject}
                  onChange={(e) => setContactForm((f) => ({ ...f, subject: e.target.value }))}
                  placeholder="Account activation inquiry"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#111827] dark:text-slate-200 mb-1.5">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={contactForm.message}
                  onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                  placeholder="How can our campus team assist you?"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={contactBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                <Send className="h-4 w-4" />
                <span>{contactBusy ? 'Sending...' : 'Send Message'}</span>
              </button>
            </form>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
