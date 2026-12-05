import * as adminCtrl from '../controllers/adminController.js';
import * as announcementCtrl from '../controllers/announcementController.js';
import * as authCtrl from '../controllers/authController.js';
import * as clubCtrl from '../controllers/clubController.js';
import * as communityCtrl from '../controllers/communityController.js';
import * as dashboardCtrl from '../controllers/dashboardController.js';
import * as eventCtrl from '../controllers/eventController.js';
import * as feedbackCtrl from '../controllers/feedbackController.js';
import * as lostFoundCtrl from '../controllers/lostFoundController.js';
import * as marketplaceCtrl from '../controllers/marketplaceController.js';
import * as opportunityCtrl from '../controllers/opportunityController.js';
import * as publicCtrl from '../controllers/publicController.js';
import * as resourceCtrl from '../controllers/resourceController.js';
import * as studyGroupCtrl from '../controllers/studyGroupController.js';
import * as supportCtrl from '../controllers/supportingController.js';
import {
  authenticate,
  rateLimit,
  requirePermission,
  requireRole,
} from '../middleware/auth.js';
import { createRouter } from '../utils/router.js';

export function buildApiRouter() {
  const router = createRouter();

  const authLimiter = rateLimit({ windowMs: 60_000, max: 25, keyPrefix: 'auth' });
  const contactLimiter = rateLimit({ windowMs: 60_000, max: 10, keyPrefix: 'contact' });

  // =========================================================================
  // PUBLIC & AUTH ROUTES (No public registration endpoints exist)
  // =========================================================================
  router.get('/api/v1/health', publicCtrl.getHealth);
  router.post('/api/v1/public/contact', contactLimiter, publicCtrl.submitContactMessage);

  router.get('/api/v1/auth/setup-status', authCtrl.getSetupStatus);
  router.post('/api/v1/auth/setup-admin', authLimiter, authCtrl.setupInitialAdmin);
  router.post('/api/v1/auth/login', authLimiter, authCtrl.login);
  router.post('/api/v1/auth/refresh', authCtrl.refresh);
  router.post('/api/v1/auth/logout', authCtrl.logout);
  router.get('/api/v1/auth/invitations/:token', authCtrl.validateInvitation);
  router.post('/api/v1/auth/activate-account', authLimiter, authCtrl.activateAccount);
  router.post('/api/v1/auth/forgot-password', authLimiter, authCtrl.forgotPassword);
  router.post('/api/v1/auth/reset-password', authLimiter, authCtrl.resetPassword);

  // Authenticated Auth & Password Management
  router.get('/api/v1/auth/me', authenticate, authCtrl.getMe);
  router.get('/api/v1/auth/sessions', authenticate, authCtrl.getSessions);
  router.delete('/api/v1/auth/sessions/:id', authenticate, authCtrl.revokeSession);

  // Admin Password Change (Current Password + Email Verification Code + New Password)
  router.post(
    '/api/v1/auth/admin/request-password-code',
    authLimiter,
    authenticate,
    requireRole('ADMIN'),
    authCtrl.requestAdminPasswordCode
  );
  router.post(
    '/api/v1/auth/admin/change-password',
    authLimiter,
    authenticate,
    requireRole('ADMIN'),
    authCtrl.adminChangePassword
  );

  // Student & Staff Password Change (Current Password + New Password ONLY - NO OTP)
  router.post(
    '/api/v1/auth/change-password',
    authLimiter,
    authenticate,
    requireRole('STUDENT', 'STAFF'),
    authCtrl.userChangePassword
  );

  // =========================================================================
  // ADMINISTRATOR CONTROL CENTER ROUTES
  // =========================================================================
  router.get('/api/v1/admin/metrics', authenticate, requireRole('ADMIN'), adminCtrl.getAdminMetrics);
  router.get('/api/v1/admin/users', authenticate, requireRole('ADMIN'), adminCtrl.listUsers);
  router.post('/api/v1/admin/users', authenticate, requireRole('ADMIN'), adminCtrl.createUserAccount);
  router.patch('/api/v1/admin/users/:id', authenticate, requireRole('ADMIN'), adminCtrl.updateUserAccount);
  router.delete('/api/v1/admin/users/:id', authenticate, requireRole('ADMIN'), adminCtrl.deleteUserAccount);
  router.delete(
    '/api/v1/admin/users/:id/access',
    authenticate,
    requireRole('ADMIN'),
    adminCtrl.revokeUserAccess
  );

  router.get('/api/v1/admin/invitations', authenticate, requireRole('ADMIN'), adminCtrl.listInvitations);
  router.post(
    '/api/v1/admin/invitations/:id/resend',
    authenticate,
    requireRole('ADMIN'),
    adminCtrl.resendInvitation
  );
  router.post(
    '/api/v1/admin/invitations/:id/revoke',
    authenticate,
    requireRole('ADMIN'),
    adminCtrl.revokeInvitation
  );

  router.get('/api/v1/admin/permissions', authenticate, requireRole('ADMIN'), adminCtrl.listPermissions);
  router.get('/api/v1/admin/audit-logs', authenticate, requireRole('ADMIN'), adminCtrl.listAuditLogs);
  router.get(
    '/api/v1/admin/reports',
    authenticate,
    requirePermission('moderate_community'),
    adminCtrl.listReports
  );
  router.patch(
    '/api/v1/admin/reports/:id',
    authenticate,
    requirePermission('moderate_community'),
    adminCtrl.resolveReport
  );
  router.get('/api/v1/admin/settings', authenticate, requireRole('ADMIN'), adminCtrl.getPlatformSettings);
  router.patch('/api/v1/admin/settings', authenticate, requireRole('ADMIN'), adminCtrl.updatePlatformSettings);
  router.get(
    '/api/v1/admin/contact-messages',
    authenticate,
    requireRole('ADMIN'),
    adminCtrl.listContactMessages
  );
  router.patch(
    '/api/v1/admin/contact-messages/:id',
    authenticate,
    requireRole('ADMIN'),
    adminCtrl.updateContactMessageStatus
  );

  // =========================================================================
  // DASHBOARDS & GLOBAL SEARCH
  // =========================================================================
  router.get(
    '/api/v1/dashboard/student',
    authenticate,
    requireRole('STUDENT', 'ADMIN'),
    dashboardCtrl.getStudentDashboard
  );
  router.get(
    '/api/v1/dashboard/staff',
    authenticate,
    requireRole('STAFF', 'ADMIN'),
    dashboardCtrl.getStaffDashboard
  );
  router.get('/api/v1/search', authenticate, dashboardCtrl.globalSearch);

  // =========================================================================
  // MODULE 2: ANNOUNCEMENTS
  // =========================================================================
  router.get('/api/v1/announcements', authenticate, announcementCtrl.listAnnouncements);
  router.get('/api/v1/announcements/:id', authenticate, announcementCtrl.getAnnouncementDetail);
  router.post(
    '/api/v1/announcements',
    authenticate,
    requirePermission('manage_announcements'),
    announcementCtrl.createAnnouncement
  );
  router.patch(
    '/api/v1/announcements/:id',
    authenticate,
    requirePermission('manage_announcements'),
    announcementCtrl.updateAnnouncement
  );
  router.delete(
    '/api/v1/announcements/:id',
    authenticate,
    requirePermission('manage_announcements'),
    announcementCtrl.deleteAnnouncement
  );

  // =========================================================================
  // MODULE 3: EVENTS
  // =========================================================================
  router.get('/api/v1/events', authenticate, eventCtrl.listEvents);
  router.get('/api/v1/events/:id', authenticate, eventCtrl.getEventDetail);
  router.post(
    '/api/v1/events',
    authenticate,
    requirePermission('manage_events'),
    eventCtrl.createEvent
  );
  router.patch(
    '/api/v1/events/:id',
    authenticate,
    requirePermission('manage_events'),
    eventCtrl.updateEvent
  );
  router.delete(
    '/api/v1/events/:id',
    authenticate,
    requirePermission('manage_events'),
    eventCtrl.deleteEvent
  );
  router.post('/api/v1/events/:id/register', authenticate, eventCtrl.registerForEvent);
  router.delete('/api/v1/events/:id/register', authenticate, eventCtrl.cancelEventRegistration);
  router.patch(
    '/api/v1/events/registrations/:registrationId/attendance',
    authenticate,
    requirePermission('manage_events'),
    eventCtrl.markEventAttendance
  );

  // =========================================================================
  // MODULE 4: LOST & FOUND
  // =========================================================================
  router.get('/api/v1/lost-found', authenticate, lostFoundCtrl.listLostFound);
  router.get('/api/v1/lost-found/:id', authenticate, lostFoundCtrl.getLostFoundDetail);
  router.post('/api/v1/lost-found', authenticate, lostFoundCtrl.createLostFoundItem);
  router.patch('/api/v1/lost-found/:id/status', authenticate, lostFoundCtrl.updateLostFoundStatus);
  router.post('/api/v1/lost-found/:id/claims', authenticate, lostFoundCtrl.submitLostFoundClaim);
  router.patch(
    '/api/v1/lost-found/claims/:claimId',
    authenticate,
    lostFoundCtrl.reviewLostFoundClaim
  );

  // =========================================================================
  // MODULE 5: MARKETPLACE
  // =========================================================================
  router.get('/api/v1/marketplace', authenticate, marketplaceCtrl.listMarketplace);
  router.post('/api/v1/marketplace', authenticate, marketplaceCtrl.createListing);
  router.patch('/api/v1/marketplace/:id', authenticate, marketplaceCtrl.updateListing);
  router.delete('/api/v1/marketplace/:id', authenticate, marketplaceCtrl.deleteListing);
  router.post('/api/v1/marketplace/:id/save', authenticate, marketplaceCtrl.toggleSaveListing);

  // =========================================================================
  // MODULE 6: OPPORTUNITIES
  // =========================================================================
  router.get('/api/v1/opportunities', authenticate, opportunityCtrl.listOpportunities);
  router.post(
    '/api/v1/opportunities',
    authenticate,
    requirePermission('manage_opportunities'),
    opportunityCtrl.createOpportunity
  );
  router.delete(
    '/api/v1/opportunities/:id',
    authenticate,
    requirePermission('manage_opportunities'),
    opportunityCtrl.deleteOpportunity
  );
  router.post('/api/v1/opportunities/:id/save', authenticate, opportunityCtrl.toggleSaveOpportunity);

  // =========================================================================
  // MODULE 7: RESOURCES
  // =========================================================================
  router.get('/api/v1/resources', authenticate, resourceCtrl.listResources);
  router.get('/api/v1/resources/:id/file', authenticate, resourceCtrl.serveResourceFile);
  router.post('/api/v1/resources', authenticate, resourceCtrl.createResource);
  router.post('/api/v1/resources/:id/download', authenticate, resourceCtrl.recordResourceDownload);
  router.post('/api/v1/resources/:id/bookmark', authenticate, resourceCtrl.toggleBookmarkResource);
  router.post('/api/v1/resources/:id/rate', authenticate, resourceCtrl.rateResource);
  router.patch(
    '/api/v1/resources/:id/status',
    authenticate,
    requirePermission('manage_resources'),
    resourceCtrl.approveOrRejectResource
  );
  router.delete('/api/v1/resources/:id', authenticate, resourceCtrl.deleteResource);

  // =========================================================================
  // MODULE 8: STUDY GROUPS
  // =========================================================================
  router.get('/api/v1/study-groups', authenticate, studyGroupCtrl.listStudyGroups);
  router.get('/api/v1/study-groups/:id', authenticate, studyGroupCtrl.getStudyGroupDetail);
  router.post('/api/v1/study-groups', authenticate, studyGroupCtrl.createStudyGroup);
  router.post('/api/v1/study-groups/:id/join', authenticate, studyGroupCtrl.joinStudyGroup);
  router.delete('/api/v1/study-groups/:id/leave', authenticate, studyGroupCtrl.leaveStudyGroup);
  router.patch(
    '/api/v1/study-groups/:id/members/:membershipId',
    authenticate,
    studyGroupCtrl.reviewStudyGroupRequest
  );
  router.post('/api/v1/study-groups/:id/posts', authenticate, studyGroupCtrl.createStudyGroupPost);
  router.delete('/api/v1/study-groups/:id', authenticate, studyGroupCtrl.deleteStudyGroup);

  // =========================================================================
  // MODULE 9: CLUBS
  // =========================================================================
  router.get('/api/v1/clubs', authenticate, clubCtrl.listClubs);
  router.get('/api/v1/clubs/:id', authenticate, clubCtrl.getClubDetail);
  router.post('/api/v1/clubs', authenticate, requireRole('ADMIN', 'STAFF'), clubCtrl.createClub);
  router.post('/api/v1/clubs/:id/join', authenticate, clubCtrl.requestJoinClub);
  router.patch(
    '/api/v1/clubs/:id/members/:membershipId',
    authenticate,
    clubCtrl.reviewClubMembership
  );
  router.post('/api/v1/clubs/:id/activities', authenticate, clubCtrl.createClubActivity);
  router.delete('/api/v1/clubs/:id', authenticate, requireRole('ADMIN'), clubCtrl.deleteClub);

  // =========================================================================
  // MODULE 10: COMMUNITY
  // =========================================================================
  router.get('/api/v1/community/posts', authenticate, communityCtrl.listCommunityPosts);
  router.post('/api/v1/community/posts', authenticate, communityCtrl.createCommunityPost);
  router.patch('/api/v1/community/posts/:id', authenticate, communityCtrl.updateCommunityPost);
  router.delete('/api/v1/community/posts/:id', authenticate, communityCtrl.deleteCommunityPost);
  router.post('/api/v1/community/posts/:id/like', authenticate, communityCtrl.toggleLikePost);
  router.post(
    '/api/v1/community/posts/:id/bookmark',
    authenticate,
    communityCtrl.toggleBookmarkPost
  );
  router.post('/api/v1/community/posts/:id/comments', authenticate, communityCtrl.addComment);

  // =========================================================================
  // MODULE 11: FEEDBACK
  // =========================================================================
  router.get('/api/v1/feedback/mine', authenticate, feedbackCtrl.listMyFeedback);
  router.post('/api/v1/feedback', authenticate, feedbackCtrl.submitFeedback);
  router.get(
    '/api/v1/feedback',
    authenticate,
    requirePermission('review_feedback'),
    feedbackCtrl.listAllFeedback
  );
  router.post(
    '/api/v1/feedback/:id/respond',
    authenticate,
    requirePermission('review_feedback'),
    feedbackCtrl.respondToFeedback
  );

  // =========================================================================
  // SUPPORTING FEATURES: NOTIFICATIONS, PROFILE, MESSAGING, UPLOADS, REPORTS
  // =========================================================================
  router.get('/api/v1/notifications', authenticate, supportCtrl.listNotifications);
  router.patch('/api/v1/notifications/:id/read', authenticate, supportCtrl.markNotificationRead);
  router.post('/api/v1/notifications/read-all', authenticate, supportCtrl.markAllNotificationsRead);

  router.patch('/api/v1/profile', authenticate, supportCtrl.updateOwnProfile);

  router.get('/api/v1/messages/directory', authenticate, supportCtrl.searchMessageDirectory);
  router.get('/api/v1/messages/conversations', authenticate, supportCtrl.listConversations);
  router.post('/api/v1/messages/conversations', authenticate, supportCtrl.startOrGetConversation);
  router.get(
    '/api/v1/messages/conversations/:id',
    authenticate,
    supportCtrl.getConversationMessages
  );
  router.post('/api/v1/messages/conversations/:id', authenticate, supportCtrl.sendMessage);

  router.post('/api/v1/uploads', authenticate, supportCtrl.uploadFile);
  router.post('/api/v1/reports', authenticate, supportCtrl.submitReport);

  return router;
}
