import type {
  PresetDetailData,
  PromptAppScope,
  PromptEntryItem,
  PromptEntryRole,
  PromptModality,
} from '../components/preset/PresetDetailPage';
import {createDefaultPromptEntries, createMemorySummarizeEntries} from '../components/preset/PresetDetailPage';
import {collectActiveWorldbookContent, collectAllActiveWorldbookContent, collectAtmosphereContent} from './worldbookStorage';
import {collectMemoryContent} from './memoryStorage';
import {formatCompactTimestamp} from './timeUtils';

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
  settingsVars?: Record<string, string | undefined>;
  worldDescription?: string;
  boundWorldbookIds?: string[];
  contactId?: string;
  memoryInjectionCount?: number;
  chatHistory?: Array<{role: 'user' | 'assistant'; content: string; timestamp?: number}>;
}

function resolvePlaceholders(
  text: string,
  userVars: Record<string, string | undefined> = {},
  charVars: Record<string, string | undefined> = {},
  settingsVars: Record<string, string | undefined> = {},
): string {
  return text
    .replace(/\{\{user\.([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
      return userVars[key]?.trim() || '';
    })
    .replace(/\{\{char\.([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
      return charVars[key]?.trim() || '';
    })
    .replace(/\{\{settings\.([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
      return settingsVars[key]?.trim() || '';
    })
    .replace(/\{\{user\}\}/g, userVars.name?.trim() || '')
    .replace(/\{\{char\}\}/g, charVars.name?.trim() || '');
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
  settingsVars = {},
  worldDescription,
  boundWorldbookIds,
  contactId,
  memoryInjectionCount,
  chatHistory = [],
}: BuildPromptOptions): AssembledPromptMessage[] {
  const entries = preset.entries ?? [];
  const activeEntries = entries.filter((entry) => {
    // Skip structural groupEnd markers – they carry no content
    if ((entry as any).entryType === 'groupEnd') return false;
    // Skip group-start entries that have no content (pure structural)
    if ((entry as any).entryType === 'group' && !entry.content?.trim()) return false;
    return isEntryActiveForContext(entry, app, modality);
  });

  const sequentialMessages: AssembledPromptMessage[] = [];
  const fixedDepthEntries: Array<{
    entry: PromptEntryItem;
    depth: number;
    content: string;
  }> = [];

  const historyContext = chatHistory.map((m) => m.content).join('\n');

  // 统一收集世界书内容（常驻 + 关键词触发，不区分 position）
  const worldbookText = collectAllActiveWorldbookContent(
    app,
    historyContext,
    boundWorldbookIds,
  );
  // 收集"氛围"分组下的世界书内容
  const atmosphereText = collectAtmosphereContent(
    app,
    historyContext,
    boundWorldbookIds,
  );
  // 兼容旧的 before/after 拆分（如果用户手动保留了旧条目）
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

  // 收集五层记忆内容（核心/语义/自我=常驻，情节=关键词+最近，情感=关键词）
  const memoryText = contactId
    ? collectMemoryContent(contactId, historyContext, memoryInjectionCount ?? 50)
    : '';

  // 通过 isMarker + title 语义匹配特殊注入点，兼容所有 ID（v1 / v2 / merged / copied）
  const isMarkerOf = (e: PromptEntryItem, title: string) =>
    e.isMarker && e.title === title;

  for (const entry of activeEntries) {
    let resolvedContent = resolvePlaceholders(entry.content, userVars, charVars, settingsVars);

    if (isMarkerOf(entry, '世界观描述') || entry.id === 'entry-world-desc') {
      // 世界观描述：注入角色所属世界的 description
      resolvedContent = worldDescription?.trim() || '';
    } else if (isMarkerOf(entry, '氛围') || entry.id === 'entry-atmosphere') {
      // 氛围：只注入氛围分组下绑定的世界书内容
      resolvedContent = atmosphereText;
    } else if (isMarkerOf(entry, '世界书') || entry.id === 'entry-worldbook') {
      // 统一世界书注入点：直接注入所有命中的世界书条目内容
      resolvedContent = worldbookText;
    } else if (isMarkerOf(entry, '记忆')) {
      // 五层记忆注入点：核心/语义/自我=常驻，情节=关键词+最近，情感=关键词触发
      resolvedContent = memoryText;
    } else if (entry.id === 'entry-worldbook-before') {
      // 兼容旧预设
      const chunks = [resolvedContent, worldDescription?.trim(), worldBeforeText]
        .filter((s): s is string => Boolean(s && s.trim()));
      resolvedContent = chunks.join('\n\n');
    } else if (entry.id === 'entry-worldbook-after' && worldAfterText) {
      // 兼容旧预设
      resolvedContent = `${resolvedContent}\n\n${worldAfterText}`;
    }

    if (entry.injectMode === 'fixed_depth') {
      fixedDepthEntries.push({
        entry,
        depth: Math.max(0, entry.depth ?? 0),
        content: resolvedContent,
      });
    } else {
      if (isMarkerOf(entry, '聊天历史') || entry.id === 'entry-chat-history') {
        chatHistory.forEach((msg, idx) => {
          const num = idx + 1;
          const senderLabel = msg.role === 'user' ? '用户' : '角色';
          const timeTag = msg.timestamp ? ` [${formatCompactTimestamp(msg.timestamp)}]` : '';
          sequentialMessages.push({
            id: `history-${idx}`,
            title: `#${num} ${senderLabel}消息${timeTag}`,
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

function getBuiltinDefaultPreset(): PresetDetailData {
  return {
    id: 'preset-default',
    name: '默认预设',
    description: '内置聊天预设，包含线上聊天所需的标准功能条目。',
    temperature: 0.8,
    maxTokens: 1024,
    contextTurns: 16,
    prompt: '',
    entries: createDefaultPromptEntries(),
  };
}

function getBuiltinMemorySummarizePreset(): PresetDetailData {
  return {
    id: 'preset-memory-summarize',
    name: '默认记忆总结',
    description: '内置记忆总结预设，用于将聊天记录总结为五层记忆系统的情节记忆。',
    temperature: 0.3,
    maxTokens: 1024,
    contextTurns: 0,
    prompt: '',
    entries: createMemorySummarizeEntries(),
  };
}

export function loadFullPresetById(presetId?: string): PresetDetailData | null {
  if (typeof window === 'undefined') return null;
  // Handle built-in presets that may not be in storage yet
  if (presetId === 'preset-memory-summarize') {
    try {
      const raw = window.localStorage.getItem('mini-phone-preset-v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { presets?: PresetDetailData[] };
        const found = parsed.presets?.find((p) => p.id === presetId);
        if (found) return found;
      }
    } catch { /* fall through */ }
    return getBuiltinMemorySummarizePreset();
  }
  try {
    const raw = window.localStorage.getItem('mini-phone-preset-v1');
    if (!raw) return getBuiltinDefaultPreset();
    const parsed = JSON.parse(raw) as {
      activePresetId?: string;
      presets?: PresetDetailData[];
    };
    const presets = Array.isArray(parsed.presets) ? parsed.presets : [];
    if (presets.length === 0) return getBuiltinDefaultPreset();
    const targetId = presetId || parsed.activePresetId;
    return presets.find((p) => p.id === targetId) || presets[0];
  } catch {
    return getBuiltinDefaultPreset();
  }
}
