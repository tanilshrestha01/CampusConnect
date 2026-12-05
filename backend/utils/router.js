import { URL } from 'node:url';
import { getAllowedOrigins } from '../config/env.js';
import { parseMultipartRequest } from './multipart.js';

const MAX_JSON_BYTES = 1 * 1024 * 1024; // 1 MB

export function parseCookies(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export async function parseJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_JSON_BYTES) {
      const err = new Error('Request body too large.');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('Invalid JSON payload.');
    err.statusCode = 400;
    throw err;
  }
}

export function createRouter() {
  const routes = [];
  const globalMiddleware = [];

  function use(mw) {
    globalMiddleware.push(mw);
  }

  function register(method, pattern, ...handlers) {
    const paramNames = [];
    const regexStr = pattern
      .replace(/\/+$/, '')
      .replace(/:([a-zA-Z0-9_]+)/g, (_m, name) => {
        paramNames.push(name);
        return '([^/]+)';
      });
    const regex = new RegExp(`^${regexStr || '/'}$`);
    routes.push({
      method: method.toUpperCase(),
      pattern,
      regex,
      paramNames,
      handlers,
    });
  }

  function matchRoute(method, pathname) {
    const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    for (const route of routes) {
      if (route.method !== method.toUpperCase()) continue;
      const match = normalizedPath.match(route.regex);
      if (!match) continue;
      const params = {};
      route.paramNames.forEach((name, idx) => {
        params[name] = decodeURIComponent(match[idx + 1]);
      });
      return { route, params };
    }
    return null;
  }

  function attachResponseHelpers(req, res) {
    res.statusCode = 200;

    res.status = (code) => {
      res.statusCode = code;
      return res;
    };

    res.json = (data, statusCode) => {
      if (statusCode) res.statusCode = statusCode;
      if (!res.headersSent) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify(data));
    };

    res.setCookie = (name, value, options = {}) => {
      const parts = [`${name}=${encodeURIComponent(value)}`];
      parts.push(`Path=${options.path || '/'}`);
      if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
      if (options.httpOnly !== false) parts.push('HttpOnly');
      const isHttps =
        req.headers['x-forwarded-proto'] === 'https' ||
        req.socket?.encrypted === true;
      if (isHttps) {
        parts.push('Secure');
        parts.push(`SameSite=${options.sameSite || 'None'}`);
        parts.push('Partitioned');
      } else {
        parts.push(`SameSite=${options.sameSiteLocal || 'Lax'}`);
      }
      const existing = res.getHeader('Set-Cookie');
      const list = Array.isArray(existing) ? existing : existing ? [existing] : [];
      res.setHeader('Set-Cookie', [...list, parts.join('; ')]);
    };
  }

  function applySecurityAndCors(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    const origin = req.headers.origin;
    const allowedOrigins = getAllowedOrigins();
    const requestHost = req.headers['x-forwarded-host'] || req.headers.host;

    if (origin) {
      let originMatchesHost = false;
      try {
        const parsedOrigin = new URL(origin);
        if (requestHost && parsedOrigin.host === requestHost) {
          originMatchesHost = true;
        }
      } catch {
        // Ignore invalid Origin header
      }

      if (allowedOrigins.includes(origin) || originMatchesHost) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader(
          'Access-Control-Allow-Methods',
          'GET, POST, PUT, PATCH, DELETE, OPTIONS'
        );
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, X-Requested-With'
        );
      }
    }
  }

  async function handle(req, res) {
    attachResponseHelpers(req, res);
    applySecurityAndCors(req, res);

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return true;
    }

    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    req.pathname = urlObj.pathname;
    req.query = Object.fromEntries(urlObj.searchParams.entries());
    req.cookies = parseCookies(req.headers.cookie || '');
    req.ip =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'unknown';

    const matched = matchRoute(req.method, req.pathname);
    if (!matched) {
      return false;
    }

    req.params = matched.params;

    try {
      const contentType = (req.headers['content-type'] || '').toLowerCase();
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        if (contentType.includes('multipart/form-data')) {
          const parsed = await parseMultipartRequest(req);
          req.body = parsed.fields;
          req.files = parsed.files;
        } else if (contentType.includes('application/json')) {
          req.body = await parseJsonBody(req);
          req.files = [];
        } else {
          req.body = {};
          req.files = [];
        }
      } else {
        req.body = {};
        req.files = [];
      }

      const chain = [...globalMiddleware, ...matched.route.handlers];
      let idx = 0;

      const next = async () => {
        if (res.writableEnded) return;
        const fn = chain[idx++];
        if (!fn) return;
        await fn(req, res, next);
      };

      await next();
    } catch (err) {
      handleApiError(err, res);
    }

    return true;
  }

  return {
    use,
    get: (p, ...h) => register('GET', p, ...h),
    post: (p, ...h) => register('POST', p, ...h),
    put: (p, ...h) => register('PUT', p, ...h),
    patch: (p, ...h) => register('PATCH', p, ...h),
    delete: (p, ...h) => register('DELETE', p, ...h),
    handle,
  };
}

export function handleApiError(err, res) {
  if (res.writableEnded) return;
  let statusCode = err.statusCode || 500;
  let message = err.message || 'An unexpected server error occurred.';

  // Prisma known constraint errors
  if (err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with this unique value already exists.';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'The requested record was not found.';
  } else if (err.code === 'P1001' || err.code === 'P1002') {
    statusCode = 503;
    message = 'Unable to reach the PostgreSQL database. Check DATABASE_URL and network access.';
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[CampusConnect API Error]', err.code || '', err.message);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
      message: statusCode === 500 && process.env.NODE_ENV === 'production'
        ? 'An internal server error occurred.'
        : message,
    },
  });
}
