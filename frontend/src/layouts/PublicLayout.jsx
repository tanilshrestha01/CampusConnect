import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

export function PublicLayout({ children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleNavClick = (targetPath, sectionId) => {
    setMobileMenuOpen(false);
    if (sectionId && location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate(targetPath);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#111827] dark:bg-[#0B1120] dark:text-[#F8FAFC]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#111827] dark:text-white whitespace-nowrap shrink-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827] dark:bg-[#2563EB] text-white text-sm font-extrabold">
              CC
            </span>
            <span className="font-display">CampusConnect</span>
          </Link>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#64748B] dark:text-slate-300">
            <button
              type="button"
              onClick={() => handleNavClick('/', 'top')}
              className="hover:text-[#111827] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/about', 'about')}
              className="hover:text-[#111827] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/features', 'features')}
              className="hover:text-[#111827] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/', 'how-it-works')}
              className="hover:text-[#111827] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/contact', 'contact')}
              className="hover:text-[#111827] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: Single Primary Action (Login only — no Sign Up) */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden rounded-lg border border-slate-200 dark:border-slate-800 p-2 text-slate-700 dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-6 py-4 space-y-3">
            <button
              type="button"
              onClick={() => handleNavClick('/', 'top')}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/about', 'about')}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/features', 'features')}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/', 'how-it-works')}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/contact', 'contact')}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Contact
            </button>
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Login
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-6 py-12">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5 text-lg font-bold text-[#111827] dark:text-white">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827] dark:bg-[#2563EB] text-white text-sm font-extrabold">
                  CC
                </span>
                <span className="font-display">CampusConnect</span>
              </div>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                Your Campus, Connected. An institution-governed digital ecosystem uniting students,
                faculty, and college administrators with verified academic communication, resource
                sharing, and student life services.
              </p>
              <p className="mt-4 text-xs text-[#64748B] dark:text-slate-400">
                Support Desk: campus-support@campusconnect.edu · Mon–Fri, 8:30 AM – 5:30 PM
              </p>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#111827] dark:text-white">Platform</h4>
              <ul className="mt-3 space-y-2.5 text-sm text-[#64748B] dark:text-slate-400">
                <li>
                  <Link to="/about" className="hover:text-[#2563EB] transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/features" className="hover:text-[#2563EB] transition-colors">
                    Features
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[#2563EB] transition-colors">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#2563EB] transition-colors">
                    Portal Login
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#111827] dark:text-white">Governance</h4>
              <ul className="mt-3 space-y-2.5 text-sm text-[#64748B] dark:text-slate-400">
                <li>
                  <Link to="/privacy-policy" className="hover:text-[#2563EB] transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[#2563EB] transition-colors">
                    Terms and Conditions
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[#2563EB] transition-colors">
                    Help & Support
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-200 dark:border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B] dark:text-slate-400">
            <p>© {new Date().getFullYear()} CampusConnect. All rights reserved.</p>
            <p>Access is provisioned exclusively by your institution administrator.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
