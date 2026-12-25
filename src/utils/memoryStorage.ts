/** Memory Storage — Five-layer memory model with dual-write (localStorage + IndexedDB). */

const DB_NAME = 'mini-phone-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
let dbPromise: Promise<IDBDatabase | null> | null = null;
function openDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try { const r = window.indexedDB.open(DB_NAME, DB_VERSION); r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME); }; r.onsuccess = () => resolve(r.result); r.onerror = () => resolve(null); } catch { resolve(null); }
  });
  return dbPromise;
}
async function idbGet<T>(key: string): Promise<T | undefined> { const db = await openDB(); if (!db) return undefined; return new Promise<T | undefined>((res) => { try { const r = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key); r.onsuccess = () => res(r.result as T | undefined); r.onerror = () => res(undefined); } catch { res(undefined); } }); }
async function idbSet<T>(key: string, value: T): Promise<boolean> { const db = await openDB(); if (!db) return false; return new Promise<boolean>((res) => { try { const tx = db.transaction(STORE_NAME, 'readwrite'); tx.objectStore(STORE_NAME).put(value, key); tx.oncomplete = () => res(true); tx.onerror = () => res(false); } catch { res(false); } }); }
function rdJson<T>(key: string): T | null { try { const r = window.localStorage.getItem(key); return r ? JSON.parse(r) as T : null; } catch { return null; } }
function wrJson(key: string, v: unknown): boolean { try { window.localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } }
function loadS<T>(key: string): T[] { const l = rdJson<unknown>(key); return Array.isArray(l) ? l as T[] : []; }
async function loadA<T>(key: string): Promise<T[]> { const d = await idbGet<unknown>(key); if (Array.isArray(d) && d.length > 0) { wrJson(key, d); return d as T[]; } const l = loadS<T>(key); if (l.length > 0) void idbSet(key, l); return l; }
function dual<T>(key: string, items: T[]): void { wrJson(key, items); void idbSet(key, items); }

/* --- Types --- */
export interface CoreMemory { id: string; contactId: string; content: string; reason?: string; sourceEpisodicId?: string; importance: number; tags?: string[]; createdAt: number; updatedAt?: number; }
export interface EpisodicMemory { id: string; contactId: string; content: string; date: string; importance: number; stability: number; recallCount: number; archived: boolean; coreWorthy: boolean; emotionalTone?: string; tags?: string[]; messageCount?: number; relationshipImpact?: number; emotionalIntensity?: number; createdAt: number; updatedAt?: number; }
export type SemanticType = 'fact' | 'preference' | 'ritual' | 'belief' | 'plan';
export interface SemanticMemory { id: string; contactId: string; type: SemanticType; key: string; value: string; confidence: number; valueHistory?: Array<{ value: string; changedAt: number }>; source?: string; createdAt: number; updatedAt?: number; }
export type EmotionalMemoryType = 'emotional_peak' | 'emotion_association' | 'emotional_pattern';
export interface EmotionalMemory { id: string; contactId: string; type: EmotionalMemoryType; content: string; emotion?: string; intensity?: number; trigger?: string; pattern?: string; createdAt: number; }
export type SelfMemoryType = 'narrative' | 'mood' | 'growth' | 'reflection' | 'preference_change';
export interface SelfMemory { id: string; contactId: string; type: SelfMemoryType; content: string; createdAt: number; }
export interface EmotionalBaseline { contactId: string; trust: number; warmth: number; safety: number; dependence: number; admiration: number; pain: number; updatedAt: number; }
export interface ConsolidatedMemory { id: string; contactId: string; summary: string; sourceIds: string[]; createdAt: number; }
export interface MemoryStats { core: number; episodic: number; semantic: number; emotional: number; self: number; total: number; }

