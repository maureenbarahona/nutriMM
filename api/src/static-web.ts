import fs from 'node:fs';
import path from 'node:path';
import type { Context } from 'hono';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function resolveSafeFile(staticDir: string, reqPath: string): string | null {
  const decoded = decodeURIComponent(reqPath.split('?')[0] || '/');
  const cleanRel = decoded.replace(/^\/+/, '');
  const candidate = path.resolve(staticDir, cleanRel);

  // Prevent directory traversal outside staticDir
  if (!candidate.startsWith(staticDir)) {
    return null;
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }

  const indexCandidate = path.resolve(candidate, 'index.html');
  if (indexCandidate.startsWith(staticDir) && fs.existsSync(indexCandidate)) {
    return indexCandidate;
  }

  const htmlCandidate = `${candidate}.html`;
  if (htmlCandidate.startsWith(staticDir) && fs.existsSync(htmlCandidate)) {
    return htmlCandidate;
  }

  return null;
}

/**
 * Lightweight static asset handler for serving Next.js static export (`out/`)
 * directly from the unified Cloud Run service.
 */
export function serveStaticFrontend(c: Context, staticDir: string): Response {
  const reqPath = c.req.path;
  const filePath = resolveSafeFile(staticDir, reqPath);

  if (!filePath) {
    const notFoundPage = path.join(staticDir, '404.html');
    if (fs.existsSync(notFoundPage)) {
      const body = fs.readFileSync(notFoundPage);
      return new Response(body, {
        status: 404,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      });
    }
    return c.text('Not Found', 404);
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isImmutableAsset = reqPath.startsWith('/_next/static/');
  const cacheControl = isImmutableAsset
    ? 'public, max-age=31536000, immutable'
    : ext === '.html'
      ? 'public, max-age=0, must-revalidate'
      : 'public, max-age=86400';

  const body = fs.readFileSync(filePath);
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
    },
  });
}
