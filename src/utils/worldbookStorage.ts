export type WorldbookTriggerMode = 'keyword' | 'constant';
export type WorldbookAppScope = 'all' | 'wechat' | 'xiaohongshu';

export interface WorldbookEntry {
  id: string;
  title: string;
  keys: string[];
  content: string;
  enabled: boolean;
  triggerMode: WorldbookTriggerMode;
  appScope: WorldbookAppScope;
  order: number;
  position: 'before_char' | 'after_char';
}

export interface WorldbookGroup {
  id: string;
  name: string;
  createdAt: number;
}

export interface WorldbookItem {
  id: string;
  name: string;
  description: string;
  groupId: string | null;
  enabled: boolean;
  entries: WorldbookEntry[];
  updatedAt: number;
}

export interface WorldbookStoreData {
  groups: WorldbookGroup[];
  worldbooks: WorldbookItem[];
}

export const WORLDBOOK_STORAGE_KEY = 'mini-phone-worldbooks-v1';
export const ATMOSPHERE_GROUP_ID = 'wb-group-atmosphere';

const DB_NAME = 'mini-phone-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

const EMPTY_STORE: WorldbookStoreData = {
  groups: [],
  worldbooks: [],
};

const ATMOSPHERE_GROUP: WorldbookGroup = {
  id: ATMOSPHERE_GROUP_ID,
  name: '氛围',
  createdAt: 0,
};

function ensureAtmosphereGroup(groups: WorldbookGroup[]): WorldbookGroup[] {
  if (groups.some((g) => g.id === ATMOSPHERE_GROUP_ID)) return groups;
  return [ATMOSPHERE_GROUP, ...groups];
}

function normalizeStore(raw: unknown): WorldbookStoreData {
  if (!raw || typeof raw !== 'object') {
    return {groups: [ATMOSPHERE_GROUP], worldbooks: []};
  }
  const candidate = raw as Partial<WorldbookStoreData>;
  const groups = Array.isArray(candidate.groups)
    ? candidate.groups.filter(
        (g): g is WorldbookGroup =>
          Boolean(g && typeof g.id === 'string' && typeof g.name === 'string'),
      )
    : [];
  const worldbooks = Array.isArray(candidate.worldbooks)
    ? candidate.worldbooks.filter(
        (wb): wb is WorldbookItem =>
          Boolean(wb && typeof wb.id === 'string' && typeof wb.name === 'string'),
      )
    : [];
  return {groups: ensureAtmosphereGroup(groups), worldbooks};
}

export function loadWorldbookStoreSync(): WorldbookStoreData {
  if (typeof window === 'undefined') return EMPTY_STORE;
  try {
    const raw = window.localStorage.getItem(WORLDBOOK_STORAGE_KEY);
    if (!raw) return EMPTY_STORE;
    return normalizeStore(JSON.parse(raw));
  } catch {
    return EMPTY_STORE;
  }
}

function writeLocal(data: WorldbookStoreData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(WORLDBOOK_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveWorldbookStore(
  data: WorldbookStoreData,
): Promise<boolean> {
  const localOk = writeLocal(data);
  const db = await openDb();
  if (!db) return localOk;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, WORLDBOOK_STORAGE_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(localOk);
      tx.onabort = () => resolve(localOk);
    } catch {
      resolve(localOk);
    }
  });
}

export async function loadWorldbookStoreAsync(): Promise<WorldbookStoreData> {
  const db = await openDb();
  if (db) {
    const idbData = await new Promise<unknown>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(WORLDBOOK_STORAGE_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(undefined);
      } catch {
        resolve(undefined);
      }
    });
    if (idbData && typeof idbData === 'object') {
      const normalized = normalizeStore(idbData);
      writeLocal(normalized);
      return normalized;
    }
  }
  const local = loadWorldbookStoreSync();
  if (local.worldbooks.length > 0 || local.groups.length > 0) {
    void saveWorldbookStore(local);
  }
  return local;
}

/**
 * Parses imported JSON supporting both native Worldbook JSON and SillyTavern lorebook JSON.
 */
