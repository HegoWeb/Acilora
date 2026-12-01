/**
 * IndexedDB Media Blob Store
 * Allows hospital admins in /yonetim-paneli to upload real MP4/WebM video files,
 * MP3/WAV audio recordings, and cover images directly from disk with no 5MB localStorage cap.
 */
const DB_NAME = 'acilora_media_db_v1';
const STORE_NAME = 'media_files';

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaFile(key: string, file: Blob): Promise<string> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, key);
    tx.oncomplete = () => {
      db.close();
      resolve(`idb://${key}`);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadMediaObjectUrl(refUrl?: string): Promise<string> {
  if (!refUrl) return '';
  if (!refUrl.startsWith('idb://')) return refUrl;
  const key = refUrl.slice('idb://'.length);
  try {
    const db = await openMediaDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        if (req.result instanceof Blob) {
          resolve(URL.createObjectURL(req.result));
        } else {
          resolve('');
        }
      };
      req.onerror = () => {
        db.close();
        resolve('');
      };
    });
  } catch {
    return '';
  }
}

export async function deleteMediaFile(refUrl?: string): Promise<void> {
  if (!refUrl || !refUrl.startsWith('idb://')) return;
  const key = refUrl.slice('idb://'.length);
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore cleanup errors
  }
}
