export type ApiProviderType =
  | 'OpenAI'
  | 'Gemini'
  | 'Anthropic'
  | 'DeepSeek'
  | 'OpenAI-compatible';

export interface ApiSchemeItem {
  id: string;
  name: string;
  provider: ApiProviderType;
  baseUrl: string;
  model: string;
  enableNativeTools: boolean;
  enableVision: boolean;
  antiGibberish: boolean;
  updatedAt: number;
}

export interface ApiConfigStore {
  activeSchemeId: string;
  schemes: ApiSchemeItem[];
}

export const API_CONFIG_STORAGE_KEY = 'mini-phone-api-schemes-v1';

const DB_NAME = 'mini-phone-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

export const PROVIDER_DEFAULT_MODELS: Record<ApiProviderType, string[]> = {
  OpenAI: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'o3-mini'],
  Gemini: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
  Anthropic: ['claude-3-7-sonnet', 'claude-3-5-sonnet', 'claude-3-5-haiku'],
  DeepSeek: ['deepseek-chat', 'deepseek-reasoner'],
  'OpenAI-compatible': ['gpt-4o', 'deepseek-chat', 'qwen-plus'],
};

const DEFAULT_SCHEMES: ApiSchemeItem[] = [
  {
    id: 'api-openai-default',
    name: 'OpenAI 官方',
    provider: 'OpenAI',
    baseUrl: '',
    model: 'gpt-4o',
    enableNativeTools: true,
    enableVision: true,
    antiGibberish: true,
    updatedAt: 1700000000000,
  },
];

const DEFAULT_STORE: ApiConfigStore = {
  activeSchemeId: DEFAULT_SCHEMES[0].id,
  schemes: DEFAULT_SCHEMES,
};

function normalizeStore(raw: unknown): ApiConfigStore {
  if (!raw || typeof raw !== 'object') return DEFAULT_STORE;
  const candidate = raw as Partial<ApiConfigStore>;
  const schemes = Array.isArray(candidate.schemes)
    ? candidate.schemes.filter(
        (s): s is ApiSchemeItem =>
          Boolean(s && typeof s.id === 'string' && typeof s.name === 'string'),
      )
    : [];
  if (schemes.length === 0) {
    return {
      activeSchemeId: '',
      schemes: [],
    };
  }
  const activeId =
    typeof candidate.activeSchemeId === 'string' &&
    schemes.some((s) => s.id === candidate.activeSchemeId)
      ? candidate.activeSchemeId
      : schemes[0].id;
  return {activeSchemeId: activeId, schemes};
}

export function loadApiConfigSync(): ApiConfigStore {
  if (typeof window === 'undefined') return DEFAULT_STORE;
  try {
    const raw = window.localStorage.getItem(API_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_STORE;
    return normalizeStore(JSON.parse(raw));
  } catch {
    return DEFAULT_STORE;
  }
}

function writeLocal(data: ApiConfigStore): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(API_CONFIG_STORAGE_KEY, JSON.stringify(data));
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

export async function saveApiConfigStore(
  data: ApiConfigStore,
): Promise<boolean> {
  const localOk = writeLocal(data);
  const db = await openDb();
  if (!db) return localOk;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, API_CONFIG_STORAGE_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(localOk);
      tx.onabort = () => resolve(localOk);
    } catch {
      resolve(localOk);
    }
  });
}

export async function loadApiConfigAsync(): Promise<ApiConfigStore> {
  const db = await openDb();
  if (db) {
    const idbData = await new Promise<unknown>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(API_CONFIG_STORAGE_KEY);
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
  return loadApiConfigSync();
}
