import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  Compass,
  FileCheck,
  Flag,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Sun,
  UserCheck,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { apiRequest } from '../services/apiClient';

// Exact 11 Student navigation tabs in the exact required order
const STUDENT_TABS = [
  { label: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
  { label: 'Announcements', path: '/student/announcements', icon: Megaphone },
  { label: 'Events', path: '/student/events', icon: Calendar },
  { label: 'Lost & Found', path: '/student/lost-found', icon: Search },
  { label: 'Marketplace', path: '/student/marketplace', icon: ShoppingBag },
  { label: 'Opportunities', path: '/student/opportunities', icon: Award },
  { label: 'Resources', path: '/student/resources', icon: BookOpen },
  { label: 'Study Groups', path: '/student/study-groups', icon: UsersRound },
  { label: 'Clubs', path: '/student/clubs', icon: Compass },
  { label: 'Community', path: '/student/community', icon: Users },
  { label: 'Feedback', path: '/student/feedback', icon: MessageSquare },
];

const STAFF_TABS = [
  { label: 'Dashboard', path: '/staff/dashboard', icon: LayoutDashboard },
  { label: 'Announcements', path: '/staff/announcements', icon: Megaphone, perm: 'manage_announcements' },
  { label: 'Events', path: '/staff/events', icon: Calendar, perm: 'manage_events' },
  { label: 'Resources', path: '/staff/resources', icon: BookOpen },
  { label: 'Feedback', path: '/staff/feedback', icon: MessageSquare, perm: 'review_feedback' },
  { label: 'Profile', path: '/staff/profile', icon: Settings },
];

const ADMIN_TABS = [
  { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Users', path: '/admin/users', icon: Users },
  { label: 'Invitations', path: '/admin/invitations', icon: Mail },
  { label: 'Announcements', path: '/admin/announcements', icon: Megaphone },
  { label: 'Events', path: '/admin/events', icon: Calendar },
  { label: 'Lost & Found', path: '/admin/lost-found', icon: Search },
  { label: 'Resources', path: '/admin/resources', icon: BookOpen },
  { label: 'Marketplace', path: '/admin/marketplace', icon: ShoppingBag },
  { label: 'Opportunities', path: '/admin/opportunities', icon: Award },
  { label: 'Study Groups', path: '/admin/study-groups', icon: UsersRound },
  { label: 'Clubs', path: '/admin/clubs', icon: Compass },
  { label: 'Community', path: '/admin/community', icon: UserCheck },
  { label: 'Feedback', path: '/admin/feedback', icon: MessageSquare },
  { label: 'Reports', path: '/admin/reports', icon: Flag },
  { label: 'Audit Logs', path: '/admin/audit-logs', icon: FileCheck },
  { label: 'Settings', path: '/admin/settings', icon: Settings },
];

export function DashboardShell({ children }) {
  const { user, logout, hasPermission } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Global search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);

  // Notifications
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await apiRequest('/api/v1/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore silent poll errors
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, location.pathname]);

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const data = await apiRequest(`/api/v1/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(data);
        setSearchOpen(true);
      } catch {
        // Ignore search error
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleMarkRead = async (id) => {
    await apiRequest(`/api/v1/notifications/${id}/read`, { method: 'PATCH', body: {} });
    loadNotifications();
  };

  const handleMarkAllRead = async () => {
    await apiRequest('/api/v1/notifications/read-all', { method: 'POST', body: {} });
    loadNotifications();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const isAdmin = user?.role === 'ADMIN';
  const isStaff = user?.role === 'STAFF';

  const navTabs = isAdmin
    ? ADMIN_TABS
    : isStaff
    ? STAFF_TABS.filter((t) => !t.perm || hasPermission(t.perm))
    : STUDENT_TABS;

  const baseRolePath = isAdmin ? '/admin' : isStaff ? '/staff' : '/student';
  const roleTitle = isAdmin
    ? 'Administrator Control'
    : isStaff
    ? 'Faculty & Staff Portal'
    : 'Student Portal';

  const sidebarThemeClass = isAdmin
    ? 'bg-[#111827] text-slate-200 border-slate-800'
    : 'bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100 border-[#E2E8F0] dark:border-slate-800';

  const renderSearchLinks = () => {
    if (!searchResults) return null;
    const groups = [
      { title: 'Announcements', items: searchResults.announcements, path: `${baseRolePath}/announcements`, key: 'title' },
      { title: 'Events', items: searchResults.events, path: `${baseRolePath}/events`, key: 'title' },
      { title: 'Resources', items: searchResults.resources, path: `${baseRolePath}/resources`, key: 'title' },
      { title: 'Opportunities', items: searchResults.opportunities, path: `${baseRolePath}/opportunities`, key: 'title' },
      { title: 'Marketplace', items: searchResults.marketplace, path: `${baseRolePath}/marketplace`, key: 'title' },
      { title: 'Study Groups', items: searchResults.studyGroups, path: `${baseRolePath}/study-groups`, key: 'name' },
      { title: 'Clubs', items: searchResults.clubs, path: `${baseRolePath}/clubs`, key: 'name' },
      { title: 'Community', items: searchResults.communityPosts, path: `${baseRolePath}/community`, key: 'content' },
    ].filter((g) => g.items && g.items.length > 0);

    if (groups.length === 0) {
      return <p className="p-4 text-xs text-slate-500">No campus matches for "{searchQuery}".</p>;
    }

    return (
      <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        {groups.map((g) => (
          <div key={g.title} className="p-3">
            <div className="text-[11px] font-semibold text-slate-400 mb-1.5">{g.title}</div>
            {g.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery('');
                  navigate(isStaff && !['Announcements', 'Events', 'Resources'].includes(g.title) ? '/staff/dashboard' : g.path);
                }}
                className="block w-full truncate rounded-md px-2 py-1.5 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {item[g.key]}
              </button>
            ))}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="flex h-screen h-[100dvh] min-w-0 overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#111827] dark:text-[#F8FAFC]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 min-h-0 overflow-y-auto overscroll-contain scrollbar-hidden border-r transition-transform duration-200 lg:static lg:translate-x-0 flex flex-col ${sidebarThemeClass} ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-inherit">
          <Link to={`${baseRolePath}/dashboard`} className="flex items-center gap-2.5 whitespace-nowrap">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white text-xs font-extrabold">
              CC
            </span>
            <div>
              <div className="font-display text-sm font-bold leading-tight">CampusConnect</div>
              <div className={`text-[11px] ${isAdmin ? 'text-slate-400' : 'text-[#64748B] dark:text-slate-400'}`}>
                {roleTitle}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden rounded-lg p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.path}
                to={tab.path}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? isAdmin
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400'
                      : isAdmin
                      ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      : 'text-[#64748B] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-inherit p-3 space-y-1">
          <NavLink
            to="/messages"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? isAdmin
                    ? 'bg-slate-800 text-white'
                    : 'bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400'
                  : isAdmin
                  ? 'text-slate-300 hover:bg-slate-800'
                  : 'text-[#64748B] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`
            }
          >
            <Mail className="h-4 w-4 shrink-0" />
            <span>Messages</span>
          </NavLink>
          <NavLink
            to="/settings"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? isAdmin
                    ? 'bg-slate-800 text-white'
                    : 'bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400'
                  : isAdmin
                  ? 'text-slate-300 hover:bg-slate-800'
                  : 'text-[#64748B] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`
            }
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Account Settings</span>
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isAdmin
                ? 'text-red-400 hover:bg-slate-800'
                : 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 sm:px-6 py-3 backdrop-blur-sm">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchResults && setSearchOpen(true)}
                placeholder="Search notices, events, resources, groups..."
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-[#111827] dark:text-white focus:border-[#2563EB] focus:outline-none"
              />
              {searchOpen && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-50">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-3 py-2">
                    <span className="text-xs font-semibold text-slate-500">Global Campus Search</span>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="text-xs text-slate-400 hover:text-slate-700"
                    >
                      Close
                    </button>
                  </div>
                  {renderSearchLinks()}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light or dark theme"
              className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/messages"
              aria-label="Messages"
              className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Mail className="h-4 w-4" />
            </Link>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative rounded-lg border border-[#E2E8F0] dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2563EB] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-50">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
                    <span className="text-sm font-semibold">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-[#2563EB] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">You are all caught up.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            handleMarkRead(n.id);
                            setNotifOpen(false);
                            if (n.linkUrl) navigate(n.linkUrl);
                          }}
                          className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 ${
                            !n.isRead ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            {!n.isRead && (
                              <span className="text-[10px] font-semibold text-[#2563EB]">New</span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/settings"
              className="hidden sm:flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {isAdmin && <Shield className="h-3.5 w-3.5 text-[#2563EB]" />}
              <span className="max-w-[140px] truncate text-xs font-semibold text-[#111827] dark:text-white">
                {user?.name}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
