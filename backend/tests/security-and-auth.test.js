import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import test from 'node:test';
import { requirePermission, requireRole } from '../middleware/auth.js';
import { buildApiRouter } from '../routes/apiRouter.js';
import {
  generateSecureToken,
  generateVerificationCode,
  hashPassword,
  sha256,
  signAccessToken,
  validatePasswordStrength,
  verifyAccessToken,
  verifyPassword,
} from '../utils/crypto.js';
import { parseMultipartRequest, sanitizeFilename } from '../utils/multipart.js';
import { createRouter } from '../utils/router.js';
import {
  isValidEmail,
  requireEnum,
  requireNonEmptyString,
  sanitizeUserForResponse,
} from '../validators/schemas.js';

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headersSent: false,
    writableEnded: false,
    bodyStr: '',
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(k, v) {
      headers[k] = v;
    },
    getHeader(k) {
      return headers[k];
    },
    json(obj) {
      this.bodyStr = JSON.stringify(obj);
      this.headersSent = true;
      this.writableEnded = true;
    },
    end(chunk) {
      this.bodyStr = chunk || '';
      this.headersSent = true;
      this.writableEnded = true;
    },
  };
}

test('Password strength validation enforces length, upper, lower, and digit', () => {
  assert.ok(validatePasswordStrength('short'));
  assert.ok(validatePasswordStrength('alllowercase1'));
  assert.ok(validatePasswordStrength('ALLUPPERCASE1'));
  assert.ok(validatePasswordStrength('NoNumbersHere'));
  assert.equal(validatePasswordStrength('Campus2026!'), null);
});

test('bcrypt password hashing and verification work properly', async () => {
  const hash = await hashPassword('Campus2026!');
  assert.notEqual(hash, 'Campus2026!');
  assert.equal(await verifyPassword('Campus2026!', hash), true);
  assert.equal(await verifyPassword('WrongPass1!', hash), false);
});

test('JWT signing and verification preserve subject and role', () => {
  const token = signAccessToken({ sub: 'user_123', role: 'STUDENT' });
  const decoded = verifyAccessToken(token);
  assert.equal(decoded.sub, 'user_123');
  assert.equal(decoded.role, 'STUDENT');
});

test('Tokens and verification codes produce expected formats and deterministic SHA-256 hashes', () => {
  const token = generateSecureToken(32);
  assert.equal(token.length, 64);
  assert.equal(sha256(token), sha256(token));
  const code = generateVerificationCode(6);
  assert.match(code, /^\d{6}$/);
});

test('Custom native HTTP router parses route params and handles middleware chains', async () => {
  const router = createRouter();
  let capturedParam = null;

  router.get('/api/v1/items/:itemId', async (req, res) => {
    capturedParam = req.params.itemId;
    res.json({ ok: true, id: req.params.itemId });
  });

  const mockReq = {
    method: 'GET',
    url: '/api/v1/items/abc-99?filter=active',
    headers: { host: 'localhost:3000' },
    socket: { remoteAddress: '127.0.0.1' },
  };
  const mockRes = createMockRes();

  const handled = await router.handle(mockReq, mockRes);
  assert.equal(handled, true);
  assert.equal(capturedParam, 'abc-99');
  assert.deepEqual(JSON.parse(mockRes.bodyStr), { ok: true, id: 'abc-99' });
  assert.equal(mockReq.query.filter, 'active');
});

test('API router does not expose any public registration endpoints', async () => {
  const router = buildApiRouter();
  const forbiddenPublicPaths = [
    '/api/v1/auth/register',
    '/api/v1/auth/signup',
    '/api/v1/students/register',
    '/api/v1/staff/register',
  ];

  for (const pathname of forbiddenPublicPaths) {
    const mockReq = {
      method: 'POST',
      url: pathname,
      headers: { host: 'localhost:3000' },
      socket: { remoteAddress: '127.0.0.1' },
    };
    const mockRes = createMockRes();
    const handled = await router.handle(mockReq, mockRes);
    assert.equal(handled, false, `Expected ${pathname} not to exist`);
  }
});

test('permanent user deletion route is registered and requires authentication', async () => {
  const router = buildApiRouter();
  const mockReq = {
    method: 'DELETE',
    url: '/api/v1/admin/users/user_123',
    headers: { host: 'localhost:3000' },
    socket: { remoteAddress: '127.0.0.1' },
  };
  const mockRes = createMockRes();

  const handled = await router.handle(mockReq, mockRes);

  assert.equal(handled, true);
  assert.equal(mockRes.statusCode, 401);
  assert.equal(JSON.parse(mockRes.bodyStr).error.code, 'UNAUTHORIZED');
});

