# CampusConnect — Smart Digital Campus & Student Community Platform

**Your Campus, Connected.**

CampusConnect is a full-stack digital campus platform connecting college students, faculty/staff, and institutional administrators. It combines an editorial public institutional website with role-based dashboards across 11 student modules, granular staff delegation, and an administrator control center.

---

## Architecture & Technology Stack

- **Frontend**: React 19, Vite, JavaScript (`.js`/`.jsx`), React Router (`react-router-dom`), Tailwind CSS v4, Context API, Lucide icons.
- **Backend**: Native Node.js built-in `http` module (`server.js` + `backend/`), zero Express/NestJS/Fastify runtime usage.
- **Database**: **Neon PostgreSQL** via **Prisma ORM** (`prisma/schema.prisma` + SQL migration).
- **Email Service**: Gmail SMTP via `nodemailer` for account invitations, password resets, and administrator password-change verification codes.
- **File & Media Storage**: Cloudinary (`cloudinary`) with file metadata persisted in PostgreSQL (`FileMetadata`).
- **Authentication & Security**:
  - Zero public self-registration endpoints (`POST /api/v1/auth/register` or `/signup` do not exist).
  - One-time initial Administrator setup (`/setup-admin`, serialized transaction, permanently locked once an admin exists).
  - Invitation-based Student & Teacher/Staff onboarding (SHA-256 hashed single-use expiring tokens).
  - JWT access tokens held in memory + HttpOnly rotating refresh cookies.
  - Role-specific password change policy:
    - **Administrators**: Current password + single-use 6-digit email verification code + new password.
    - **Students & Teacher/Staff**: Current password + new password (no email code / OTP).

---

## Folder Structure

```text
.
├── package.json                         # Root scripts, dependencies, and Prisma schema config
├── vite.config.ts                       # Vite config pointing to frontend/
├── tsconfig.json                        # TypeScript config pointing to frontend/src/
├── .env.example                         # Environment variable template (no real secrets)
├── frontend/
│   ├── index.html                       # Frontend HTML entry
│   └── src/
│       ├── App.tsx                      # Protected role/permission route definitions
│       ├── main.tsx                     # React entrypoint
│       ├── index.css                    # Tailwind CSS v4 + typography rules
│       ├── assets/images/               # Campus visual assets
│       ├── components/CommonUI.jsx      # Modals, ConfirmDialog, Upload, ReportModal, Notices
│       ├── contexts/                    # AuthContext & ThemeContext
│       ├── layouts/                     # PublicLayout & DashboardShell
│       ├── services/apiClient.js        # Fetch client with automatic JWT refresh retry
│       └── pages/
│           ├── public/                  # HomePage, About, Features, Contact, Privacy, Terms
│           ├── auth/                    # Login, SetupAdmin, ActivateAccount, Forgot/Reset Password
│           ├── shared/                  # AccountSettingsPage & MessagesPage
│           ├── student/                 # 11 modules (Dashboard -> Feedback)
│           ├── staff/                   # StaffDashboardPage
│           └── admin/                   # Overview, Users, Invitations, Reports, AuditLogs, Settings
└── backend/
    ├── server.js                        # Native Node.js http entry server (API + Vite/static)
    ├── prisma/
    │   ├── schema.prisma                # Normalized PostgreSQL data model
    │   └── migrations/                  # PostgreSQL migration SQL
    ├── config/env.js                    # Environment validation & defaults
    ├── controllers/                     # Domain controllers (auth, admin, 11 campus modules)
    ├── database/prisma.js               # Prisma Client singleton & RBAC role/permission seeding
    ├── middleware/auth.js               # JWT authentication, RBAC, permission & rate-limit guards
    ├── routes/apiRouter.js              # Complete /api/v1/* routing table
    ├── services/                        # Gmail SMTP, Cloudinary, audit logging, notifications
    ├── tests/                           # Node built-in test runner verification suite
    ├── utils/                           # Native HTTP router, multipart parser, crypto, pagination
    └── validators/schemas.js            # Request input validation & sanitization helpers
```

---

## Prerequisites

1. **Node.js** v20+ and `npm`.
2. **Neon PostgreSQL** project (`DATABASE_URL` pooled/direct PostgreSQL connection string with `?sslmode=require`).
3. **Email sender**: a Gmail account with Gmail API OAuth credentials, or SMTP credentials if the host permits outbound SMTP.
4. **Cloudinary Account** (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) for file/image uploads.

