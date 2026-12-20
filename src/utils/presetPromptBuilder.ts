import type {
  PresetDetailData,
  PromptAppScope,
  PromptEntryItem,
  PromptEntryRole,
  PromptModality,
} from '../components/preset/PresetDetailPage';
import {collectActiveWorldbookContent} from './worldbookStorage';

export interface AssembledPromptMessage {
  id: string;
  title: string;
  role: PromptEntryRole;
  content: string;
  source: 'preset_order' | 'fixed_depth' | 'history';
  depth?: number;
}

export interface BuildPromptOptions {
  preset: PresetDetailData;
  app: Exclude<PromptAppScope, 'all'>;
  modality: Exclude<PromptModality, 'all'>;
  userVars?: Record<string, string | undefined>;
  charVars?: Record<string, string | undefined>;
  worldDescription?: string;
  boundWorldbookIds?: string[];
  chatHistory?: Array<{role: 'user' | 'assistant'; content: string}>;
}

function resolvePlaceholders(
  text: string,
  userVars: Record<string, string | undefined> = {},
  charVars: Record<string, string | undefined> = {},
): string {
  return text
    .replace(/\{\{user\.([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
      return userVars[key]?.trim() || `{{user.${key}}}`;
    })
    .replace(/\{\{char\.([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
      return charVars[key]?.trim() || `{{char.${key}}}`;
    })
    .replace(/\{\{user\}\}/g, userVars.name?.trim() || 'User')
    .replace(/\{\{char\}\}/g, charVars.name?.trim() || 'Char');
}

export function isEntryActiveForContext(
  entry: PromptEntryItem,
  app: Exclude<PromptAppScope, 'all'>,
  modality: Exclude<PromptModality, 'all'>,
): boolean {
  if (!entry.enabled) return false;
  const entryApp = entry.appScope ?? 'all';
  const entryMode = entry.modality ?? 'all';
  const appMatch = entryApp === 'all' || entryApp === app;
  const modeMatch = entryMode === 'all' || entryMode === modality;
  return appMatch && modeMatch;
}

/**
 * Assembles the ordered prompt message array for AI generation according to:
 * 1. Active App scope (微信 / 小红书 / 全部) & Modality (线上 / 线下 / 视频 / 语音 / 全部)
 * 2. Preset entry list order ("跟随排序") for sequential entries
 * 3. Depth injection ("固定深度") relative to chat history end
 */
export function buildPresetPromptMessages({
  preset,
  app,
  modality,
  userVars = {},
  charVars = {},
  worldDescription,
  boundWorldbookIds,
  chatHistory = [],
}: BuildPromptOptions): AssembledPromptMessage[] {
  const entries = preset.entries ?? [];
  const activeEntries = entries.filter((entry) =>
    isEntryActiveForContext(entry, app, modality),
  );

  const sequentialMessages: AssembledPromptMessage[] = [];
  const fixedDepthEntries: Array<{
    entry: PromptEntryItem;
    depth: number;
    content: string;
  }> = [];

  const historyContext = chatHistory.map((m) => m.content).join('\n');
  const worldBeforeText = collectActiveWorldbookContent(
    app,
    historyContext,
    'before_char',
    boundWorldbookIds,
  );
  const worldAfterText = collectActiveWorldbookContent(
    app,
    historyContext,
    'after_char',
    boundWorldbookIds,
  );

  for (const entry of activeEntries) {
    let resolvedContent = resolvePlaceholders(entry.content, userVars, charVars);

    if (entry.id === 'entry-worldbook-before') {
      const chunks = [resolvedContent, worldDescription?.trim(), worldBeforeText]
        .filter((s): s is string => Boolean(s && s.trim()));
      resolvedContent = chunks.join('\n\n');
    } else if (entry.id === 'entry-worldbook-after' && worldAfterText) {
      resolvedContent = `${resolvedContent}\n\n${worldAfterText}`;
    }

    if (entry.injectMode === 'fixed_depth') {
      fixedDepthEntries.push({
        entry,
        depth: Math.max(0, entry.depth ?? 0),
        content: resolvedContent,
      });
    } else {
      if (entry.id === 'entry-chat-history') {
        chatHistory.forEach((msg, idx) => {
          sequentialMessages.push({
            id: `history-${idx}`,
            title: msg.role === 'user' ? '用户消息' : '角色消息',
            role: msg.role,
            content: msg.content,
            source: 'history',
          });
        });
      } else {
        sequentialMessages.push({
          id: entry.id,
          title: entry.title,
          role: entry.role,
          content: resolvedContent,
          source: 'preset_order',
        });
      }
    }
  }

  // Insert fixed-depth entries counting backwards from the end of sequentialMessages
  const output = [...sequentialMessages];
  for (const item of fixedDepthEntries) {
    const insertIdx = Math.max(0, output.length - item.depth);
    output.splice(insertIdx, 0, {
      id: item.entry.id,
      title: item.entry.title,
      role: item.entry.role,
      content: item.content,
      source: 'fixed_depth',
      depth: item.depth,
    });
  }

  return output;
}

export function resolveConversationPresetConfig(settings?: {
  offlineMode?: boolean;
  onlinePresetId?: string;
  offlinePresetId?: string;
}): {
  modality: Exclude<PromptModality, 'all'>;
  presetId?: string;
} {
  if (settings?.offlineMode) {
    return {
      modality: 'offline',
      presetId: settings.offlinePresetId,
    };
  }
  return {
    modality: 'online',
    presetId: settings?.onlinePresetId,
  };
}