test('requireRole enforces role isolation and role-specific password route guards', async () => {
  const adminOnly = requireRole('ADMIN');
  const studentStaffOnly = requireRole('STUDENT', 'STAFF');

  // Student blocked from ADMIN middleware
  const res1 = createMockRes();
  let next1 = false;
  await adminOnly({ user: { id: '1', role: 'STUDENT' } }, res1, async () => {
    next1 = true;
  });
  assert.equal(next1, false);
  assert.equal(res1.statusCode, 403);

  // Admin blocked from student/staff password-change middleware (must use OTP flow)
  const res2 = createMockRes();
  let next2 = false;
  await studentStaffOnly({ user: { id: '2', role: 'ADMIN' } }, res2, async () => {
    next2 = true;
  });
  assert.equal(next2, false);
  assert.equal(res2.statusCode, 403);

  // Staff allowed on student/staff route
  const res3 = createMockRes();
  let next3 = false;
  await studentStaffOnly({ user: { id: '3', role: 'STAFF' } }, res3, async () => {
    next3 = true;
  });
  assert.equal(next3, true);
});

test('requirePermission enforces granular staff delegation while allowing ADMIN', async () => {
  const guard = requirePermission('manage_announcements');

  const resDenied = createMockRes();
  let calledDenied = false;
  await guard(
    { user: { id: 's1', role: 'STAFF', permissions: ['manage_events'] } },
    resDenied,
    async () => {
      calledDenied = true;
    }
  );
  assert.equal(calledDenied, false);
  assert.equal(resDenied.statusCode, 403);

  const resStaffAllowed = createMockRes();
  let calledStaff = false;
  await guard(
    { user: { id: 's2', role: 'STAFF', permissions: ['manage_announcements'] } },
    resStaffAllowed,
    async () => {
      calledStaff = true;
    }
  );
  assert.equal(calledStaff, true);

  const resAdminAllowed = createMockRes();
  let calledAdmin = false;
  await guard({ user: { id: 'a1', role: 'ADMIN', permissions: [] } }, resAdminAllowed, async () => {
    calledAdmin = true;
  });
  assert.equal(calledAdmin, true);
});

test('Multipart parser extracts fields and sanitized files and enforces max size', async () => {
  const boundary = '----CampusConnectTestBoundary';
  const payload = [
    `--${boundary}\r\n`,
    `Content-Disposition: form-data; name="folder"\r\n\r\n`,
    `campusconnect/resources\r\n`,
    `--${boundary}\r\n`,
    `Content-Disposition: form-data; name="file"; filename="../../evil script?.pdf"\r\n`,
    `Content-Type: application/pdf\r\n\r\n`,
    `%PDF-1.4 sample\r\n`,
    `--${boundary}--\r\n`,
  ].join('');

  const req = Readable.from([Buffer.from(payload)]);
  req.headers = { 'content-type': `multipart/form-data; boundary=${boundary}` };

  const parsed = await parseMultipartRequest(req, 1024 * 1024);
  assert.equal(parsed.fields.folder, 'campusconnect/resources');
  assert.equal(parsed.files.length, 1);
  assert.equal(parsed.files[0].originalName, sanitizeFilename('../../evil script?.pdf'));
  assert.equal(parsed.files[0].mimeType, 'application/pdf');
  assert.equal(parsed.files[0].buffer.toString('utf8'), '%PDF-1.4 sample');

  const bigReq = Readable.from([Buffer.alloc(200)]);
  bigReq.headers = { 'content-type': `multipart/form-data; boundary=${boundary}` };
  await assert.rejects(() => parseMultipartRequest(bigReq, 100), (err) => err.statusCode === 413);
});

test('Input validators and user serializer sanitize sensitive fields', () => {
  assert.equal(isValidEmail('student@college.edu'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(requireNonEmptyString('  Hello  ', 'Title'), 'Hello');
  assert.equal(requireEnum('STAFF', ['STUDENT', 'STAFF'], 'role'), 'STAFF');

  const safe = sanitizeUserForResponse({
    id: 'u1',
    name: 'Alex Student',
    email: 'alex@college.edu',
    passwordHash: '$2b$12$secret',
    role: 'STUDENT',
    status: 'ACTIVE',
    profile: { studentId: 'S100', phone: '555-0100' },
    permissions: [{ permission: { code: 'manage_events' } }],
  });

  assert.equal(safe.passwordHash, undefined);
  assert.deepEqual(safe.permissions, ['manage_events']);
});