---

## Environment Setup

Copy `.env.example` to `.env` (or configure secrets in your hosting environment) and populate your credentials:

```bash
cp .env.example .env
```

The backend also loads `backend/.env` when present. Values from the root `.env` take precedence if both files define the same variable.

Key variables:
- `DATABASE_URL`: Neon PostgreSQL connection string.
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Cryptographically random secrets (32+ chars).
- Gmail API: `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, and `GMAIL_SENDER`.
- SMTP fallback: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` (or `SMTP_PASS`), `EMAIL_FROM`. Render Free services block outbound SMTP.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- `PORT=3000`, `APP_URL=http://localhost:3000`, `FRONTEND_ORIGIN=http://localhost:3000`.

---

## Database Setup (Neon PostgreSQL + Prisma)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Generate Prisma Client:
   ```bash
   npm run prisma:generate
   ```
3. Apply migrations to your Neon PostgreSQL database:
   ```bash
   npm run prisma:migrate
   ```

---

## Running the Application

### Development (Backend + Frontend Together)
Start both the API server (`http://localhost:4000`) and the Vite frontend (`http://localhost:5173`) with one command:
```bash
npm run dev
```
The backend automatically restarts when its entry point or imported files change. Press `Ctrl+C` to stop both processes. The frontend proxies `/api` requests to the backend.

### Production Build & Start
```bash
npm run build
npm start
```

### Separate Vercel + Render Deployment

Deploy the frontend on Vercel from the repository root with the Vite framework,
build command `npm run build`, and output directory `dist`. No frontend run
command is needed; Vercel serves the static build. `vercel.json` forwards
`/api/*` requests to the Render API service.

Deploy the backend on Render as a Node web service from the repository root:

```text
Build command: npm install && npm run prisma:generate && npm run prisma:migrate
Start command: npm start
```

Set `STANDALONE_API=true` and configure the required environment variables in
Render, including `DATABASE_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`.
Set `FRONTEND_ORIGIN` to the deployed Vercel origin; invitation and password
reset email links use this origin. For Render Free without a custom domain,
configure the Gmail API OAuth variables in Render. The sender address must
match the Gmail account authorized for the refresh token. SMTP remains available
as a fallback on hosts that permit outbound SMTP. If email delivery fails,
account creation still succeeds and the admin receives a single-use activation
link to share directly.

To obtain Gmail API credentials, enable the Gmail API in a Google Cloud project,
configure the OAuth consent screen with the sender account as a test user, and
create an OAuth client. Authorize the scope
`https://www.googleapis.com/auth/gmail.send` with offline access to obtain a
refresh token. Add the client ID, client secret, refresh token, and sender Gmail
address as Render secrets. While the OAuth app is in Testing, Google refresh
tokens expire after seven days; review Google's publishing and verification
requirements before relying on it for ongoing delivery.

---

## Initial Administrator Setup & Onboarding Workflow

1. Navigate to `/login` or directly to **`/setup-admin`** on a fresh database.
2. Fill in the Administrator Name, Email, Password, and Confirm Password.
3. Once submitted, `setup-admin` permanently locks (`403 SETUP_LOCKED` on any future attempt).
4. Log in at `/login` and open **Users** (`/admin/users`) in the Admin Control Center:
   - Create **Student** accounts (with Student ID, Academic Level, Section, Department) or **Teacher/Staff** accounts (with Department, Designation, and granular permissions such as `manage_announcements`, `manage_events`, `manage_resources`, `review_feedback`, `manage_opportunities`, `moderate_community`).
   - CampusConnect sends an activation link (`/activate-account?token=...`) via Gmail SMTP and also displays a copyable fallback activation link in the Admin UI if SMTP is not configured locally.
5. Recipients open the activation link, set their password, and log in via `/login`.

---

## Testing & Verification

- **Backend Security & Router Tests**:
  ```bash
  npm test
  ```
- **Type Check & Production Build**:
  ```bash
  npm run lint
  npm run build
  ```

---

## API Reference (`/api/v1`)