/* --- Keys --- */
const PFX = 'mini-phone-memory-';
function mk(type: string, cid: string) { return `${PFX}${type}-${cid}`; }
const BPX = 'mini-phone-emotional-baseline-';
function bk(cid: string) { return `${BPX}${cid}`; }
const IDX = 'mini-phone-memory-contact-index';
export function genMemId(p = 'mem') { return `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
export function toDateStr(ts: number) { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export const DEFAULT_BASELINE: EmotionalBaseline = { contactId: '', trust: 5, warmth: 5, safety: 5, dependence: 3, admiration: 3, pain: 1, updatedAt: Date.now() };

/* --- Core --- */
export function loadCoreMemories(c: string): CoreMemory[] { return loadS<CoreMemory>(mk('core', c)); }
export function saveCoreMemories(c: string, it: CoreMemory[]) { ensureIdx(c); dual(mk('core', c), it); }
export function addCoreMemory(c: string, m: CoreMemory) { saveCoreMemories(c, [...loadCoreMemories(c), m].slice(-200)); }
export function removeCoreMemory(c: string, mid: string) { saveCoreMemories(c, loadCoreMemories(c).filter(m => m.id !== mid)); }
export function updateCoreMemory(c: string, mid: string, p: Partial<CoreMemory>) { saveCoreMemories(c, loadCoreMemories(c).map(m => m.id === mid ? { ...m, ...p, updatedAt: Date.now() } : m)); }

/* --- Episodic --- */
export function loadEpisodicMemories(c: string): EpisodicMemory[] { return loadS<EpisodicMemory>(mk('episodic', c)); }
export function saveEpisodicMemories(c: string, it: EpisodicMemory[]) { ensureIdx(c); dual(mk('episodic', c), it); }
export function addEpisodicMemory(c: string, m: EpisodicMemory) { saveEpisodicMemories(c, [...loadEpisodicMemories(c), m]); }
export function removeEpisodicMemory(c: string, mid: string) { saveEpisodicMemories(c, loadEpisodicMemories(c).filter(m => m.id !== mid)); }
export function updateEpisodicMemory(c: string, mid: string, p: Partial<EpisodicMemory>) { saveEpisodicMemories(c, loadEpisodicMemories(c).map(m => m.id === mid ? { ...m, ...p, updatedAt: Date.now() } : m)); }
export function calcRetention(m: EpisodicMemory): number { return Math.exp(-(Date.now() - m.createdAt) / 86400000 / Math.max(m.stability, 1)); }
export function promoteToCore(c: string, epId: string, reason: string) {
  const ep = loadEpisodicMemories(c).find(m => m.id === epId);
  if (!ep) return;
  addCoreMemory(c, { id: genMemId('core'), contactId: c, content: ep.content, reason, sourceEpisodicId: epId, importance: ep.importance, tags: ep.tags, createdAt: Date.now() });
  updateEpisodicMemory(c, epId, { coreWorthy: true });
}

/* --- Semantic --- */
export function loadSemanticMemories(c: string): SemanticMemory[] { return loadS<SemanticMemory>(mk('semantic', c)); }
export function saveSemanticMemories(c: string, it: SemanticMemory[]) { ensureIdx(c); dual(mk('semantic', c), it); }
export function removeSemanticMemory(c: string, mid: string) { saveSemanticMemories(c, loadSemanticMemories(c).filter(m => m.id !== mid)); }

/* --- Emotional --- */
export function loadEmotionalMemories(c: string): EmotionalMemory[] { return loadS<EmotionalMemory>(mk('emotional', c)); }
export function saveEmotionalMemories(c: string, it: EmotionalMemory[]) { ensureIdx(c); dual(mk('emotional', c), it); }
export function removeEmotionalMemory(c: string, mid: string) { saveEmotionalMemories(c, loadEmotionalMemories(c).filter(m => m.id !== mid)); }

/* --- Baselines --- */
export function loadEmotionalBaseline(c: string): EmotionalBaseline { const l = rdJson<EmotionalBaseline>(bk(c)); return (l && 'trust' in l) ? l : { ...DEFAULT_BASELINE, contactId: c }; }
export function saveEmotionalBaseline(b: EmotionalBaseline) { b.updatedAt = Date.now(); wrJson(bk(b.contactId), b); void idbSet(bk(b.contactId), b); }

/* --- Aggregate --- */
export function getMemoryStats(c: string): MemoryStats {
  const co = loadCoreMemories(c).length, ep = loadEpisodicMemories(c).filter(m => !m.archived).length;
  const se = loadSemanticMemories(c).length, em = loadEmotionalMemories(c).length, sl = loadSelfMemories(c).length;
  return { core: co, episodic: ep, semantic: se, emotional: em, self: sl, total: co + ep + se + em + sl };
}
export function clearContactMemories(c: string) {
  for (const t of ['core', 'episodic', 'semantic', 'emotional', 'self', 'consolidated']) dual(mk(t, c), []);
  const bl = { ...DEFAULT_BASELINE, contactId: c }; wrJson(bk(c), bl); void idbSet(bk(c), bl);
  dual(IDX, loadContactIndex().filter(id => id !== c));
}


/* --- Self --- */
export function loadSelfMemories(c: string): SelfMemory[] { return loadS<SelfMemory>(mk('self', c)); }
export function saveSelfMemories(c: string, it: SelfMemory[]) { ensureIdx(c); dual(mk('self', c), it); }
export function removeSelfMemory(c: string, mid: string) { saveSelfMemories(c, loadSelfMemories(c).filter(m => m.id !== mid)); }


/* --- Collect memory content for prompt injection --- */
/**
 * Collects all five layers of memory for a contact and formats them for injection.
 * - Core / Semantic / Self → constant (always injected)
 * - Episodic → keyword match (tags vs historyContext) + most recent N entries
 * - Emotional → keyword match (trigger/emotion vs historyContext)
 * @param contactId  The character's contact ID
 * @param historyContext  Concatenated chat history text for keyword matching
 * @param maxCount  Max total memory entries to inject (default 50)
 */
export function collectMemoryContent(
  contactId: string,
  historyContext = '',
  maxCount = 50,
): string {
  if (!contactId) return '';
  const haystack = historyContext.toLowerCase();
  const sections: string[] = [];

  // --- 1. Core memory — always inject (永不遗忘) ---
  const coreItems = loadCoreMemories(contactId);
  if (coreItems.length > 0) {
    const lines = coreItems
      .sort((a, b) => b.importance - a.importance)
      .slice(0, maxCount)
      .map((m) => `- ${m.content}${m.reason ? `（${m.reason}）` : ''}`);
    sections.push(`[核心记忆]\n${lines.join('\n')}`);
  }

  // --- 2. Semantic memory — always inject (事实/偏好/信念) ---
  const semItems = loadSemanticMemories(contactId);
  if (semItems.length > 0) {
    const typeLabels: Record<string, string> = {
      fact: '事实', preference: '偏好', ritual: '仪式', belief: '信念', plan: '计划',
    };
    const lines = semItems
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, maxCount)
      .map((m) => `- [${typeLabels[m.type] || m.type}] ${m.key}：${m.value}`);
    sections.push(`[语义记忆]\n${lines.join('\n')}`);
  }

  // --- 3. Self memory — always inject (成长/反思) ---
  const selfItems = loadSelfMemories(contactId);
  if (selfItems.length > 0) {
    const typeLabels: Record<string, string> = {
      narrative: '关系叙事', mood: '心境', growth: '成长', reflection: '反思', preference_change: '偏好变化',
    };
    const lines = selfItems
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, Math.min(maxCount, 20))
      .map((m) => `- [${typeLabels[m.type] || m.type}] ${m.content}`);
    sections.push(`[自我记忆]\n${lines.join('\n')}`);
  }

  // --- 4. Episodic memory — keyword match (tags) + recent fallback ---
  const epItems = loadEpisodicMemories(contactId).filter((m) => !m.archived);
  if (epItems.length > 0) {
    const matched = new Set<string>();
    // Keyword triggered: match tags against chat history
    if (haystack) {
      for (const m of epItems) {
        if (m.tags && m.tags.length > 0) {
          const hit = m.tags.some((t) => haystack.includes(t.toLowerCase()));
          if (hit) matched.add(m.id);
        }
      }
    }
    // Always include high-importance and most recent episodes
    const sorted = [...epItems].sort((a, b) => b.createdAt - a.createdAt);
    for (const m of sorted.slice(0, Math.max(5, Math.floor(maxCount / 3)))) {
      matched.add(m.id);
    }
    for (const m of epItems.filter((e) => e.importance >= 8)) {
      matched.add(m.id);
    }
    const selected = epItems
      .filter((m) => matched.has(m.id))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, maxCount);
    if (selected.length > 0) {
      const lines = selected.map(
        (m) => `- [${m.date}] ${m.content}${m.emotionalTone ? `（情绪：${m.emotionalTone}）` : ''}`,
      );
      sections.push(`[情节记忆]\n${lines.join('\n')}`);
    }
  }

  // --- 5. Emotional memory — keyword match (trigger/emotion) ---
  const emItems = loadEmotionalMemories(contactId);
  if (emItems.length > 0) {
    const matched: EmotionalMemory[] = [];
    if (haystack) {
      for (const m of emItems) {
        const triggers = [m.trigger, m.emotion, m.pattern].filter(Boolean) as string[];
        if (triggers.some((t) => haystack.includes(t.toLowerCase()))) {
          matched.push(m);
        }
      }
    }
    // Always include high-intensity emotional memories
    for (const m of emItems) {
      if ((m.intensity ?? 0) >= 8 && !matched.some((x) => x.id === m.id)) {
        matched.push(m);
      }
    }
    if (matched.length > 0) {
      const lines = matched
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, Math.min(maxCount, 15))
        .map((m) => `- ${m.content}${m.emotion ? `（${m.emotion}）` : ''}`);
      sections.push(`[情感记忆]\n${lines.join('\n')}`);
    }
  }

  // --- Emotional baseline ---
  const bl = loadEmotionalBaseline(contactId);
  if (bl && (bl.trust !== 5 || bl.warmth !== 5 || bl.safety !== 5)) {
    sections.push(
      `[情感基线] 信任:${bl.trust} 温暖:${bl.warmth} 安全感:${bl.safety} 依赖:${bl.dependence} 欣赏:${bl.admiration} 伤痛:${bl.pain}`,
    );
  }

  return sections.join('\n\n');
}

/* --- Contact Index --- */
export function loadContactIndex(): string[] { return loadS<string>(IDX); }
function ensureIdx(cid: string) { const i = loadContactIndex(); if (!i.includes(cid)) dual(IDX, [...i, cid]); }

