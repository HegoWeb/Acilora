import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpegStatic from 'ffmpeg-static';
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

/**
 * Persistent storage that survives Forge zero-downtime releases.
 * Forge deploys every commit into /home/forge/<site>/releases/<id>/, so a storage folder
 * inside the release is wiped on each deploy. We keep data one level above the releases folder.
 */
export function resolveStorageRoot(projectRoot) {
  if (process.env.ACILORA_STORAGE_DIR) {
    return path.resolve(process.env.ACILORA_STORAGE_DIR);
  }
  let realRoot = projectRoot;
  try {
    realRoot = fs.realpathSync(projectRoot);
  } catch {
    // Keep unresolved path
  }
  const parent = path.dirname(realRoot);
  if (path.basename(parent) === 'releases') {
    return path.join(path.dirname(parent), 'acilora-data');
  }
  if (path.basename(realRoot) === 'current') {
    return path.join(path.dirname(realRoot), 'acilora-data');
  }
  return path.join(realRoot, 'storage');
}

function migrateLegacyStorage(legacyRoot, storageRoot) {
  if (legacyRoot === storageRoot) return;
  const marker = path.join(storageRoot, '.migrated');
  if (fs.existsSync(marker)) return;

  // Collect the current release's storage plus older Forge releases (newest first),
  // so media and settings saved before this fix are not lost.
  const sources = [];
  if (fs.existsSync(legacyRoot)) sources.push(legacyRoot);
  try {
    const releaseDir = path.dirname(path.dirname(fs.realpathSync(legacyRoot)));
    if (path.basename(releaseDir) === 'releases') {
      fs.readdirSync(releaseDir)
        .map((name) => path.join(releaseDir, name, 'storage'))
        .filter((p) => p !== legacyRoot && fs.existsSync(p))
        .map((p) => ({ p, t: fs.statSync(p).mtimeMs }))
        .sort((a, b) => b.t - a.t)
        .forEach(({ p }) => sources.push(p));
    }
  } catch {
    // Not a Forge release layout
  }

  try {
    fs.mkdirSync(storageRoot, { recursive: true });
    for (const src of sources) {
      fs.cpSync(src, storageRoot, { recursive: true, force: false, errorOnExist: false });
    }
    fs.writeFileSync(marker, new Date().toISOString(), 'utf8');
  } catch {
    // Migration is best-effort
  }
}

