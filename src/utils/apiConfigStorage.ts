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
  apiKey: string;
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
    apiKey: '',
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

/** Resolve the base URL for a provider, using baseUrl override or the official default. */
export function resolveBaseUrl(scheme: ApiSchemeItem): string {
  if (scheme.baseUrl.trim()) return scheme.baseUrl.trim().replace(/\/+$/, '');
  switch (scheme.provider) {
    case 'OpenAI':
      return 'https://api.openai.com/v1';
    case 'Gemini':
      return 'https://generativelanguage.googleapis.com/v1beta';
    case 'Anthropic':
      return 'https://api.anthropic.com/v1';
    case 'DeepSeek':
      return 'https://api.deepseek.com/v1';
    case 'OpenAI-compatible':
    default:
      return 'https://api.openai.com/v1';
  }
}


/** Fetch available models from the provider's /models endpoint. */
export async function fetchRemoteModels(
  scheme: ApiSchemeItem,
): Promise<{ok: boolean; models: string[]; error?: string}> {
  const base = resolveBaseUrl(scheme);
  const key = scheme.apiKey.trim();
  if (!key) return {ok: false, models: [], error: '请先填写 API Key'};

  if (scheme.provider === 'Gemini') {
    try {
      const res = await fetch(`${base}/models?key=${encodeURIComponent(key)}`, {method: 'GET'});
      if (!res.ok) return {ok: false, models: [], error: `HTTP ${res.status}: ${res.statusText}`};
      const data = (await res.json()) as {models?: Array<{name?: string}>};
      const models = (data.models ?? []).map((m) => (m.name ?? '').replace(/^models\//, '')).filter(Boolean);
      return {ok: true, models};
    } catch (err) {
      return {ok: false, models: [], error: `请求失败: ${(err as Error).message}`};
    }
  }

  if (scheme.provider === 'Anthropic') {
    return {ok: true, models: PROVIDER_DEFAULT_MODELS.Anthropic};
  }

  try {
    const res = await fetch(`${base}/models`, {
      method: 'GET',
      headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'},
    });
    if (!res.ok) return {ok: false, models: [], error: `HTTP ${res.status}: ${res.statusText}`};
    const data = (await res.json()) as {data?: Array<{id?: string}>};
    const models = (data.data ?? []).map((m) => m.id ?? '').filter(Boolean).sort();
    return {ok: true, models};
  } catch (err) {
    return {ok: false, models: [], error: `请求失败: ${(err as Error).message}`};
  }
}


/** Test the API connection by sending a tiny chat completion request. */
export async function testApiConnection(
  scheme: ApiSchemeItem,
): Promise<{ok: boolean; message: string}> {
  const base = resolveBaseUrl(scheme);
  const key = scheme.apiKey.trim();
  const model = scheme.model.trim() || 'gpt-4o';
  if (!key) return {ok: false, message: '请先填写 API Key'};

  if (scheme.provider === 'Gemini') {
    try {
      const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({contents: [{parts: [{text: 'Hi'}]}], generationConfig: {maxOutputTokens: 4}}),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        return {ok: false, message: `HTTP ${res.status}${body ? ': ' + body.slice(0, 120) : ''}`};
      }
      return {ok: true, message: `连接成功（${scheme.provider} · ${model}）`};
    } catch (err) {
      return {ok: false, message: `请求失败: ${(err as Error).message}`};
    }
  }

  if (scheme.provider === 'Anthropic') {
    try {
      const res = await fetch(`${base}/messages`, {
        method: 'POST',
        headers: {
          'x-api-key': key, 'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({model, max_tokens: 4, messages: [{role: 'user', content: 'Hi'}]}),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        return {ok: false, message: `HTTP ${res.status}${body ? ': ' + body.slice(0, 120) : ''}`};
      }
      return {ok: true, message: `连接成功（${scheme.provider} · ${model}）`};
    } catch (err) {
      return {ok: false, message: `请求失败: ${(err as Error).message}`};
    }
  }

  // OpenAI / DeepSeek / OpenAI-compatible
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'},
      body: JSON.stringify({model, max_tokens: 4, messages: [{role: 'user', content: 'Hi'}]}),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return {ok: false, message: `HTTP ${res.status}${body ? ': ' + body.slice(0, 120) : ''}`};
    }
    return {ok: true, message: `连接成功（${scheme.provider} · ${model}）`};
  } catch (err) {
    return {ok: false, message: `请求失败: ${(err as Error).message}`};
  }
}

export type ChatMessageContentPart =
  | {type: 'text'; text: string}
  | {type: 'image_url'; image_url: {url: string}};

export interface ChatCompletionMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ChatMessageContentPart[];
}

