/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import { ThemeProvider } from './contexts/ThemeContext.jsx';

import {
  ActivateAccountPage,
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SetupAdminPage,
} from './pages/auth/AuthPages.jsx';
import { HomePage } from './pages/public/HomePage.jsx';
import {
  AboutPage,
  ContactPage,
  FeaturesPage,
  LegalPage,
} from './pages/public/PublicSubPages.jsx';
import { AccountSettingsPage } from './pages/shared/AccountSettingsPage.jsx';
import { MessagesPage } from './pages/shared/MessagesPage.jsx';

import { AnnouncementsPage } from './pages/student/AnnouncementsPage.jsx';
import { ClubsPage } from './pages/student/ClubsPage.jsx';
import { CommunityPage } from './pages/student/CommunityPage.jsx';
import { EventsPage } from './pages/student/EventsPage.jsx';
import { FeedbackPage } from './pages/student/FeedbackPage.jsx';
import { LostFoundPage } from './pages/student/LostFoundPage.jsx';
import { MarketplacePage } from './pages/student/MarketplacePage.jsx';
import { OpportunitiesPage } from './pages/student/OpportunitiesPage.jsx';
import { ResourcesPage } from './pages/student/ResourcesPage.jsx';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage.jsx';
import { StudyGroupsPage } from './pages/student/StudyGroupsPage.jsx';

import { StaffDashboardPage } from './pages/staff/StaffDashboardPage.jsx';
import {
  AdminAuditLogsPage,
  AdminDashboardPage,
  AdminInvitationsPage,
  AdminReportsPage,
  AdminSettingsPage,
  AdminUsersPage,
} from './pages/admin/AdminPages.jsx';

function getRoleHome(role?: string) {
  if (role === 'ADMIN') return '/admin/dashboard';
  if (role === 'STAFF') return '/staff/dashboard';
  return '/student/dashboard';
}

function ProtectedRoute({
  children,
  allowedRoles,
  requiredPermission,
}: {
  children: React.ReactNode;
  allowedRoles?: string[];
  requiredPermission?: string;
}) {
  const { user, loading, hasPermission } = useAuth() as {
    user: { role: string } | null;
    loading: boolean;
    hasPermission: (code: string) => boolean;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] text-sm text-[#64748B]">
        Verifying campus session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Website Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<LegalPage kind="privacy" />} />
            <Route path="/terms" element={<LegalPage kind="terms" />} />

            {/* Authentication & Onboarding Routes (No Public Registration) */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/setup-admin" element={<SetupAdminPage />} />
            <Route path="/activate-account" element={<ActivateAccountPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Shared Authenticated Utility Routes */}
            <Route
              path="/messages"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'STAFF', 'ADMIN']}>
                  <MessagesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'STAFF', 'ADMIN']}>
                  <AccountSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Student Portal Routes — All 11 Core Modules */}
            <Route
              path="/student/dashboard"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <StudentDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/announcements"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <AnnouncementsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/events"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <EventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/lost-found"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <LostFoundPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/marketplace"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <MarketplacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/opportunities"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <OpportunitiesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/resources"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <ResourcesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/study-groups"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <StudyGroupsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/clubs"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <ClubsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/community"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <CommunityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/feedback"
              element={
                <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                  <FeedbackPage />
                </ProtectedRoute>
              }
            />

            {/* Teacher / Staff Portal Routes */}
            <Route
              path="/staff/dashboard"
              element={
                <ProtectedRoute allowedRoles={['STAFF', 'ADMIN']}>
                  <StaffDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/announcements"
              element={
                <ProtectedRoute allowedRoles={['STAFF', 'ADMIN']} requiredPermission="manage_announcements">
                  <AnnouncementsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/events"
              element={
                <ProtectedRoute allowedRoles={['STAFF', 'ADMIN']} requiredPermission="manage_events">
                  <EventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/resources"
              element={
                <ProtectedRoute allowedRoles={['STAFF', 'ADMIN']}>
                  <ResourcesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/feedback"
              element={
                <ProtectedRoute allowedRoles={['STAFF', 'ADMIN']} requiredPermission="review_feedback">
                  <FeedbackPage reviewMode />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/profile"
              element={
                <ProtectedRoute allowedRoles={['STAFF', 'ADMIN']}>
                  <AccountSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Administrator Control Center Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/invitations"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminInvitationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/announcements"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AnnouncementsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/events"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <EventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/lost-found"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <LostFoundPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/resources"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ResourcesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/marketplace"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <MarketplacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/opportunities"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <OpportunitiesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/study-groups"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <StudyGroupsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/clubs"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <ClubsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/community"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <CommunityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/feedback"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <FeedbackPage reviewMode />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminAuditLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
