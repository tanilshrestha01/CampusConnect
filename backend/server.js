import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { buildApiRouter } from './routes/apiRouter.js';
import { handleApiError } from './utils/router.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');
const zipArchivePath = path.resolve(__dirname, '..', 'exports', 'campusconnect-project.zip');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function serveStaticProduction(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  const requestedRelative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  let resolved = path.resolve(distDir, requestedRelative);

  if (!resolved.startsWith(distDir + path.sep) && resolved !== distDir) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    resolved = path.resolve(distDir, 'index.html');
  }

  if (!fs.existsSync(resolved)) {
    res.statusCode = 404;
    res.end('Frontend build not found. Run npm run build first.');
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(resolved).pipe(res);
}

async function startServer() {
  const apiRouter = buildApiRouter();
  let vite = null;

  if (!env.standaloneApi && env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = (req.url || '/').split('?')[0];

      if ((req.method === 'GET' || req.method === 'HEAD') && urlPath === '/download/campusconnect-project.zip') {
        if (!fs.existsSync(zipArchivePath)) {
          res.statusCode = 404;
          res.end('Archive not ready.');
          return;
        }
        const stat = fs.statSync(zipArchivePath);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Length', String(stat.size));
        res.setHeader('Content-Disposition', 'attachment; filename="campusconnect-project.zip"');
        if (req.method === 'HEAD') {
          res.end();
        } else {
          fs.createReadStream(zipArchivePath).pipe(res);
        }
        return;
      }

      if (urlPath.startsWith('/api/')) {
        const handled = await apiRouter.handle(req, res);
        if (!handled && !res.writableEnded) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              success: false,
              error: { code: 'NOT_FOUND', message: `Endpoint ${req.method} ${urlPath} not found.` },
            })
          );
        }
        return;
      }

      if (env.standaloneApi) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ service: 'CampusConnect Native Node HTTP API', status: 'running' }));
        return;
      }

      if (vite) {
        vite.middlewares(req, res, () => {
          if (!res.writableEnded) {
            res.statusCode = 404;
            res.end('Not found');
          }
        });
        return;
      }

      serveStaticProduction(req, res);
    } catch (err) {
      handleApiError(err, res);
    }
  });

  server.listen(env.port, '0.0.0.0', () => {
    console.log(
      `[CampusConnect] Native Node HTTP server listening on http://0.0.0.0:${env.port} (${env.nodeEnv})`
    );
  });
}

startServer().catch((err) => {
  console.error('[CampusConnect] Fatal startup error:', err);
  process.exit(1);
});