function base64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function createAciloraCdnMiddleware(projectRoot) {
  const storageRoot = resolveStorageRoot(projectRoot);
  migrateLegacyStorage(path.resolve(projectRoot, 'storage'), storageRoot);
  const cdnRoot = path.join(storageRoot, 'cdn');
  const imagesDir = path.join(cdnRoot, 'images');
  const videosDir = path.join(cdnRoot, 'videos');
  const audioDir = path.join(cdnRoot, 'audio');
  const tmpChunksDir = path.join(storageRoot, 'tmp-chunks');
  const manifestPath = path.join(storageRoot, 'cdn-manifest.json');
  const statePath = path.join(storageRoot, 'platform-state-v5.json');
  const adminAccountPath = path.join(storageRoot, 'admin-account.json');
  const sessionSecretPath = path.join(storageRoot, 'session-secret.key');
  const loginAttemptsPath = path.join(storageRoot, 'login-attempts.json');
  const analyticsPath = path.join(storageRoot, 'analytics-v1.json');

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

  /*
   * Stateless signed sessions (HMAC-SHA256).
   * Sessions no longer live in process memory, so they survive deploys, PM2 restarts
   * and multiple server processes. The secret is shared through the persistent storage folder.
   */
  const loadSessionSecret = () => {
    if (process.env.ACILORA_SESSION_SECRET) return process.env.ACILORA_SESSION_SECRET;
    try {
      fs.writeFileSync(sessionSecretPath, crypto.randomBytes(48).toString('hex'), {
        encoding: 'utf8',
        flag: 'wx',
        mode: 0o600,
      });
    } catch {
      // Already exists (created earlier or by a sibling process)
    }
    return fs.readFileSync(sessionSecretPath, 'utf8').trim();
  };
  const sessionSecret = loadSessionSecret();

  const passwordVersion = (account) =>
    crypto.createHash('sha256').update(String(account.passwordHash || '')).digest('hex').slice(0, 16);

  const signToken = (payloadObj) => {
    const payload = base64url(JSON.stringify(payloadObj));
    const sig = base64url(crypto.createHmac('sha256', sessionSecret).update(payload).digest());
    return `${payload}.${sig}`;
  };

  const issueSessionCookie = (res, req, account, remember) => {
    const isHttps =
      String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https' ||
      Boolean(req.socket?.encrypted);
    const maxAgeSec = remember ? 60 * 60 * 24 * 14 : 60 * 60 * 12;
    const token = signToken({
      e: account.email.toLowerCase(),
      v: passwordVersion(account),
      x: Date.now() + maxAgeSec * 1000,
      r: remember ? 1 : 0,
    });
    const cookieParts = [
      `${SESSION_COOKIE_NAME}=${token}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      isHttps ? 'Secure' : '',
      remember ? `Max-Age=${maxAgeSec}` : '',
    ].filter(Boolean);
    res.setHeader('Set-Cookie', cookieParts.join('; '));
  };

  const createEmptyAnalytics = () => ({
    totals: {
      homeViews: 0,
      guideViews: 0,
      nfcScans: 0,
      voiceCommands: 0,
      blindModeHits: 0,
    },
    bySlug: {},
    byLang: { tr: 0, en: 0, ar: 0 },
    byDay: {},
  });

  const readAnalytics = () => {
    try {
      if (fs.existsSync(analyticsPath)) {
        const raw = JSON.parse(fs.readFileSync(analyticsPath, 'utf8'));
        const base = createEmptyAnalytics();
        return {
          totals: { ...base.totals, ...(raw.totals || {}) },
          bySlug: raw.bySlug && typeof raw.bySlug === 'object' ? raw.bySlug : {},
          byLang: { ...base.byLang, ...(raw.byLang || {}) },
          byDay: raw.byDay && typeof raw.byDay === 'object' ? raw.byDay : {},
        };
      }
    } catch {
      // Recreate cleanly below
    }
    return createEmptyAnalytics();
  };

  const writeAnalytics = (data) => {
    const tmp = `${analyticsPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, analyticsPath);
  };

  const readLoginAttempts = () => {
    const now = Date.now();
    try {
      if (fs.existsSync(loginAttemptsPath)) {
        const parsed = JSON.parse(fs.readFileSync(loginAttemptsPath, 'utf8'));
        const cleaned = {};
        for (const [k, v] of Object.entries(parsed || {})) {
          if (v && typeof v.resetAt === 'number' && v.resetAt > now) {
            cleaned[k] = { count: Number(v.count) || 0, resetAt: v.resetAt };
          }
        }
        return cleaned;
      }
    } catch {
      // Ignore corrupt attempts cache
    }
    return {};
  };

  const writeLoginAttempts = (attemptsObj) => {
    try {
      const tmp = `${loginAttemptsPath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(attemptsObj), 'utf8');
      fs.renameSync(tmp, loginAttemptsPath);
    } catch {
      // Best-effort persistence
    }
  };

  const isSameOriginRequest = (req) => {
    const origin = req.headers.origin;
    if (!origin) return true;
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    if (!expectedHost) return true;
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === expectedHost;
    } catch {
      return false;
    }
  };

  const resolveFfmpegBin = () => {
    if (ffmpegStatic && fs.existsSync(ffmpegStatic)) {
      try {
        fs.chmodSync(ffmpegStatic, 0o755);
      } catch {
        // Ignore chmod errors on Windows
      }
      return ffmpegStatic;
    }
    return 'ffmpeg';
  };

  const isFaststartIosMp4 = (buf) => {
    if (!buf || buf.length < 32 || buf.length > 18 * 1024 * 1024) return false;
    if (buf.subarray(4, 8).toString('latin1') !== 'ftyp') return false;
    const head = buf.subarray(0, Math.min(buf.length, 131072)).toString('latin1');
    const hasMoov = head.includes('moov');
    const hasH264 = head.includes('avc1');
    const hasIncompatible =
      head.includes('hev1') ||
      head.includes('hvc1') ||
      head.includes('vp09') ||
      head.includes('av01');
    return hasMoov && hasH264 && !hasIncompatible;
  };

  const transcodeFileToIosMp4 = (inputPath, outputPath) =>
    new Promise((resolve, reject) => {
      const bin = resolveFfmpegBin();
      const args = [
        '-y',
        '-i',
        inputPath,
        '-vf',
        "scale='min(720,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:ceil(ih/2)*2",
        '-c:v',
        'libx264',
        '-preset',
        'superfast',
        '-crf',
        '24',
        '-pix_fmt',
        'yuv420p',
        '-profile:v',
        'main',
        '-level',
        '4.0',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-ar',
        '44100',
        '-ac',
        '2',
        '-movflags',
        '+faststart',
        outputPath,
      ];
      execFile(bin, args, { timeout: 60000, maxBuffer: 8 * 1024 * 1024 }, (err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve();
      });
    });

  const processUploadedVideoBuffer = async (rawBuf, origName) => {
    const baseName = `${safeSlug(origName)}-${Date.now()}`;
    const filename = `${baseName}.mp4`;
    const outPath = path.join(videosDir, filename);

    if (isFaststartIosMp4(rawBuf)) {
      fs.writeFileSync(outPath, rawBuf);
      return { filename, outPath, size: rawBuf.length, format: 'mp4' };
    }

    const rawExt = path.extname(String(origName || '')).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
    const tempIn = path.join(tmpChunksDir, `${baseName}-in${rawExt}`);
    const tempOut = path.join(tmpChunksDir, `${baseName}-out.mp4`);
    fs.writeFileSync(tempIn, rawBuf);

    try {
      await transcodeFileToIosMp4(tempIn, tempOut);
      if (fs.existsSync(tempOut) && fs.statSync(tempOut).size > 1024) {
        fs.renameSync(tempOut, outPath);
        return { filename, outPath, size: fs.statSync(outPath).size, format: 'mp4' };
      }
    } catch (err) {
      console.error('[Acilora] FFmpeg transcode fallback:', err?.message || err);
    } finally {
      try {
        if (fs.existsSync(tempIn)) fs.unlinkSync(tempIn);
      } catch {
        // Ignore cleanup error
      }
      try {
        if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut);
      } catch {
        // Ignore cleanup error
      }
    }

    // Fallback: save original bytes if ffmpeg is unavailable
    const fallbackExt =
      ['.mp4', '.webm', '.mov', '.m4v'].includes(rawExt) ? rawExt : '.mp4';
    const fallbackName = `${baseName}${fallbackExt}`;
    const fallbackPath = path.join(videosDir, fallbackName);
    fs.writeFileSync(fallbackPath, rawBuf);
    return {
      filename: fallbackName,
      outPath: fallbackPath,
      size: rawBuf.length,
      format: fallbackExt.slice(1),
    };
  };

  let webmMigrationRunning = false;
  const migrateExistingWebmVideos = async () => {
    if (webmMigrationRunning) return;
    webmMigrationRunning = true;
    try {
      if (!fs.existsSync(videosDir)) return;
      const files = fs.readdirSync(videosDir);
      const convertedMap = new Map();

      for (const file of files) {
        if (!/\.(webm|mov)$/i.test(file)) continue;
        const base = file.replace(/\.(webm|mov)$/i, '');
        const srcPath = path.join(videosDir, file);
        const mp4Name = `${base}.mp4`;
        const mp4Path = path.join(videosDir, mp4Name);

        if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 1024) {
          convertedMap.set(`/cdn/videos/${file}`, `/cdn/videos/${mp4Name}`);
          continue;
        }

        const partPath = path.join(tmpChunksDir, `${base}.part.mp4`);
        try {
          console.log(`[Acilora] Converting legacy mobile video to iOS MP4: ${file}`);
          await transcodeFileToIosMp4(srcPath, partPath);
          if (fs.existsSync(partPath) && fs.statSync(partPath).size > 1024) {
            fs.renameSync(partPath, mp4Path);
            convertedMap.set(`/cdn/videos/${file}`, `/cdn/videos/${mp4Name}`);
            console.log(`[Acilora] Converted successfully: ${mp4Name}`);
          }
        } catch (err) {
          console.error(`[Acilora] Failed to convert ${file}:`, err?.message || err);
        } finally {
          try {
            if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
          } catch {
            // Ignore cleanup error
          }
        }
      }

      if (convertedMap.size > 0 && fs.existsSync(statePath)) {
        const rawState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
        if (rawState && Array.isArray(rawState.guides)) {
          let changed = false;
          rawState.guides = rawState.guides.map((g) => {
            if (g && typeof g.videoUrl === 'string') {
              const cleanUrl = g.videoUrl.split('?')[0].split('#')[0];
              if (convertedMap.has(cleanUrl)) {
                changed = true;
                return { ...g, videoUrl: convertedMap.get(cleanUrl) };
              }
            }
            return g;
          });
          if (changed) {
            const tmpState = `${statePath}.${process.pid}.mig.tmp`;
            fs.writeFileSync(tmpState, JSON.stringify(rawState, null, 2), 'utf8');
            fs.renameSync(tmpState, statePath);
            console.log('[Acilora] Updated platform-state-v5.json with iOS MP4 URLs.');
          }
        }
      }
    } catch (err) {
      console.error('[Acilora] WebM migration error:', err?.message || err);
    } finally {
      webmMigrationRunning = false;
    }
  };

  setTimeout(() => {
    migrateExistingWebmVideos().catch(() => {});
  }, 1200).unref?.();

  const cleanupOrphanCdnMedia = (stateObj, minAgeMs = 10 * 60 * 1000) => {
    const referenced = new Set();
    const guides = Array.isArray(stateObj?.guides) ? stateObj.guides : [];
    const collect = (rawUrl) => {
      if (typeof rawUrl !== 'string') return;
      const cleanUrl = rawUrl.split('?')[0].split('#')[0];
      const match = /^\/cdn\/(images|videos|audio)\/([^/]+)$/.exec(cleanUrl);
      if (match) {
        referenced.add(`${match[1]}/${path.basename(match[2])}`);
      }
    };
    for (const g of guides) {
      if (!g || typeof g !== 'object') continue;
      collect(g.imageUrl);
      collect(g.videoUrl);
      collect(g.audioUrl);
      if (Array.isArray(g.videoSlides)) {
        for (const slide of g.videoSlides) {
          if (slide && typeof slide === 'object') collect(slide.imageUrl);
        }
      }
    }

    const cutoff = Date.now() - minAgeMs;
    let removedCount = 0;
    let freedBytes = 0;
    const dirEntries = [
      ['images', imagesDir],
      ['videos', videosDir],
      ['audio', audioDir],
    ];
    for (const [folder, dirPath] of dirEntries) {
      if (!fs.existsSync(dirPath)) continue;
      for (const file of fs.readdirSync(dirPath)) {
        const key = `${folder}/${file}`;
        if (referenced.has(key)) continue;
        const fullPath = path.join(dirPath, file);
        try {
          const st = fs.statSync(fullPath);
          if (st.isFile() && st.mtimeMs < cutoff) {
            fs.unlinkSync(fullPath);
            removedCount += 1;
            freedBytes += st.size;
          }
        } catch {
          // Skip locked/missing files
        }
      }
    }
    return { removedCount, freedBytes };
  };

  const analyticsIpHits = new Map();

  const getAuthenticatedSession = (req) => {
    const cookies = parseCookies(req.headers.cookie || '');
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    const expected = base64url(crypto.createHmac('sha256', sessionSecret).update(payload).digest());
    const sigBuf = Buffer.from(sig || '');
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    let data;
    try {
      data = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    } catch {
      return null;
    }
    if (!data || typeof data.x !== 'number' || Date.now() > data.x) return null;
    const account = ensureAdminAccount();
    if (String(data.e) !== account.email.toLowerCase()) return null;
    if (String(data.v) !== passwordVersion(account)) return null;
    return {
      email: account.email,
      name: account.name,
      role: account.role,
      remember: Boolean(data.r),
      expiresAt: data.x,
    };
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
        const account = ensureAdminAccount();
        return sendJson(res, 200, {
          authenticated: true,
          user: {
            email: sess.email,
            name: sess.name,
            role: sess.role,
            usingDefaultPassword: verifyPassword('Acilora!2026', account.passwordHash),
          },
        });
      }

      if (pathname === '/api/auth/login' && req.method === 'POST') {
        const forwardedIp = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
        const clientIp = forwardedIp || String(req.socket?.remoteAddress || 'local');
        const now = Date.now();
        const attempts = readLoginAttempts();
        const attemptInfo = attempts[clientIp] || { count: 0, resetAt: now + 60_000 };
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
          attempts[clientIp] = attemptInfo;
          writeLoginAttempts(attempts);
          return sendJson(res, 401, {
            error: 'Kurumsal e-posta adresi veya parola hatalı.',
          });
        }

        delete attempts[clientIp];
        writeLoginAttempts(attempts);
        issueSessionCookie(res, req, account, remember);

        return sendJson(res, 200, {
          authenticated: true,
          user: {
            email: account.email,
            name: account.name,
            role: account.role,
            usingDefaultPassword: verifyPassword('Acilora!2026', account.passwordHash),
          },
        });
      }

      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        res.setHeader(
          'Set-Cookie',
          `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
        );
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/auth/change-password' && req.method === 'POST') {
        if (!isSameOriginRequest(req)) {
          return sendJson(res, 403, { error: 'Geçersiz kaynak isteği.' });
        }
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
        // Old tokens are invalidated by the new password version; issue a fresh one
        issueSessionCookie(res, req, updated, sess.remember);

        return sendJson(res, 200, {
          ok: true,
          user: { email: updated.email, name: updated.name, role: updated.role },
        });
      }

      /* 1. PUBLIC CDN STREAMING (/cdn/*) */
      if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith('/cdn/')) {
        const rel = pathname.slice('/cdn/'.length);
        const parts = rel.split('/').filter(Boolean);
        if (parts.length !== 2) {
          return sendJson(res, 404, { error: 'Medya bulunamadı.' });
        }
        const [folder, rawFile] = parts;
        if (!['images', 'videos', 'audio'].includes(folder)) {
          return sendJson(res, 403, { error: 'Geçersiz dizin.' });
        }

        let cleanFile = path.basename(rawFile);
        let targetPath = path.resolve(cdnRoot, folder, cleanFile);
        // Transparently serve converted iOS MP4 when clients request legacy .webm / .mov URLs
        if (folder === 'videos' && /\.(webm|mov)$/i.test(cleanFile)) {
          const siblingFile = cleanFile.replace(/\.(webm|mov)$/i, '.mp4');
          const siblingPath = path.resolve(cdnRoot, 'videos', siblingFile);
          if (siblingPath.startsWith(cdnRoot) && fs.existsSync(siblingPath)) {
            cleanFile = siblingFile;
            targetPath = siblingPath;
          }
        }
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

        if (req.method === 'HEAD') {
          res.statusCode = 200;
          res.setHeader('Content-Length', String(stat.size));
          return res.end();
        }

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
        if (!isSameOriginRequest(req)) {
          return sendJson(res, 403, { error: 'Geçersiz kaynak isteği.' });
        }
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
        if (isVideo) {
          const processed = await processUploadedVideoBuffer(fullBuf, origName);
          const item = {
            id: `med-${Date.now()}`,
            type: 'video',
            url: `/cdn/videos/${processed.filename}`,
            originalBytes: origBytesHeader,
            cdnBytes: processed.size,
            format: processed.format,
            createdAt: new Date().toISOString(),
          };
          appendManifestItem(item);
          return sendJson(res, 200, item);
        }

        let ext = '.mp3';
        if (mimeHeader.includes('wav') || origName.toLowerCase().endsWith('.wav')) {
          ext = '.wav';
        } else if (mimeHeader.includes('ogg') || origName.toLowerCase().endsWith('.ogg')) {
          ext = '.ogg';
        } else if (mimeHeader.includes('mp4') || origName.toLowerCase().endsWith('.m4a')) {
          ext = '.m4a';
        }

        const filename = `${safeSlug(origName)}-${Date.now()}${ext}`;
        fs.writeFileSync(path.join(audioDir, filename), fullBuf);

        const item = {
          id: `med-${Date.now()}`,
          type: 'audio',
          url: `/cdn/audio/${filename}`,
          originalBytes: origBytesHeader,
          cdnBytes: fullBuf.length,
          format: ext.slice(1),
          createdAt: new Date().toISOString(),
        };
        appendManifestItem(item);
        return sendJson(res, 200, item);
      }

      if (req.method === 'POST' && pathname === '/api/cdn/upload-image') {
        if (!isSameOriginRequest(req)) {
          return sendJson(res, 403, { error: 'Geçersiz kaynak isteği.' });
        }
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
        if (!isSameOriginRequest(req)) {
          return sendJson(res, 403, { error: 'Geçersiz kaynak isteği.' });
        }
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

        if (isVideo && !(bunnyZone && bunnyKey && bunnyPullUrl.startsWith('https://'))) {
          const processed = await processUploadedVideoBuffer(rawBuf, origName);
          const item = {
            id: `med-${Date.now()}`,
            type: 'video',
            url: `/cdn/videos/${processed.filename}`,
            originalBytes: origBytesHeader,
            cdnBytes: processed.size,
            format: processed.format,
            createdAt: new Date().toISOString(),
          };
          appendManifestItem(item);
          return sendJson(res, 200, item);
        }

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
          if (!isSameOriginRequest(req)) {
            return sendJson(res, 403, { error: 'Geçersiz kaynak isteği.' });
          }
          if (!getAuthenticatedSession(req)) {
            return sendJson(res, 401, { error: 'Değişiklikleri kaydetmek için yönetici girişi gereklidir.' });
          }
          const rawBuf = await readRawBody(req, 4 * 1024 * 1024);
          const parsed = JSON.parse(rawBuf.toString('utf8'));
          if (!parsed || !Array.isArray(parsed.guides)) {
            return sendJson(res, 400, { error: 'Geçersiz veri formatı.' });
          }
          const categories = Array.isArray(parsed.categories)
            ? parsed.categories
                .filter((c) => c && typeof c.key === 'string' && typeof c.title === 'string')
                .map((c) => ({
                  key: c.key.slice(0, 64).replace(/[^a-z0-9-]/g, ''),
                  title: c.title.slice(0, 80).trim(),
                }))
                .filter((c) => c.key && c.title)
                .slice(0, 50)
            : undefined;
          const nextStatePayload = {
            guides: parsed.guides,
            alerts: parsed.alerts || [],
            ...(categories ? { categories } : {}),
          };
          const tmpPath = `${statePath}.${process.pid}.tmp`;
          fs.writeFileSync(tmpPath, JSON.stringify(nextStatePayload, null, 2), 'utf8');
          fs.renameSync(tmpPath, statePath);
          try {
            cleanupOrphanCdnMedia(nextStatePayload, 10 * 60 * 1000);
          } catch {
            // Cleanup is best-effort
          }
          return sendJson(res, 200, { ok: true });
        }
      }

      /* 4. ANONYMOUS KVKK-SAFE USAGE ANALYTICS (Zero PII) */
      if (pathname === '/api/analytics/hit' && req.method === 'POST') {
        const forwardedIp = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
        const clientIp = forwardedIp || String(req.socket?.remoteAddress || 'local');
        const now = Date.now();
        const rl = analyticsIpHits.get(clientIp) || { count: 0, resetAt: now + 60_000 };
        if (now > rl.resetAt) {
          rl.count = 0;
          rl.resetAt = now + 60_000;
        }
        rl.count += 1;
        analyticsIpHits.set(clientIp, rl);
        if (rl.count > 60) {
          return sendJson(res, 429, { error: 'Çok fazla istek.' });
        }

        const rawBuf = await readRawBody(req, 4096);
        let body = {};
        try {
          body = JSON.parse(rawBuf.toString('utf8') || '{}');
        } catch {
          return sendJson(res, 400, { error: 'Geçersiz istek.' });
        }

        const hitType = String(body.type || '');
        if (!['home', 'guide', 'nfc', 'voice', 'blind'].includes(hitType)) {
          return sendJson(res, 400, { error: 'Geçersiz olay türü.' });
        }

        const analytics = readAnalytics();
        if (hitType === 'home') analytics.totals.homeViews += 1;
        else if (hitType === 'guide') analytics.totals.guideViews += 1;
        else if (hitType === 'nfc') analytics.totals.nfcScans += 1;
        else if (hitType === 'voice') analytics.totals.voiceCommands += 1;
        else if (hitType === 'blind') analytics.totals.blindModeHits += 1;

        const lang = String(body.lang || '');
        if (['tr', 'en', 'ar'].includes(lang) && (hitType === 'home' || hitType === 'guide')) {
          analytics.byLang[lang] = (analytics.byLang[lang] || 0) + 1;
        }

        const rawSlug = typeof body.slug === 'string' ? body.slug.trim() : '';
        if (rawSlug && /^[a-z0-9-]{1,80}$/.test(rawSlug) && (hitType === 'guide' || hitType === 'nfc')) {
          analytics.bySlug[rawSlug] = (analytics.bySlug[rawSlug] || 0) + 1;
        }

        const dayKey = new Date().toISOString().slice(0, 10);
        analytics.byDay[dayKey] = (analytics.byDay[dayKey] || 0) + 1;
        const sortedDays = Object.keys(analytics.byDay).sort();
        if (sortedDays.length > 30) {
          for (const oldDay of sortedDays.slice(0, sortedDays.length - 30)) {
            delete analytics.byDay[oldDay];
          }
        }

        writeAnalytics(analytics);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/analytics' && req.method === 'GET') {
        if (!getAuthenticatedSession(req)) {
          return sendJson(res, 401, { error: 'Yetkisiz işlem.' });
        }
        return sendJson(res, 200, readAnalytics());
      }

      if (pathname === '/api/admin/analytics/reset' && req.method === 'POST') {
        if (!isSameOriginRequest(req)) {
          return sendJson(res, 403, { error: 'Geçersiz kaynak isteği.' });
        }
        if (!getAuthenticatedSession(req)) {
          return sendJson(res, 401, { error: 'Yetkisiz işlem.' });
        }
        const empty = createEmptyAnalytics();
        writeAnalytics(empty);
        return sendJson(res, 200, { ok: true, analytics: empty });
      }

      /* 5. ADMIN BACKUP & ORPHAN MEDIA CLEANUP */
      if (pathname === '/api/admin/backup' && req.method === 'GET') {
        if (!getAuthenticatedSession(req)) {
          return sendJson(res, 401, { error: 'Yetkisiz işlem.' });
        }
        let saved = { guides: [], alerts: [], categories: [] };
        if (fs.existsSync(statePath)) {
          try {
            saved = JSON.parse(fs.readFileSync(statePath, 'utf8'));
          } catch {
            // Keep fallback empty arrays
          }
        }
        const payload = JSON.stringify(
          {
            version: 1,
            exportedAt: new Date().toISOString(),
            guides: Array.isArray(saved.guides) ? saved.guides : [],
            alerts: Array.isArray(saved.alerts) ? saved.alerts : [],
            categories: Array.isArray(saved.categories) ? saved.categories : [],
          },
          null,
          2
        );
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="acilora-yedek.json"');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.end(payload);
      }

      if (pathname === '/api/admin/cleanup-media' && req.method === 'POST') {
        if (!isSameOriginRequest(req)) {
          return sendJson(res, 403, { error: 'Geçersiz kaynak isteği.' });
        }
        if (!getAuthenticatedSession(req)) {
          return sendJson(res, 401, { error: 'Yetkisiz işlem.' });
        }
        let savedState = { guides: [] };
        if (fs.existsSync(statePath)) {
          try {
            savedState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
          } catch {
            // Skip if missing
          }
        }
        const result = cleanupOrphanCdnMedia(savedState, 60 * 1000);
        return sendJson(res, 200, { ok: true, ...result });
      }

      return next();
    } catch (err) {
      return sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Sunucu hatası.',
      });
    }
  };
}
