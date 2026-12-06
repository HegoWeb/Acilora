import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAciloraCdnMiddleware } from './cdnMiddleware.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const cdnMiddleware = createAciloraCdnMiddleware(projectRoot);

function resolvePort() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if ((args[i] === '-p' || args[i] === '--port') && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    if (args[i].startsWith('-p') && args[i].length > 2) {
      const parsed = Number(args[i].slice(2));
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    if (args[i].startsWith('--port=')) {
      const parsed = Number(args[i].split('=')[1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  const envPort = Number(process.env.PORT || process.env.APP_PORT);
  if (Number.isFinite(envPort) && envPort > 0) return envPort;
  return projectRoot.startsWith('/home/forge/') ? 3047 : 4173;
}

const PORT = resolvePort();
const EXPLICIT_HOST = process.env.HOST || '';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; media-src 'self' https: blob: data:; connect-src 'self' https: ws: wss:; object-src 'none'; base-uri 'self'; frame-ancestors 'self';"
  );

  cdnMiddleware(req, res, () => {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const cleanRel = decodeURIComponent(urlObj.pathname).replace(/^\/+/, '');
    const candidate = path.resolve(distDir, cleanRel);

    if (cleanRel && candidate.startsWith(distDir) && fs.existsSync(candidate)) {
      const stat = fs.statSync(candidate);
      if (stat.isFile()) {
        const ext = path.extname(candidate).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Accept-Ranges', 'bytes');

        if (
          cleanRel.startsWith('assets/') ||
          cleanRel.startsWith('images/') ||
          cleanRel.startsWith('videos/')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (cleanRel === 'sw.js') {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }

        const range = req.headers.range;
        if (req.method === 'HEAD') {
          res.statusCode = 200;
          res.setHeader('Content-Length', String(stat.size));
          res.end();
          return;
        }
        if (range && (ext === '.mp4' || ext === '.webm' || ext === '.mp3' || ext === '.wav')) {
          const match = /bytes=(\d*)-(\d*)/.exec(range);
          if (match) {
            const start = match[1] ? parseInt(match[1], 10) : 0;
            const end = match[2] ? parseInt(match[2], 10) : stat.size - 1;
            if (start >= stat.size || end >= stat.size || start > end) {
              res.statusCode = 416;
              res.setHeader('Content-Range', `bytes */${stat.size}`);
              res.end();
              return;
            }
            res.statusCode = 206;
            res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
            res.setHeader('Content-Length', String(end - start + 1));
            fs.createReadStream(candidate, { start, end }).pipe(res);
            return;
          }
        }

        res.statusCode = 200;
        res.setHeader('Content-Length', String(stat.size));
        fs.createReadStream(candidate).pipe(res);
        return;
      }
    }

    // SPA fallback
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      fs.createReadStream(indexHtml).pipe(res);
    } else {
      res.statusCode = 404;
      res.end('Önce npm run build çalıştırınız.');
    }
  });
});

const onReady = () => {
  console.log(`Acilora Server aktif: http://${EXPLICIT_HOST || '127.0.0.1'}:${PORT}/`);
};

if (EXPLICIT_HOST) {
  server.listen(PORT, EXPLICIT_HOST, onReady);
} else {
  server.listen(PORT, onReady);
}