| Area | Endpoints | Auth / Access |
| --- | --- | --- |
| Health & Public | `GET /api/v1/health`, `POST /api/v1/public/contact` | Public |
| Auth & Bootstrap | `GET /api/v1/auth/setup-status`, `POST /api/v1/auth/setup-admin`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/invitations/:token`, `POST /api/v1/auth/activate-account`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password` | Public / Token |
| Sessions & Passwords | `GET /api/v1/auth/me`, `GET /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/:id`, `POST /api/v1/auth/change-password` (Student/Staff), `POST /api/v1/auth/admin/request-password-code` + `POST /api/v1/auth/admin/change-password` (Admin) | Authenticated (Role-specific) |
| Admin Control | `GET /api/v1/admin/metrics`, `GET/POST /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id`, `DELETE /api/v1/admin/users/:id` (permanent; admins protected), `DELETE /api/v1/admin/users/:id/access` (revoke), `GET /api/v1/admin/invitations`, `POST /api/v1/admin/invitations/:id/resend`, `POST /api/v1/admin/invitations/:id/revoke`, `GET /api/v1/admin/permissions`, `GET /api/v1/admin/audit-logs`, `GET/PATCH /api/v1/admin/reports`, `GET/PATCH /api/v1/admin/settings`, `GET/PATCH /api/v1/admin/contact-messages` | `ADMIN` (or `moderate_community` for reports) |
| Dashboards & Search | `GET /api/v1/dashboard/student`, `GET /api/v1/dashboard/staff`, `GET /api/v1/search` | Authenticated by role |
| Announcements | `GET /api/v1/announcements`, `GET /api/v1/announcements/:id`, `POST/PATCH/DELETE /api/v1/announcements` | Read: All · Manage: `manage_announcements` |
| Events | `GET /api/v1/events`, `GET /api/v1/events/:id`, `POST/PATCH/DELETE /api/v1/events`, `POST/DELETE /api/v1/events/:id/register`, `PATCH /api/v1/events/registrations/:registrationId/attendance` | Read/Register: All · Manage: `manage_events` |
| Lost & Found | `GET /api/v1/lost-found`, `GET /api/v1/lost-found/:id`, `POST /api/v1/lost-found`, `PATCH /api/v1/lost-found/:id/status`, `POST /api/v1/lost-found/:id/claims`, `PATCH /api/v1/lost-found/claims/:claimId` | Authenticated |
| Marketplace | `GET /api/v1/marketplace`, `POST/PATCH/DELETE /api/v1/marketplace`, `POST /api/v1/marketplace/:id/save` | Authenticated (Owner/Moderator edits) |
| Opportunities | `GET /api/v1/opportunities`, `POST/DELETE /api/v1/opportunities`, `POST /api/v1/opportunities/:id/save` | Read/Save: All · Manage: `manage_opportunities` |
| Resources | `GET /api/v1/resources`, `POST /api/v1/resources`, `POST /api/v1/resources/:id/download`, `POST /api/v1/resources/:id/bookmark`, `POST /api/v1/resources/:id/rate`, `PATCH /api/v1/resources/:id/status`, `DELETE /api/v1/resources/:id` | Approval: `manage_resources` |
| Study Groups | `GET /api/v1/study-groups`, `GET /api/v1/study-groups/:id`, `POST /api/v1/study-groups`, `POST /api/v1/study-groups/:id/join`, `DELETE /api/v1/study-groups/:id/leave`, `PATCH /api/v1/study-groups/:id/members/:membershipId`, `POST /api/v1/study-groups/:id/posts`, `DELETE /api/v1/study-groups/:id` | Authenticated |
| Clubs | `GET /api/v1/clubs`, `GET /api/v1/clubs/:id`, `POST /api/v1/clubs`, `POST /api/v1/clubs/:id/join`, `PATCH /api/v1/clubs/:id/members/:membershipId`, `POST /api/v1/clubs/:id/activities`, `DELETE /api/v1/clubs/:id` | Create: `ADMIN`/`STAFF` · Delete: `ADMIN` |
| Community | `GET/POST/PATCH/DELETE /api/v1/community/posts`, `POST /api/v1/community/posts/:id/like`, `POST /api/v1/community/posts/:id/bookmark`, `POST /api/v1/community/posts/:id/comments` | Authenticated |
| Feedback | `GET /api/v1/feedback/mine`, `POST /api/v1/feedback`, `GET /api/v1/feedback`, `POST /api/v1/feedback/:id/respond` | Review/Respond: `review_feedback` |
| Utilities | `GET/PATCH/POST /api/v1/notifications`, `PATCH /api/v1/profile`, `GET/POST /api/v1/messages/*`, `POST /api/v1/uploads`, `POST /api/v1/reports` | Authenticated |
