import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_MEDIA_BYTES = 120 * 1024 * 1024;
const SESSION_COOKIE_NAME = 'acilora_sid';

function safeSlug(raw = 'medya') {
  return (
    String(raw)
      .toLowerCase()
      .replace(/\.[^.]+$/, '')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'medya'
  );
}

function readRawBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('Dosya boyutu izin verilen sınırı aştı.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(payload);
}

function parseCookies(cookieHeader = '') {
  const out = {};
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  });
  return out;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function createAciloraCdnMiddleware(projectRoot) {
  const storageRoot = path.resolve(projectRoot, 'storage');
  const cdnRoot = path.join(storageRoot, 'cdn');
  const imagesDir = path.join(cdnRoot, 'images');
  const videosDir = path.join(cdnRoot, 'videos');
  const audioDir = path.join(cdnRoot, 'audio');
  const tmpChunksDir = path.join(storageRoot, 'tmp-chunks');
  const manifestPath = path.join(storageRoot, 'cdn-manifest.json');
  const statePath = path.join(storageRoot, 'platform-state-v5.json');
  const adminAccountPath = path.join(storageRoot, 'admin-account.json');
  const sessionsPath = path.join(storageRoot, 'sessions.json');

  [storageRoot, cdnRoot, imagesDir, videosDir, audioDir, tmpChunksDir].forEach((dir) => {
    fs.mkdirSync(dir, { recursive: true });
  });

  // Initialize hashed enterprise admin account if none exists yet
  const ensureAdminAccount = () => {
    try {
      if (fs.existsSync(adminAccountPath)) {
        return JSON.parse(fs.readFileSync(adminAccountPath, 'utf8'));
      }
    } catch {
      // Recreate below
    }
    const initialEmail = (process.env.ADMIN_EMAIL || 'yonetim@acilora.com').toLowerCase();
    const initialPassword = process.env.ADMIN_PASSWORD || 'Acilora!2026';
    const record = {
      email: initialEmail,
      name: 'Acil Servis Koordinatörlüğü',
      role: 'Sistem Yöneticisi',
      passwordHash: hashPassword(initialPassword),
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(adminAccountPath, JSON.stringify(record, null, 2), 'utf8');
    return record;
  };

  ensureAdminAccount();

  // Active server sessions (persisted across releases) & brute-force rate limiter
  const sessions = new Map();
  try {
    if (fs.existsSync(sessionsPath)) {
      const saved = JSON.parse(fs.readFileSync(sessionsPath, 'utf8'));
      const nowInit = Date.now();
      Object.entries(saved || {}).forEach(([tok, val]) => {
        if (val && typeof val === 'object' && val.expiresAt > nowInit) {
          sessions.set(tok, val);
        }
      });
    }
  } catch {
    // Ignore corrupt session cache
  }

  const persistSessions = () => {
    try {
      const nowTs = Date.now();
      const obj = {};
      for (const [tok, val] of sessions.entries()) {
        if (val.expiresAt > nowTs) obj[tok] = val;
      }
      fs.writeFileSync(sessionsPath, JSON.stringify(obj), 'utf8');
    } catch {
      // Ignore write error
    }
  };

  const loginAttempts = new Map();

  const getAuthenticatedSession = (req) => {
    const cookies = parseCookies(req.headers.cookie || '');
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token) return null;
    const session = sessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      sessions.delete(token);
      return null;
    }
    return { token, ...session };
  };

  const readManifest = () => {
    try {
      if (fs.existsSync(manifestPath)) {
        return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      }
    } catch {
      // Ignore
    }
    return { items: [] };
  };

  const appendManifestItem = (entry) => {
    const current = readManifest();
    current.items = [entry, ...(current.items || [])].slice(0, 200);
    fs.writeFileSync(manifestPath, JSON.stringify(current, null, 2), 'utf8');
  };

  return async function aciloraCdnMiddleware(req, res, next) {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const pathname = urlObj.pathname;

    try {
      /* AUTHENTICATION ENDPOINTS */
      if (pathname === '/api/auth/me' && req.method === 'GET') {
        const sess = getAuthenticatedSession(req);
        if (!sess) {
          return sendJson(res, 200, { authenticated: false });
        }
        return sendJson(res, 200, {
          authenticated: true,
          user: { email: sess.email, name: sess.name, role: sess.role },
        });
      }

      if (pathname === '/api/auth/login' && req.method === 'POST') {
        const forwardedIp = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
        const clientIp = forwardedIp || String(req.socket?.remoteAddress || 'local');
        const isHttps =
          String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https' ||
          Boolean(req.socket?.encrypted);
        const now = Date.now();
        const attemptInfo = loginAttempts.get(clientIp) || { count: 0, resetAt: now + 60_000 };
        if (now > attemptInfo.resetAt) {
          attemptInfo.count = 0;
          attemptInfo.resetAt = now + 60_000;
        }
        if (attemptInfo.count >= 6) {
          return sendJson(res, 429, {
            error: 'Çok fazla başarısız giriş denemesi yapıldı. Lütfen 1 dakika bekleyiniz.',
          });
        }

        const rawBuf = await readRawBody(req, 16 * 1024);
        const body = JSON.parse(rawBuf.toString('utf8') || '{}');
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const remember = Boolean(body.remember);

        const account = ensureAdminAccount();
        const validEmail = email === account.email.toLowerCase();
        const validPass = verifyPassword(password, account.passwordHash);

        if (!validEmail || !validPass) {
          attemptInfo.count += 1;
          loginAttempts.set(clientIp, attemptInfo);
          return sendJson(res, 401, {
            error: 'Kurumsal e-posta adresi veya parola hatalı.',
          });
        }

        loginAttempts.delete(clientIp);
        const token = crypto.randomBytes(32).toString('hex');
        const maxAgeSec = remember ? 60 * 60 * 24 * 14 : 60 * 60 * 12;
        sessions.set(token, {
          email: account.email,
          name: account.name,
          role: account.role,
          expiresAt: now + maxAgeSec * 1000,
        });
        persistSessions();

        const cookieParts = [
          `${SESSION_COOKIE_NAME}=${token}`,
          'Path=/',
          'HttpOnly',
          'SameSite=Strict',
          isHttps ? 'Secure' : '',
          remember ? `Max-Age=${maxAgeSec}` : '',
        ].filter(Boolean);
        res.setHeader('Set-Cookie', cookieParts.join('; '));

        return sendJson(res, 200, {
          authenticated: true,
          user: { email: account.email, name: account.name, role: account.role },
        });
      }

      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        const sess = getAuthenticatedSession(req);
        if (sess) {
          sessions.delete(sess.token);
          persistSessions();
        }
        res.setHeader(
          'Set-Cookie',
          `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`
        );
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/auth/change-password' && req.method === 'POST') {
        const sess = getAuthenticatedSession(req);
        if (!sess) {
          return sendJson(res, 401, { error: 'Oturum süresi doldu.' });
        }
        const rawBuf = await readRawBody(req, 16 * 1024);
        const body = JSON.parse(rawBuf.toString('utf8') || '{}');
        const currentPassword = String(body.currentPassword || '');
        const newEmail = String(body.newEmail || sess.email).trim().toLowerCase();
        const newPassword = String(body.newPassword || '');

        const account = ensureAdminAccount();
        if (!verifyPassword(currentPassword, account.passwordHash)) {
          return sendJson(res, 400, { error: 'Mevcut parolanız hatalı.' });
        }
        if (newPassword.length < 8) {
          return sendJson(res, 400, { error: 'Yeni parola en az 8 karakter olmalıdır.' });
        }

        const updated = {
          ...account,
          email: newEmail || account.email,
          passwordHash: hashPassword(newPassword),
          updatedAt: new Date().toISOString(),
        };
        fs.writeFileSync(adminAccountPath, JSON.stringify(updated, null, 2), 'utf8');
        sess.email = updated.email;
        sessions.set(sess.token, sess);
        persistSessions();

        return sendJson(res, 200, {
          ok: true,
          user: { email: updated.email, name: updated.name, role: updated.role },
        });
      }

      /* 1. PUBLIC CDN STREAMING (/cdn/*) */
      if (req.method === 'GET' && pathname.startsWith('/cdn/')) {
        const rel = pathname.slice('/cdn/'.length);
        const parts = rel.split('/').filter(Boolean);
        if (parts.length !== 2) {
          return sendJson(res, 404, { error: 'Medya bulunamadı.' });
        }
        const [folder, rawFile] = parts;
        if (!['images', 'videos', 'audio'].includes(folder)) {
          return sendJson(res, 403, { error: 'Geçersiz dizin.' });
        }

        const cleanFile = path.basename(rawFile);
        const targetPath = path.resolve(cdnRoot, folder, cleanFile);
        if (!targetPath.startsWith(cdnRoot) || !fs.existsSync(targetPath)) {
          return sendJson(res, 404, { error: 'Dosya bulunamadı.' });
        }

        const stat = fs.statSync(targetPath);
        const ext = path.extname(cleanFile).toLowerCase();
        const mimeMap = {
          '.webp': 'image/webp',
          '.webm': 'video/webm',
          '.mp4': 'video/mp4',
          '.mp3': 'audio/mpeg',
          '.wav': 'audio/wav',
          '.m4a': 'audio/mp4',
          '.ogg': 'audio/ogg',
        };
        const contentType = mimeMap[ext] || 'application/octet-stream';

        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('X-Content-Type-Options', 'nosniff');

        const range = req.headers.range;
        if (range && (folder === 'videos' || folder === 'audio')) {
          const match = /bytes=(\d*)-(\d*)/.exec(range);
          if (match) {
            const start = match[1] ? parseInt(match[1], 10) : 0;
            const end = match[2] ? parseInt(match[2], 10) : stat.size - 1;
            if (start >= stat.size || end >= stat.size || start > end) {
              res.statusCode = 416;
              res.setHeader('Content-Range', `bytes */${stat.size}`);
              return res.end();
            }
            res.statusCode = 206;
            res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
            res.setHeader('Content-Length', String(end - start + 1));
            return fs.createReadStream(targetPath, { start, end }).pipe(res);
          }
        }

        res.statusCode = 200;
        res.setHeader('Content-Length', String(stat.size));
        return fs.createReadStream(targetPath).pipe(res);
      }

      /* 2. PROTECTED ADMIN MEDIA UPLOADS (Direct + Chunked Nginx-Safe Upload) */
      if (req.method === 'POST' && pathname === '/api/cdn/upload-chunk') {
        if (!getAuthenticatedSession(req)) {
          return sendJson(res, 401, { error: 'Yetkisiz işlem.' });
        }
        const uploadId = String(req.headers['x-upload-id'] || '').replace(/[^a-zA-Z0-9_-]/g, '');
        const chunkIndex = Number(req.headers['x-chunk-index'] || 0);
        const totalChunks = Number(req.headers['x-total-chunks'] || 1);
        const mediaKind = String(req.headers['x-media-kind'] || 'video');
        if (!uploadId || totalChunks < 1 || totalChunks > 300) {
          return sendJson(res, 400, { error: 'Geçersiz parça bilgisi.' });
        }

        const chunkBuf = await readRawBody(req, 900 * 1024);
        const tempFile = path.join(tmpChunksDir, `${uploadId}.part`);
        if (chunkIndex === 0 && fs.existsSync(tempFile)) {
          fs.unlinkSync(tempFile);
        }
        fs.appendFileSync(tempFile, chunkBuf);

        const currentStat = fs.statSync(tempFile);
        if (currentStat.size > MAX_MEDIA_BYTES) {
          fs.unlinkSync(tempFile);
          return sendJson(res, 413, { error: 'Dosya boyutu izin verilen sınırı aştı.' });
        }

        if (chunkIndex + 1 < totalChunks) {
          return sendJson(res, 200, { ok: true, receivedChunk: chunkIndex });
        }

        // Final chunk arrived — process complete file
        const fullBuf = fs.readFileSync(tempFile);
        fs.unlinkSync(tempFile);

        const origName = decodeURIComponent(String(req.headers['x-file-name'] || 'medya'));
        const origBytesHeader = Number(req.headers['x-original-bytes']) || fullBuf.length;
        const mimeHeader = String(req.headers['x-media-mime'] || '').toLowerCase();

        if (mediaKind === 'image') {
          const converted = await sharp(fullBuf)
            .rotate()
            .resize({ width: 1280, height: 720, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 80, effort: 5, smartSubsample: true })
            .toBuffer({ resolveWithObject: true });

          const filename = `${safeSlug(origName)}-${Date.now()}.webp`;
          fs.writeFileSync(path.join(imagesDir, filename), converted.data);
          const item = {
            id: `img-${Date.now()}`,
            type: 'image',
            url: `/cdn/images/${filename}`,
            originalBytes: origBytesHeader,
            cdnBytes: converted.info.size,
            format: 'webp',
            createdAt: new Date().toISOString(),
          };
          appendManifestItem(item);
          return sendJson(res, 200, item);
        }

        const isVideo = mediaKind !== 'audio';
        let ext = isVideo ? '.webm' : '.mp3';
        if (isVideo) {
          ext =
            mimeHeader.includes('mp4') || origName.toLowerCase().endsWith('.mp4')
              ? '.mp4'
              : '.webm';
        } else if (mimeHeader.includes('wav') || origName.toLowerCase().endsWith('.wav')) {
          ext = '.wav';
        } else if (mimeHeader.includes('ogg') || origName.toLowerCase().endsWith('.ogg')) {
          ext = '.ogg';
        } else if (mimeHeader.includes('mp4') || origName.toLowerCase().endsWith('.m4a')) {
          ext = '.m4a';
        }

        const folder = isVideo ? 'videos' : 'audio';
        const filename = `${safeSlug(origName)}-${Date.now()}${ext}`;
        const outDir = isVideo ? videosDir : audioDir;
        fs.writeFileSync(path.join(outDir, filename), fullBuf);

        const item = {
          id: `med-${Date.now()}`,
          type: isVideo ? 'video' : 'audio',
          url: `/cdn/${folder}/${filename}`,
          originalBytes: origBytesHeader,
          cdnBytes: fullBuf.length,
          format: ext.slice(1),
          createdAt: new Date().toISOString(),
        };
        appendManifestItem(item);
        return sendJson(res, 200, item);
      }

      if (req.method === 'POST' && pathname === '/api/cdn/upload-image') {
        if (!getAuthenticatedSession(req)) {
          return sendJson(res, 401, { error: 'Yetkisiz işlem.' });
        }
        const rawBuf = await readRawBody(req, MAX_IMAGE_BYTES);
        if (!rawBuf.length) {
          return sendJson(res, 400, { error: 'Boş görsel verisi.' });
        }

        const origName = decodeURIComponent(String(req.headers['x-file-name'] || 'gorsel'));
        const origBytesHeader = Number(req.headers['x-original-bytes']) || rawBuf.length;

        const converted = await sharp(rawBuf)
          .rotate()
          .resize({
            width: 1280,
            height: 720,
            fit: 'inside',
            withoutEnlargement: true,
          })
          .webp({
            quality: 80,
            effort: 5,
            smartSubsample: true,
          })
          .toBuffer({ resolveWithObject: true });

        const filename = `${safeSlug(origName)}-${Date.now()}.webp`;
        fs.writeFileSync(path.join(imagesDir, filename), converted.data);

        const item = {
          id: `img-${Date.now()}`,
          type: 'image',
          url: `/cdn/images/${filename}`,
          originalBytes: origBytesHeader,
          cdnBytes: converted.info.size,
          format: 'webp',
          createdAt: new Date().toISOString(),
        };
        appendManifestItem(item);
        return sendJson(res, 200, item);
      }

      if (
        req.method === 'POST' &&
        (pathname === '/api/cdn/upload-video' || pathname === '/api/cdn/upload-audio')
      ) {
        if (!getAuthenticatedSession(req)) {
          return sendJson(res, 401, { error: 'Yetkisiz işlem.' });
        }
        const isVideo = pathname.endsWith('upload-video');
        const rawBuf = await readRawBody(req, MAX_MEDIA_BYTES);
        if (!rawBuf.length) {
          return sendJson(res, 400, { error: 'Boş medya dosyası.' });
        }

        const origName = decodeURIComponent(String(req.headers['x-file-name'] || 'medya'));
        const origBytesHeader = Number(req.headers['x-original-bytes']) || rawBuf.length;
        const mimeHeader = String(req.headers['content-type'] || '').toLowerCase();

        let ext = isVideo ? '.webm' : '.mp3';
        if (isVideo) {
          ext =
            mimeHeader.includes('mp4') || origName.toLowerCase().endsWith('.mp4')
              ? '.mp4'
              : '.webm';
        } else if (mimeHeader.includes('wav') || origName.toLowerCase().endsWith('.wav')) {
          ext = '.wav';
        } else if (mimeHeader.includes('ogg') || origName.toLowerCase().endsWith('.ogg')) {
          ext = '.ogg';
        } else if (mimeHeader.includes('mp4') || origName.toLowerCase().endsWith('.m4a')) {
          ext = '.m4a';
        }

        const folder = isVideo ? 'videos' : 'audio';
        const filename = `${safeSlug(origName)}-${Date.now()}${ext}`;

        const bunnyZone = String(process.env.BUNNY_STORAGE_ZONE || '').trim();
        const bunnyKey = String(process.env.BUNNY_ACCESS_KEY || '').trim();
        const bunnyPullUrl = String(process.env.BUNNY_PULL_URL || '')
          .trim()
          .replace(/\/+$/, '');

        let finalCdnUrl = `/cdn/${folder}/${filename}`;
        if (bunnyZone && bunnyKey && bunnyPullUrl.startsWith('https://')) {
          const bunnyRes = await fetch(
            `https://storage.bunnycdn.com/${encodeURIComponent(bunnyZone)}/${folder}/${filename}`,
            {
              method: 'PUT',
              headers: {
                AccessKey: bunnyKey,
                'Content-Type': 'application/octet-stream',
              },
              body: rawBuf,
            }
          );
          if (!bunnyRes.ok) {
            return sendJson(res, 502, { error: ' Medya sunucusuna aktarılamadı.' });
          }
          finalCdnUrl = `${bunnyPullUrl}/${folder}/${filename}`;
        } else {
          const outDir = isVideo ? videosDir : audioDir;
          fs.writeFileSync(path.join(outDir, filename), rawBuf);
        }

        const item = {
          id: `med-${Date.now()}`,
          type: isVideo ? 'video' : 'audio',
          url: finalCdnUrl,
          originalBytes: origBytesHeader,
          cdnBytes: rawBuf.length,
          format: ext.slice(1),
          createdAt: new Date().toISOString(),
        };
        appendManifestItem(item);
        return sendJson(res, 200, item);
      }

      /* 3. STATE SYNC (Public GET, Authenticated Admin POST) */
      if (pathname === '/api/state') {
        if (req.method === 'GET') {
          if (fs.existsSync(statePath)) {
            const raw = fs.readFileSync(statePath, 'utf8');
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            return res.end(raw);
          }
          return sendJson(res, 200, { empty: true });
        }

        if (req.method === 'POST') {
          if (!getAuthenticatedSession(req)) {
            return sendJson(res, 401, { error: 'Değişiklikleri kaydetmek için yönetici girişi gereklidir.' });
          }
          const rawBuf = await readRawBody(req, 2 * 1024 * 1024);
          const parsed = JSON.parse(rawBuf.toString('utf8'));
          if (!parsed || !Array.isArray(parsed.guides)) {
            return sendJson(res, 400, { error: 'Geçersiz veri formatı.' });
          }
          fs.writeFileSync(
            statePath,
            JSON.stringify({ guides: parsed.guides, alerts: parsed.alerts || [] }, null, 2),
            'utf8'
          );
          return sendJson(res, 200, { ok: true });
        }
      }

      return next();
    } catch (err) {
      return sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Sunucu hatası.',
      });
    }
  };
}
