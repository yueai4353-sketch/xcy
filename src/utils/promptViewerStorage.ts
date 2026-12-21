export interface PromptViewerLogItem {
  id: string;
  timestamp: number;
  title: string;
  prompt?: string;
  response: string;
}

const PROMPT_VIEWER_STORAGE_KEY = 'mini-phone-prompt-viewer-logs-v1';
const PROMPT_VIEWER_EVENT = 'mini-phone:prompt-viewer-update';

export function loadPromptViewerLogs(): PromptViewerLogItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROMPT_VIEWER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PromptViewerLogItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendPromptViewerLog(
  entry: Omit<PromptViewerLogItem, 'id' | 'timestamp'>,
): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = loadPromptViewerLogs();
    const next: PromptViewerLogItem[] = [
      {
        id: `pv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        ...entry,
      },
      ...prev,
    ].slice(0, 30);
    window.localStorage.setItem(PROMPT_VIEWER_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PROMPT_VIEWER_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function clearPromptViewerLogs(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PROMPT_VIEWER_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(PROMPT_VIEWER_EVENT));
  } catch {
    // ignore
  }
}

export {PROMPT_VIEWER_EVENT};