export async function callChatCompletion(
  scheme: ApiSchemeItem,
  messages: ChatCompletionMessage[],
  options?: {temperature?: number; maxTokens?: number},
): Promise<{ok: true; text: string} | {ok: false; error: string}> {
  const base = resolveBaseUrl(scheme);
  const key = scheme.apiKey.trim();
  const model = scheme.model.trim() || 'gpt-4o';
  if (!key) return {ok: false, error: '请先在设置中配置 API Key'};
  const temperature = options?.temperature ?? 0.8;
  const maxTokens = options?.maxTokens ?? 1024;

  const toText = (c: string | ChatMessageContentPart[]): string =>
    typeof c === 'string' ? c : c.filter((p) => p.type === 'text').map((p) => (p as {text: string}).text).join('\n');
  const parseDataUrl = (url: string) => {
    const m = /^data:([^;]+);base64,(.+)$/.exec(url);
    return m ? {mimeType: m[1], base64: m[2]} : null;
  };

  if (scheme.provider === 'Gemini') {
    try {
      const systemParts = messages.filter((m) => m.role === 'system').map((m) => ({text: toText(m.content)}));
      const contents = messages.filter((m) => m.role !== 'system').map((m) => {
        const parts: Array<{text: string} | {inline_data: {mime_type: string; data: string}}> = [];
        if (typeof m.content === 'string') { parts.push({text: m.content}); }
        else { for (const p of m.content) { if (p.type === 'text') parts.push({text: p.text}); else { const d = parseDataUrl(p.image_url.url); if (d) parts.push({inline_data: {mime_type: d.mimeType, data: d.base64}}); } } }
        return {role: m.role === 'assistant' ? 'model' : 'user', parts};
      });
      const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, { method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ ...(systemParts.length > 0 ? {systemInstruction: {parts: systemParts}} : {}), contents: contents.length > 0 ? contents : [{role: 'user', parts: [{text: '你好'}]}], generationConfig: {temperature, maxOutputTokens: maxTokens} }),
      });
      if (!res.ok) { const body = await res.text().catch(() => ''); return {ok: false, error: `HTTP ${res.status}${body ? ': ' + body.slice(0, 150) : ''}`}; }
      const data = (await res.json()) as {candidates?: Array<{content?: {parts?: Array<{text?: string}>}}>};
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      return text ? {ok: true, text} : {ok: false, error: 'AI 返回内容为空'};
    } catch (err) { return {ok: false, error: `请求失败: ${(err as Error).message}`}; }
  }

  if (scheme.provider === 'Anthropic') {
    try {
      const systemText = messages.filter((m) => m.role === 'system').map((m) => toText(m.content)).join('\n\n');
      const chatMsgs = messages.filter((m) => m.role !== 'system').map((m) => {
        if (typeof m.content === 'string') return {role: m.role, content: m.content};
        const parts: Array<{type: string; text?: string; source?: {type: string; media_type: string; data: string}}> = [];
        for (const p of m.content) { if (p.type === 'text') parts.push({type: 'text', text: p.text}); else { const d = parseDataUrl(p.image_url.url); if (d) parts.push({type: 'image', source: {type: 'base64', media_type: d.mimeType, data: d.base64}}); } }
        return {role: m.role, content: parts};
      });
      const res = await fetch(`${base}/messages`, {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model, max_tokens: maxTokens, temperature, ...(systemText ? {system: systemText} : {}), messages: chatMsgs.length > 0 ? chatMsgs : [{role: 'user', content: '你好'}] }),
      });
      if (!res.ok) { const body = await res.text().catch(() => ''); return {ok: false, error: `HTTP ${res.status}${body ? ': ' + body.slice(0, 150) : ''}`}; }
      const data = (await res.json()) as {content?: Array<{type?: string; text?: string}>};
      const text = data.content?.find((c) => c.type === 'text')?.text?.trim() || '';
      return text ? {ok: true, text} : {ok: false, error: 'AI 返回内容为空'};
    } catch (err) { return {ok: false, error: `请求失败: ${(err as Error).message}`}; }
  }

  // OpenAI / DeepSeek / OpenAI-compatible
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: maxTokens,
        messages,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return {ok: false, error: `HTTP ${res.status}${body ? ': ' + body.slice(0, 150) : ''}`};
    }
    const data = (await res.json()) as {
      choices?: Array<{message?: {content?: string}}>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() || '';
    return text ? {ok: true, text} : {ok: false, error: 'AI 返回内容为空'};
  } catch (err) {
    return {ok: false, error: `请求失败: ${(err as Error).message}`};
  }
}


