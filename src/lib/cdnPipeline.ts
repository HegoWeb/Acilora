/**
 * Silent Background Media Pipeline
 * Automatically converts uploaded images to .webp and compresses uploaded videos
 * before storing/streaming via CDN — completely invisible to hospital admin users.
 */

export interface SilentUploadResult {
  url: string;
}

const ENV_PROVIDER = import.meta.env.VITE_CDN_PROVIDER || 'edge-local';
const ENV_CLD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '';
const ENV_CLD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '';

async function convertImageToWebpBlob(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const maxW = 1280;
      const maxH = 720;
      let w = img.naturalWidth || 1280;
      let h = img.naturalHeight || 720;
      const ratio = Math.min(maxW / w, maxH / h, 1);
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        'image/webp',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('Görsel dosyası okunamadı.'));
    };
    img.src = objUrl;
  });
}

async function compressVideoSilently(
  file: File,
  onProgress?: (msg: string) => void
): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') return file;

  const probe = await new Promise<{ width: number; height: number; duration: number } | null>(
    (resolve) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      const u = URL.createObjectURL(file);
      v.onloadedmetadata = () => {
        URL.revokeObjectURL(u);
        resolve({
          width: v.videoWidth || 1280,
          height: v.videoHeight || 720,
          duration: Number.isFinite(v.duration) ? v.duration : 0,
        });
      };
      v.onerror = () => {
        URL.revokeObjectURL(u);
        resolve(null);
      };
      v.src = u;
    }
  );

  if (!probe || probe.duration <= 0 || probe.duration > 180) {
    return file;
  }

  const currentBitrate = (file.size * 8) / probe.duration;
  const targetBitrate = 950_000;
  const isMp4Source =
    file.type.toLowerCase().includes('mp4') || file.name.toLowerCase().endsWith('.mp4');
  // Preserve already-optimized MP4 uploads directly (chunked upload handles up to 50 MB without breaking AAC audio or duration)
  if (
    (isMp4Source && file.size <= 22 * 1024 * 1024 && probe.height <= 1080) ||
    (currentBitrate <= targetBitrate * 1.35 && probe.height <= 720)
  ) {
    return file;
  }

  const mime = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ].find((m) => MediaRecorder.isTypeSupported(m));

  if (!mime) return file;

  return new Promise<Blob>((resolve) => {
    const srcUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.src = srcUrl;
    video.muted = false;
    // Note: createMediaElementSource redirects audio away from speakers automatically;
    // volume MUST stay 1.0 so the recorded stream retains 100% of the source audio gain.
    video.volume = 1;
    video.playsInline = true;

    const scale = Math.min(1, 720 / Math.max(probe.height, 1));
    const outW = Math.max(2, Math.round((probe.width * scale) / 2) * 2);
    const outH = Math.max(2, Math.round((probe.height * scale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') {
      URL.revokeObjectURL(srcUrl);
      resolve(file);
      return;
    }

    const stream = canvas.captureStream(24);
    let audioCtx: AudioContext | null = null;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        audioCtx = new AudioCtor();
        const srcNode = audioCtx.createMediaElementSource(video);
        const destNode = audioCtx.createMediaStreamDestination();
        srcNode.connect(destNode);
        destNode.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      }
    } catch {
      // Continue silently if video has no audio track
    }

    const chunks: BlobPart[] = [];
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: targetBitrate,
        audioBitsPerSecond: 96_000,
      });
    } catch {
      URL.revokeObjectURL(srcUrl);
      audioCtx?.close().catch(() => {});
      resolve(file);
      return;
    }

    let animId = 0;
    const renderFrame = () => {
      if (!video.paused && !video.ended) {
        ctx.drawImage(video, 0, 0, outW, outH);
        const pct = Math.min(99, Math.round((video.currentTime / probe.duration) * 100));
        onProgress?.(`Video hazırlanıyor (%${pct})...`);
        animId = requestAnimationFrame(renderFrame);
      }
    };

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      cancelAnimationFrame(animId);
      URL.revokeObjectURL(srcUrl);
      audioCtx?.close().catch(() => {});
      const out = new Blob(chunks, { type: 'video/webm' });
      resolve(out.size > 0 && out.size < file.size ? out : file);
    };

    video.onended = () => {
      if (recorder.state !== 'inactive') recorder.stop();
    };
    video.onerror = () => {
      cancelAnimationFrame(animId);
      URL.revokeObjectURL(srcUrl);
      audioCtx?.close().catch(() => {});
      resolve(file);
    };
    video.onplay = () => {
      audioCtx?.resume().catch(() => {});
      if (recorder.state === 'inactive') {
        recorder.start(250);
      }
      renderFrame();
    };
    video.play().catch(() => {
      URL.revokeObjectURL(srcUrl);
      audioCtx?.close().catch(() => {});
      resolve(file);
    });
  });
}

function xhrSend(
  endpoint: string,
  blob: Blob,
  headers: Record<string, string>,
  onPct?: (pct: number) => void
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    Object.entries(headers).forEach(([k, v]) => {
      if (v) xhr.setRequestHeader(k, v);
    });
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onPct) {
        onPct(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status === 401) {
        window.dispatchEvent(new CustomEvent('acilora:session-expired'));
        reject(new Error('Oturum süreniz doldu. Lütfen tekrar giriş yapıp dosyayı yeniden seçin.'));
        return;
      }
      if (xhr.status === 413) {
        reject(new Error('Dosya sunucu sınırını aştı. Lütfen daha küçük bir dosya deneyin.'));
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(String(data.error || 'Dosya yüklenemedi.')));
      } catch {
        reject(new Error('Sunucu yanıtı okunamadı.'));
      }
    };
    xhr.onerror = () => reject(new Error('Bağlantı hatası oluştu.'));
    xhr.send(blob);
  });
}

