export const ARCHIVES_STORAGE_KEY = 'mini-phone-archives-v1';
export const SAVED_USER_PROFILE_KEY = 'mini-phone-user-profile-v1';
export const PENDING_PLACE_CHAR_KEY = 'mini-phone-pending-char-v1';
export const WECHAT_FRIENDS_STORAGE_KEY = 'mini-phone-wechat-friends-v1';

const DB_NAME = 'mini-phone-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  if (!db) return undefined;
  return new Promise<T | undefined>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbRemove(key: string): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function readLocalJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLocalJson(key: string, value: unknown): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeLocal(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses uploaded images to a compact JPEG data URL so avatars stay crisp
 * while fitting comfortably in both localStorage and IndexedDB.
 */
export async function compressImageFile(
  file: File,
  maxSize = 512,
  quality = 0.82,
): Promise<string> {
  const dataUrl = await readFileAsDataUrl(file);
  // Skip re-encoding for SVGs or GIFs (preserve vector/animation)
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return dataUrl;
  }
  // If already tiny (< 80 KB file), keep original data URL
  if (file.size <= 80 * 1024) {
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        if (!naturalW || !naturalH) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, maxSize / Math.max(naturalW, naturalH));
        const targetW = Math.max(1, Math.round(naturalW * scale));
        const targetH = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function isValidWorldArray<T>(value: unknown): value is T[] {
  return Array.isArray(value) && value.length > 0;
}

export function loadWorldsSync<T>(): T[] | null {
  const local = readLocalJson<unknown>(ARCHIVES_STORAGE_KEY);
  return isValidWorldArray<T>(local) ? local : null;
}

export function saveWorldsStorage<T>(worlds: T[]): Promise<boolean> {
  const localOk = writeLocalJson(ARCHIVES_STORAGE_KEY, worlds);
  return idbSet(ARCHIVES_STORAGE_KEY, worlds).then((idbOk) => localOk || idbOk);
}

export async function loadWorldsAsync<T>(): Promise<T[] | null> {
  const idbData = await idbGet<unknown>(ARCHIVES_STORAGE_KEY);
  if (isValidWorldArray<T>(idbData)) {
    // Keep localStorage mirror warm whenever possible
    writeLocalJson(ARCHIVES_STORAGE_KEY, idbData);
    return idbData;
  }

  const localData = loadWorldsSync<T>();
  if (localData) {
    // Migrate existing localStorage data into IndexedDB
    void idbSet(ARCHIVES_STORAGE_KEY, localData);
    return localData;
  }

  return null;
}

export function loadUserProfileSync<T>(): T | null {
  const local = readLocalJson<T>(SAVED_USER_PROFILE_KEY);
  return local && typeof local === 'object' ? local : null;
}

export function saveUserProfileStorage<T>(profile: T): Promise<boolean> {
  const localOk = writeLocalJson(SAVED_USER_PROFILE_KEY, profile);
  return idbSet(SAVED_USER_PROFILE_KEY, profile).then(
    (idbOk) => localOk || idbOk,
  );
}

export async function loadUserProfileAsync<T>(): Promise<T | null> {
  const idbData = await idbGet<T>(SAVED_USER_PROFILE_KEY);
  if (idbData && typeof idbData === 'object') {
    writeLocalJson(SAVED_USER_PROFILE_KEY, idbData);
    return idbData;
  }

  const localData = loadUserProfileSync<T>();
  if (localData) {
    void idbSet(SAVED_USER_PROFILE_KEY, localData);
    return localData;
  }

  return null;
}

export function loadPendingPlaceCharSync<T>(): T | null {
  const local = readLocalJson<T>(PENDING_PLACE_CHAR_KEY);
  return local && typeof local === 'object' ? local : null;
}

export function savePendingPlaceChar<T>(char: T | null): Promise<boolean> {
  if (!char) {
    removeLocal(PENDING_PLACE_CHAR_KEY);
    return idbRemove(PENDING_PLACE_CHAR_KEY);
  }
  const localOk = writeLocalJson(PENDING_PLACE_CHAR_KEY, char);
  return idbSet(PENDING_PLACE_CHAR_KEY, char).then(
    (idbOk) => localOk || idbOk,
  );
}

export async function loadPendingPlaceCharAsync<T>(): Promise<T | null> {
  const idbData = await idbGet<T>(PENDING_PLACE_CHAR_KEY);
  if (idbData && typeof idbData === 'object') {
    writeLocalJson(PENDING_PLACE_CHAR_KEY, idbData);
    return idbData;
  }
  const localData = loadPendingPlaceCharSync<T>();
  if (localData) {
    void idbSet(PENDING_PLACE_CHAR_KEY, localData);
    return localData;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/*  WeChat friends / conversations persistent storage (dual-write)    */
/* ------------------------------------------------------------------ */

export function loadFriendsSync<T>(): T[] | null {
  const local = readLocalJson<unknown>(WECHAT_FRIENDS_STORAGE_KEY);
  return isValidWorldArray<T>(local) ? local : null;
}

export function saveFriendsStorage<T>(friends: T[]): Promise<boolean> {
  const localOk = writeLocalJson(WECHAT_FRIENDS_STORAGE_KEY, friends);
  return idbSet(WECHAT_FRIENDS_STORAGE_KEY, friends).then(
    (idbOk) => localOk || idbOk,
  );
}

export async function loadFriendsAsync<T>(): Promise<T[] | null> {
  const idbData = await idbGet<unknown>(WECHAT_FRIENDS_STORAGE_KEY);
  if (isValidWorldArray<T>(idbData)) {
    // Keep localStorage mirror warm whenever possible
    writeLocalJson(WECHAT_FRIENDS_STORAGE_KEY, idbData);
    return idbData;
  }

  const localData = loadFriendsSync<T>();
  if (localData) {
    // Migrate existing localStorage data into IndexedDB
    void idbSet(WECHAT_FRIENDS_STORAGE_KEY, localData);
    return localData;
  }

  return null;
}

/* ------------------------------------------------------------------ */
/*  Per-conversation message storage (each conv gets its own key)     */
/* ------------------------------------------------------------------ */

const CHAT_MSG_PREFIX = 'mini-phone-chat-msgs-';

function chatMsgKey(convId: string): string {
  return `${CHAT_MSG_PREFIX}${convId}`;
}

/** Synchronous read from localStorage (fast, used for initial render) */
export function loadConvMessagesSync<T>(convId: string): T[] {
  const local = readLocalJson<unknown>(chatMsgKey(convId));
  return Array.isArray(local) ? (local as T[]) : [];
}

/**
 * Strip large base64 imageUrl values from messages before writing to
 * localStorage.  This prevents a single image from blowing through the ~5 MB
 * localStorage quota and silently dropping **all** subsequent messages.
 * The full data is always persisted in IndexedDB (which has much larger
 * limits), so images are recovered on the next async hydration.
 */
function stripLargeImageUrls<T>(messages: T[]): T[] {
  return messages.map((m) => {
    const msg = m as Record<string, unknown>;
    if (typeof msg.imageUrl === 'string' && (msg.imageUrl as string).length > 256) {
      return {...msg, imageUrl: '__idb_image__'} as unknown as T;
    }
    return m;
  });
}

/** Save messages for a single conversation (dual-write) */
export function saveConvMessages<T>(convId: string, messages: T[]): Promise<boolean> {
  const key = chatMsgKey(convId);
  // Write a lightweight copy to localStorage (no large base64 blobs)
  const localOk = writeLocalJson(key, stripLargeImageUrls(messages));
  // Write full data (with images) to IndexedDB
  return idbSet(key, messages).then((idbOk) => localOk || idbOk);
}

/** Async read – prefers IndexedDB, falls back to localStorage */
export async function loadConvMessagesAsync<T>(convId: string): Promise<T[]> {
  const key = chatMsgKey(convId);
  const idbData = await idbGet<unknown>(key);
  if (Array.isArray(idbData) && idbData.length > 0) {
    // Mirror to localStorage but strip large images to stay within quota
    writeLocalJson(key, stripLargeImageUrls(idbData as T[]));
    return idbData as T[];
  }
  const local = loadConvMessagesSync<T>(convId);
  if (local.length > 0) {
    void idbSet(key, local);
  }
  return local;
}

/** Remove message storage for a conversation (called on friend deletion) */
export function removeConvMessages(convId: string): Promise<boolean> {
  const key = chatMsgKey(convId);
  removeLocal(key);
  return idbRemove(key);
}