export function parseImportedWorldbookJson(
  rawText: string,
  fallbackName = '导入的世界书',
): WorldbookItem {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  const now = Date.now();

  const normalizeEntries = (list: unknown[]): WorldbookEntry[] =>
    list
      .map((item, idx): WorldbookEntry | null => {
        if (!item || typeof item !== 'object') return null;
        const rec = item as Record<string, unknown>;
        
        // Ensure robust parsing for keys, which can be 'keys', 'key', or comma-separated string
        const rawKeys = Array.isArray(rec.keys)
          ? rec.keys
          : Array.isArray(rec.key)
            ? rec.key
            : typeof rec.key === 'string'
              ? rec.key.split(/[,，]/)
              : [];
              
        const keys = rawKeys
          .map((k) => String(k).trim())
          .filter(Boolean);
          
        const content = typeof rec.content === 'string' ? rec.content : '';
        const title =
          (typeof rec.title === 'string' && rec.title.trim()) ||
          (typeof rec.comment === 'string' && rec.comment.trim()) ||
          keys[0] ||
          `条目 ${idx + 1}`;
          
        const constant = Boolean(rec.constant || rec.triggerMode === 'constant');
        const disabled = rec.disable === true || rec.enabled === false;
        
        const appScope: WorldbookAppScope =
          rec.appScope === 'wechat' || rec.appScope === 'xiaohongshu'
            ? rec.appScope
            : 'all';
            
        const order =
          typeof rec.order === 'number'
            ? rec.order
            : typeof rec.insertion_order === 'number'
              ? rec.insertion_order
              : idx + 1;
              
        const position =
          rec.position === 'after_char' || rec.position === 1
            ? 'after_char'
            : 'before_char';

        return {
          id: `wb-entry-${now}-${idx}`,
          title,
          keys,
          content,
          enabled: !disabled,
          triggerMode: constant ? 'constant' : 'keyword',
          appScope,
          order,
          position,
        };
      })
      .filter((e): e is WorldbookEntry => e !== null);

  let entries: WorldbookEntry[] = [];
  if (Array.isArray(parsed.entries)) {
    entries = normalizeEntries(parsed.entries);
  } else if (parsed.entries && typeof parsed.entries === 'object') {
    entries = normalizeEntries(Object.values(parsed.entries as Record<string, unknown>));
  }

  const name =
    (typeof parsed.name === 'string' && parsed.name.trim()) ||
    fallbackName;
  const description =
    typeof parsed.description === 'string' ? parsed.description.trim() : '';

  return {
    id: `wb-${now}`,
    name,
    description,
    groupId: null,
    enabled: parsed.enabled !== false,
    entries,
    updatedAt: now,
  };
}

/**
 * Collects all active Worldbook entry contents (constant + keyword-matched),
 * ignoring position. Used by the unified worldbook injection point.
 */
export function collectAllActiveWorldbookContent(
  app: Exclude<WorldbookAppScope, 'all'>,
  contextText = '',
  boundWorldbookIds?: string[],
): string {
  if (!boundWorldbookIds || boundWorldbookIds.length === 0) return '';
  const store = loadWorldbookStoreSync();
  const haystack = contextText.toLowerCase();
  const matched: WorldbookEntry[] = [];
  const boundSet = new Set(boundWorldbookIds);

  for (const wb of store.worldbooks) {
    if (!boundSet.has(wb.id)) continue;
    for (const entry of wb.entries) {
      if (!entry.enabled) continue;
      if (entry.appScope !== 'all' && entry.appScope !== app) continue;

      if (entry.triggerMode === 'constant') {
        matched.push(entry);
      } else if (entry.keys.length > 0 && haystack) {
        const hit = entry.keys.some((k) => haystack.includes(k.toLowerCase()));
        if (hit) matched.push(entry);
      }
    }
  }

  matched.sort((a, b) => a.order - b.order);
  return matched
    .map((e) => e.content.trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Collects active Worldbook entry contents matching the active app & optional text/history.
 * Kept for backward compatibility with old before/after split presets.
 */
export function collectActiveWorldbookContent(
  app: Exclude<WorldbookAppScope, 'all'>,
  contextText = '',
  position: 'before_char' | 'after_char' = 'before_char',
  boundWorldbookIds?: string[],
): string {
  if (!boundWorldbookIds || boundWorldbookIds.length === 0) return '';
  const store = loadWorldbookStoreSync();
  const haystack = contextText.toLowerCase();
  const matched: WorldbookEntry[] = [];
  const boundSet = new Set(boundWorldbookIds);

  for (const wb of store.worldbooks) {
    if (!boundSet.has(wb.id)) continue;
    for (const entry of wb.entries) {
      if (!entry.enabled) continue;
      if (entry.position !== position) continue;
      if (entry.appScope !== 'all' && entry.appScope !== app) continue;

      if (entry.triggerMode === 'constant') {
        matched.push(entry);
      } else if (entry.keys.length > 0 && haystack) {
        const hit = entry.keys.some((k) => haystack.includes(k.toLowerCase()));
        if (hit) matched.push(entry);
      }
    }
  }

  matched.sort((a, b) => a.order - b.order);
  return matched
    .map((e) => e.content.trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Collects content from worldbooks in the "氛围" group only.
 * Only worldbooks that are in boundWorldbookIds (if provided) are considered.
 */
export function collectAtmosphereContent(
  app: Exclude<WorldbookAppScope, 'all'>,
  contextText = '',
  boundWorldbookIds?: string[],
): string {
  if (!boundWorldbookIds || boundWorldbookIds.length === 0) return '';
  const store = loadWorldbookStoreSync();
  const haystack = contextText.toLowerCase();
  const matched: WorldbookEntry[] = [];
  const boundSet = new Set(boundWorldbookIds);

  for (const wb of store.worldbooks) {
    if (wb.groupId !== ATMOSPHERE_GROUP_ID) continue;
    if (!boundSet.has(wb.id)) continue;
    for (const entry of wb.entries) {
      if (!entry.enabled) continue;
      if (entry.appScope !== 'all' && entry.appScope !== app) continue;

      if (entry.triggerMode === 'constant') {
        matched.push(entry);
      } else if (entry.keys.length > 0 && haystack) {
        const hit = entry.keys.some((k) => haystack.includes(k.toLowerCase()));
        if (hit) matched.push(entry);
      }
    }
  }

  matched.sort((a, b) => a.order - b.order);
  return matched
    .map((e) => e.content.trim())
    .filter(Boolean)
    .join('\n\n');
}