const CHUNK_SIZE_BYTES = 700 * 1024; // 700 KB per request — bypasses 1 MB reverse-proxy body limits

async function sendMediaNginxSafe(
  directEndpoint: string,
  mediaKind: 'image' | 'video' | 'audio',
  blob: Blob,
  fileName: string,
  originalBytes: number,
  mimeType: string,
  onPct?: (pct: number) => void
): Promise<Record<string, unknown>> {
  if (blob.size <= CHUNK_SIZE_BYTES) {
    return xhrSend(
      directEndpoint,
      blob,
      {
        'Content-Type': mimeType,
        'X-File-Name': encodeURIComponent(fileName),
        'X-Original-Bytes': String(originalBytes),
      },
      onPct
    );
  }

  const totalChunks = Math.ceil(blob.size / CHUNK_SIZE_BYTES);
  const uploadId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  let lastResp: Record<string, unknown> = {};

  for (let idx = 0; idx < totalChunks; idx++) {
    const start = idx * CHUNK_SIZE_BYTES;
    const end = Math.min(blob.size, start + CHUNK_SIZE_BYTES);
    const slice = blob.slice(start, end);

    lastResp = await xhrSend(
      '/api/cdn/upload-chunk',
      slice,
      {
        'Content-Type': 'application/octet-stream',
        'X-Upload-Id': uploadId,
        'X-Chunk-Index': String(idx),
        'X-Total-Chunks': String(totalChunks),
        'X-Media-Kind': mediaKind,
        'X-Media-Mime': mimeType,
        'X-File-Name': encodeURIComponent(fileName),
        'X-Original-Bytes': String(originalBytes),
      },
      (chunkPct) => {
        const overall = Math.round(((idx + chunkPct / 100) / totalChunks) * 100);
        onPct?.(Math.min(100, overall));
      }
    );
  }

  return lastResp;
}
export async function uploadImageSilently(
  file: File,
  onProgress?: (msg: string) => void
): Promise<SilentUploadResult> {
  onProgress?.('Görsel yükleniyor...');
  const webpBlob = await convertImageToWebpBlob(file);

  if (ENV_PROVIDER === 'cloudinary' && ENV_CLD_NAME && ENV_CLD_PRESET) {
    const fd = new FormData();
    fd.append('file', webpBlob, file.name.replace(/\.[^.]+$/, '') + '.webp');
    fd.append('upload_preset', ENV_CLD_PRESET);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(ENV_CLD_NAME)}/image/upload`,
      { method: 'POST', body: fd }
    );
    const data = await res.json();
    if (!res.ok || !data.secure_url) throw new Error('Görsel yüklenemedi.');
    return {
      url: String(data.secure_url).replace('/upload/', '/upload/f_webp,q_auto:eco,w_1280,c_limit/'),
    };
  }

  const resp = await sendMediaNginxSafe(
    '/api/cdn/upload-image',
    'image',
    webpBlob,
    file.name,
    file.size,
    'image/webp'
  );
  return { url: String(resp.url) };
}

export async function uploadVideoSilently(
  file: File,
  onProgress?: (msg: string) => void
): Promise<SilentUploadResult> {
  if (ENV_PROVIDER === 'cloudinary' && ENV_CLD_NAME && ENV_CLD_PRESET) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('upload_preset', ENV_CLD_PRESET);
    const data = await new Promise<Record<string, unknown>>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(
        'POST',
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(ENV_CLD_NAME)}/video/upload`,
        true
      );
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          onProgress?.(`Video yükleniyor (%${Math.round((ev.loaded / ev.total) * 100)})...`);
        }
      };
      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) resolve(parsed);
          else reject(new Error('Video yüklenemedi.'));
        } catch {
          reject(new Error('Video yüklenemedi.'));
        }
      };
      xhr.onerror = () => reject(new Error('Bağlantı hatası.'));
      xhr.send(fd);
    });
    return {
      url: String(data.secure_url).replace(
        '/upload/',
        '/upload/f_auto,q_auto:eco,w_1280,c_limit,br_1100k/'
      ),
    };
  }

  const optimized = await compressVideoSilently(file, onProgress);
  const extName =
    optimized !== file && optimized.type.includes('webm')
      ? file.name.replace(/\.[^.]+$/, '') + '.webm'
      : file.name;

  const resp = await sendMediaNginxSafe(
    '/api/cdn/upload-video',
    'video',
    optimized,
    extName,
    file.size,
    optimized.type || 'video/mp4',
    (pct) => onProgress?.(`Video yükleniyor (%${pct})...`)
  );
  return { url: String(resp.url) };
}

export async function uploadAudioSilently(
  file: File,
  onProgress?: (msg: string) => void
): Promise<SilentUploadResult> {
  const resp = await sendMediaNginxSafe(
    '/api/cdn/upload-audio',
    'audio',
    file,
    file.name,
    file.size,
    file.type || 'audio/mpeg',
    (pct) => onProgress?.(`Ses yükleniyor (%${pct})...`)
  );
  return { url: String(resp.url) };
}
