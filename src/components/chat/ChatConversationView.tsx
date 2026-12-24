import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Edit3,
  Eye,
  FileText,
  Gift,
  Heart,
  LayoutGrid,
  MapPin,
  MessageSquareQuote,
  Mic,
  MicOff,
  MoreHorizontal,
  Package,
  Pencil,
  Phone,
  PhoneOff,
  Plus,
  RotateCcw,
  Smile,
  Trash2,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  ConversationSettings,
  loadPresetOptions,
} from './ChatSettingsPage';
import {
  loadWorldbookStoreAsync,
  loadWorldbookStoreSync,
  WorldbookItem,
} from '../../utils/worldbookStorage';
import {formatWechatTimestamp} from '../../utils/timeUtils';
import {parseBubbleSegments, parseMindCard} from '../../utils/bubbleParser';
import type {MindCardData} from '../../utils/bubbleParser';
import type {AssembledPromptMessage} from '../../utils/presetPromptBuilder';
import type {ApiConfigStore} from '../../utils/apiConfigStorage';
import {callChatCompletion, fetchRemoteModels, testApiConnection} from '../../utils/apiConfigStorage';
import {loadFullPresetById} from '../../utils/presetPromptBuilder';
import {addEpisodicMemory, addCoreMemory, genMemId, toDateStr} from '../../utils/memoryStorage';

export interface MagicCardPayload {
  id: string;
  title: string;
  description: string;
  turns: number;
}

export interface ChatBubbleMessage {
  id: string;
  sender: 'them' | 'me' | 'system';
  text?: string;
  imageUrl?: string;
  heartColor?: string;
  translation?: string;
  magicCard?: MagicCardPayload;
  mindCard?: MindCardData;
  time: string;
  timestamp?: number;
  hideTimestamp?: boolean;
  skipBubbleParse?: boolean;
}

export interface ActiveMagicState {
  id: string;
  title: string;
  description: string;
  remainingTurns: number;
}

interface ChatConversationViewProps {
  contactId?: string;
  contactName: string;
  contactAvatar: string;
  contactStatus: string;
  myAvatar?: string;
  messages: ChatBubbleMessage[];
  settings: ConversationSettings;
  draft: string;
  activeMagic: ActiveMagicState | null;
  promptPreviewBlocks?: AssembledPromptMessage[];
  onDraftChange: (value: string) => void;
  onSendMessage: (textOverride?: string | React.FormEvent) => void;
  onSendImage?: (dataUrl: string) => void;
  onDeleteMessage?: (messageId: string, bubbleText?: string) => void;
  onBatchDeleteMessages?: (items: Array<{msgId: string; text?: string}>) => void;
  onEditBubble?: (messageId: string, oldText: string, newText: string) => void;
  onHideTimestamp?: (messageId: string) => void;
  onTriggerAi?: () => void;
  onReroll?: (instruction?: string) => void;
  isAiGenerating?: boolean;
  onAcceptRedPacket?: (messageId: string, rawText: string) => void;
  onSendHeart: () => void;
  onSendMagicCard: (card: MagicCardPayload) => void;
  onDismissMagic: () => void;
  onUpdateSettings: (patch: Partial<ConversationSettings>) => void;
  onAddSystemTip?: (text: string) => void;
  onBack: () => void;
  onOpenSettings: () => void;
  onAvatarClick?: () => void;
  apiStore?: ApiConfigStore;
  onApiStoreChange?: (next: ApiConfigStore) => void;
}

const MAGIC_PRESETS: MagicCardPayload[] = [
  {
    id: 'ancient',
    title: '古风魔法',
    description: '说话变成雅致的古风腔调',
    turns: 5,
  },
  {
    id: 'gentle',
    title: '温柔哄睡',
    description: '语气温柔舒缓，轻声细语陪伴',
    turns: 5,
  },
  {
    id: 'tsundere',
    title: '傲娇魔法',
    description: '嘴上不饶人，心里其实很在意',
    turns: 4,
  },
  {
    id: 'english',
    title: '英文模式',
    description: '对话切换为自然日常英文表达',
    turns: 5,
  },
];

const QUICK_EMOJIS = [
  '😊',
  '🥰',
  '🥺',
  '😭',
  '🤭',
  '✨',
  '💗',
  '🤍',
  '🌙',
  '☁️',
  '🫶',
  '😴',
];

const FourPointStarIcon: React.FC<{className?: string}> = ({
  className = 'h-[18px] w-[18px]',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3.5c.8 4.4 4.1 7.7 8.5 8.5-4.4.8-7.7 4.1-8.5 8.5-.8-4.4-4.1-7.7-8.5-8.5 4.4-.8 7.7-4.1 8.5-8.5Z" />
  </svg>
);

const WhiteCloudGlyph: React.FC<{className?: string}> = ({
  className = 'h-[20px] w-[20px]',
}) => (
  <svg
    viewBox="0 0 28 22"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M7.8 18.2h12.2a4.6 4.6 0 0 0 .5-9.17A6 6 0 0 0 8.9 7.3a4.9 4.9 0 0 0-1.1 10.9Z"
      fill="#FFFFFF"
      stroke="#7b8ea6"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 15.6h10.8"
      stroke="#dce8f6"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

const HeartGlyph: React.FC<{color: string; className?: string}> = ({
  color,
  className = 'h-5 w-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill={color}
    className={className}
    aria-hidden="true"
  >
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);

const AvatarCircle: React.FC<{
  src?: string;
  alt: string;
  sizeClass: string;
  pinkFallback?: boolean;
}> = ({src, alt, sizeClass, pinkFallback = false}) =>
  src ? (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`${sizeClass} shrink-0 rounded-full bg-[#e9eaee] object-cover`}
    />
  ) : (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full ${
        pinkFallback
          ? 'bg-[#fce7ef] text-[#b46982]'
          : 'bg-[#e6e7eb] text-[#6e6e73]'
      }`}
    >
      <User className="h-[46%] w-[46%]" strokeWidth={1.8} />
    </div>
  );

function formatCallDuration(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const ChatConversationView: React.FC<ChatConversationViewProps> = ({
  contactId,
  contactName,
  contactAvatar,
  contactStatus,
  myAvatar,
  messages,
  settings,
  draft,
  activeMagic,
  promptPreviewBlocks,
  onDraftChange,
  onSendMessage,
  onSendImage,
  onDeleteMessage,
  onBatchDeleteMessages,
  onEditBubble,
  onHideTimestamp,
  onTriggerAi,
  onReroll,
  isAiGenerating = false,
  onAcceptRedPacket,
  onSendHeart,
  onSendMagicCard,
  onDismissMagic,
  onUpdateSettings,
  onAddSystemTip,
  onBack,
  onOpenSettings,
  onAvatarClick,
  apiStore,
  onApiStoreChange,
}) => {
  const [composerDrawer, setComposerDrawer] = useState<
    'none' | 'plus' | 'emoji' | 'magic'
  >('none');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [presetPickerMode, setPresetPickerMode] = useState<
    'online' | 'offline' | null
  >(null);
  const [showWorldbookPicker, setShowWorldbookPicker] = useState(false);
  const [worldbooks, setWorldbooks] = useState<WorldbookItem[]>(
    () => loadWorldbookStoreSync().worldbooks,
  );
  const [offlineCardExpanded, setOfflineCardExpanded] = useState(false);
  const [generationParamsExpanded, setGenerationParamsExpanded] = useState(false);
  const [fontStyleExpanded, setFontStyleExpanded] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [expandAllPrompts, setExpandAllPrompts] = useState(false);
  const [expandedBlockIds, setExpandedBlockIds] = useState<Set<string>>(new Set());
  const [contextMenuMsgId, setContextMenuMsgId] = useState<string | null>(null);
  const [targetDeleteBubble, setTargetDeleteBubble] = useState<{
    msgId: string;
    text?: string;
  } | null>(null);
  const [showRedPacketModal, setShowRedPacketModal] = useState(false);
  const [redPacketAmount, setRedPacketAmount] = useState('');
  const [redPacketMemo, setRedPacketMemo] = useState('');
  const [viewingRedPacket, setViewingRedPacket] = useState<{
    msgId: string;
    rawText: string;
    amount: string;
    memo: string;
    accepted: boolean;
    sender: 'them' | 'me';
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const [editLocation, setEditLocation] = useState('');
  const [editHours, setEditHours] = useState('0');
  const [editMinutes, setEditMinutes] = useState('0');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);
  const [viewingMindCard, setViewingMindCard] = useState<{msgId: string; data: MindCardData} | null>(null);
  const [editingMindCard, setEditingMindCard] = useState(false);
  const [mindCardDraft, setMindCardDraft] = useState<MindCardData>({attire: '', action: '', thought: '', darkSide: ''});
  const [narrationMode, setNarrationMode] = useState(false);
  const [editBubbleTarget, setEditBubbleTarget] = useState<{msgId: string; oldText: string; isNarration: boolean} | null>(null);
  const [editBubbleDraft, setEditBubbleDraft] = useState('');
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [multiSelectedKeys, setMultiSelectedKeys] = useState<Set<string>>(new Set());
  const [typingReveal, setTypingReveal] = useState<{msgId: string; count: number; total: number} | null>(null);
  const [showRerollModal, setShowRerollModal] = useState(false);
  const [rerollInstruction, setRerollInstruction] = useState('');
  const [rerollPresets, setRerollPresets] = useState<string[]>(() => {
    try { const r = window.localStorage.getItem('mini-phone-reroll-presets'); return r ? JSON.parse(r) : []; } catch { return []; }
  });
  const [apiFetchedModels, setApiFetchedModels] = useState<string[]>([]);
  const [apiQuickFeedback, setApiQuickFeedback] = useState<{type: 'ok' | 'info' | 'err'; text: string} | null>(null);
  const [showWorkModeModal, setShowWorkModeModal] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const summarizedUpTo = settings.summarizedUpTo ?? 0;
  const batchSize = settings.autoSummarizeTrigger ?? 200;
  const totalMsgs = messages.length;
  const pending = Math.max(0, totalMsgs - summarizedUpTo);

  const handleSummarizeBatch = async (all = false) => {
    if (!contactId || !apiStore || isSummarizing) return;
    const scheme = apiStore.schemes.find(s => s.id === apiStore.activeSchemeId) || apiStore.schemes[0];
    if (!scheme?.apiKey?.trim()) return;

    // Load the memory summarization preset (user-editable via preset app)
    const memPreset = loadFullPresetById('preset-memory-summarize');
    if (!memPreset?.entries?.length) return;

    // Build system prompt from preset entries (replace {{char}}/{{user}} placeholders)
    const sysEntries = memPreset.entries
      .filter(e => e.enabled && e.role === 'system' && !e.isMarker)
      .map(e => e.content
        .replace(/\{\{char\.name\}\}/g, contactName)
        .replace(/\{\{char\.briefPersona\}\}/g, '')
        .replace(/\{\{char\}\}/g, contactName)
        .replace(/\{\{user\.name\}\}/g, '用户')
        .replace(/\{\{user\.bio\}\}/g, '')
        .replace(/\{\{user\}\}/g, '用户')
      );
    const sysPrompt = sysEntries.join('\n\n');

    setIsSummarizing(true);
    try {
      let cursor = summarizedUpTo;
      const end = all ? totalMsgs : Math.min(cursor + batchSize, totalMsgs);
      while (cursor < end) {
        const sliceEnd = Math.min(cursor + batchSize, end);
        const batch = messages.slice(cursor, sliceEnd).filter(m => m.text?.trim() && m.sender !== 'system');
        if (batch.length === 0) { cursor = sliceEnd; onUpdateSettings({summarizedUpTo: sliceEnd}); continue; }
        const transcript = batch.map(m => `${m.sender === 'me' ? '用户' : contactName}: ${m.text}`).join('\n');
        const result = await callChatCompletion(scheme, [
          {role: 'system', content: sysPrompt},
          {role: 'user', content: transcript},
        ], {temperature: memPreset.temperature ?? 0.3, maxTokens: memPreset.maxTokens ?? 1024});

        if (result.ok && result.text.trim()) {
          const firstTs = batch[0]?.timestamp ?? Date.now();
          // Try to parse structured JSON response
          let summary = result.text.trim();
          let emotionalTone: string | undefined;
          let importance = 5;
          let relationshipImpact: number | undefined;
          let emotionalIntensity: number | undefined;
          let tags: string[] | undefined;
          let coreCandidate = false;
          let coreReason: string | undefined;
          try {
            const jsonMatch = /\{[\s\S]*\}/.exec(summary);
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              if (parsed.summary) summary = parsed.summary;
              if (parsed.emotionalTone) emotionalTone = parsed.emotionalTone;
              if (typeof parsed.importance === 'number') importance = Math.max(1, Math.min(10, parsed.importance));
              if (typeof parsed.relationshipImpact === 'number') relationshipImpact = parsed.relationshipImpact;
              if (typeof parsed.emotionalIntensity === 'number') emotionalIntensity = parsed.emotionalIntensity;
              if (Array.isArray(parsed.tags)) tags = parsed.tags;
              if (parsed.coreCandidate) coreCandidate = true;
              if (parsed.coreReason) coreReason = parsed.coreReason;
            }
          } catch { /* use raw text as summary */ }

          const stability = 10 + importance * 4 + (emotionalIntensity ?? 0) * 2;
          const memId = genMemId('ep');
          addEpisodicMemory(contactId, {
            id: memId, contactId, content: summary,
            date: toDateStr(firstTs), importance, stability,
            recallCount: 0, archived: false, coreWorthy: coreCandidate,
            emotionalTone, tags, messageCount: batch.length,
            relationshipImpact, emotionalIntensity, createdAt: firstTs,
          });
          // Auto-promote to core if AI flagged it
          if (coreCandidate && importance >= 8) {
            addCoreMemory(contactId, {
              id: genMemId('core'), contactId, content: summary,
              reason: coreReason || '高重要性情节自动晋升',
              sourceEpisodicId: memId, importance, tags, createdAt: firstTs,
            });
          }
        }
        cursor = sliceEnd;
        onUpdateSettings({summarizedUpTo: cursor});
      }
    } finally {
      setIsSummarizing(false);
    }
  };

  const listRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Multi-select helpers
  const msKey = (msgId: string, text?: string) => text ? `${msgId}::${text}` : msgId;
  const msToggle = (key: string) => {
    setMultiSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };
  const msEnter = (initialKey: string) => {
    setTargetDeleteBubble(null);
    setMultiSelectMode(true);
    setMultiSelectedKeys(new Set([initialKey]));
  };
  const msExit = () => {
    setMultiSelectMode(false);
    setMultiSelectedKeys(new Set());
  };

  const presetData = useMemo(() => loadPresetOptions(), [sidebarOpen]);
  const globalDefaultPreset =
    presetData.presets.find((p) => p.id === presetData.activePresetId) ??
    presetData.presets[0];

  const resolvePresetLabel = (presetId?: string) => {
    if (!presetId) {
      return `跟随默认 (${globalDefaultPreset?.name ?? '默认预设'})`;
    }
    const found = presetData.presets.find((p) => p.id === presetId);
    return found ? found.name : `跟随默认 (${globalDefaultPreset?.name ?? '默认预设'})`;
  };

  useEffect(() => {
    if (!sidebarOpen && !showWorldbookPicker) return;
    let cancelled = false;
    void loadWorldbookStoreAsync().then((store) => {
      if (!cancelled) {
        setWorldbooks(store.worldbooks);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sidebarOpen, showWorldbookPicker]);

  const boundWorldbookIds = useMemo(() => {
    const validIds = new Set(worldbooks.map((w) => w.id));
    return (settings.worldbookIds || []).filter((id) => validIds.has(id));
  }, [settings.worldbookIds, worldbooks]);

  const worldbookBindingLabel = useMemo(() => {
    if (boundWorldbookIds.length === 0) return '未绑定（可选多本）';
    const names = boundWorldbookIds
      .map((id) => worldbooks.find((w) => w.id === id)?.name)
      .filter((n): n is string => Boolean(n));
    if (names.length === 0) return '未绑定（可选多本）';
    if (names.length === 1) return names[0];
    return `已选 ${names.length} 本 · ${names.join('、')}`;
  }, [boundWorldbookIds, worldbooks]);

  const toggleWorldbookId = (id: string) => {
    const current = new Set(boundWorldbookIds);
    if (current.has(id)) {
      current.delete(id);
    } else {
      current.add(id);
    }
    const next = Array.from(current);
    onUpdateSettings({worldbookIds: next.length > 0 ? next : undefined});
  };

  const innerVoiceOn = settings.innerVoiceEnabled !== false;
  const streamOutputOn = settings.streamOutput !== false;
  const activeChatMode: 'online' | 'offline_narration' | 'offline_novel' =
    !settings.offlineMode
      ? 'online'
      : settings.offlineChatStyle === 'narration'
        ? 'offline_narration'
        : 'offline_novel';
  const offlineWriteMode = settings.offlineWriteMode ?? 'both';
  const charPov = settings.charPov ?? 'third';
  const userPov = settings.userPov ?? 'second';
  const dynamicSignatureOn = settings.dynamicSignatureEnabled !== false;

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  // Detect new AI message and start sequential bubble reveal
  const lastMsgRef = useRef<string | null>(null);
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.sender !== 'them' || lastMsg.id === lastMsgRef.current) return;
    lastMsgRef.current = lastMsg.id;
    if (lastMsg.heartColor || lastMsg.magicCard) return;
    const rawText = lastMsg.text || '';
    const {cleanText} = parseMindCard(rawText);
    const segs = parseBubbleSegments(cleanText);
    const renderableCount = segs.filter((s) => s.type === 'bubble' || s.type === 'narration' || s.type === 'red_packet').length;
    if (renderableCount <= 1) return;
    setTypingReveal({msgId: lastMsg.id, count: 1, total: renderableCount});
  }, [messages]);

  useEffect(() => {
    if (!typingReveal || typingReveal.count >= typingReveal.total) {
      if (typingReveal) setTypingReveal(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setTypingReveal((prev) => {
        if (!prev) return null;
        const next = prev.count + 1;
        if (next >= prev.total) return null;
        return {...prev, count: next};
      });
      // scroll to bottom on each reveal
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }, 400);
    return () => window.clearTimeout(timer);
  }, [typingReveal]);

  useEffect(() => {
    if (!isInputFocused) return;
    const timer = window.setTimeout(() => {
      const el = listRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isInputFocused]);

  useEffect(() => {
    if (!settings.offlineMode) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(id);
  }, [settings.offlineMode]);

  const offlineElapsed = useMemo(() => {
    const started = settings.offlineStartedAt ?? nowMs;
    const totalMinutes = Math.max(0, Math.floor((nowMs - started) / 60000));
    return {
      hours: Math.floor(totalMinutes / 60),
      minutes: totalMinutes % 60,
    };
  }, [settings.offlineStartedAt, nowMs]);

  const handleToggleOfflineCard = () => {
    if (!offlineCardExpanded) {
      setEditLocation(settings.offlineLocation || '公寓客厅');
      setEditHours(String(offlineElapsed.hours));
      setEditMinutes(String(offlineElapsed.minutes));
      setOfflineCardExpanded(true);
    } else {
      setOfflineCardExpanded(false);
    }
  };

  const handleSaveOfflineEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, Number.parseInt(editHours, 10) || 0);
    const m = Math.max(0, Math.min(59, Number.parseInt(editMinutes, 10) || 0));
    const startedAt = Date.now() - (h * 3600000 + m * 60000);
    setNowMs(Date.now());
    onUpdateSettings({
      offlineLocation: editLocation.trim() || '公寓客厅',
      offlineStartedAt: startedAt,
    });
    setOfflineCardExpanded(false);
  };

  const handleLeaveOfflineMode = () => {
    onUpdateSettings({offlineMode: false});
    setOfflineCardExpanded(false);
    onAddSystemTip?.('*结束见面*');
  };

  const handleToggleOfflineButton = () => {
    if (settings.offlineMode) {
      onUpdateSettings({offlineMode: false});
      setOfflineCardExpanded(false);
      onAddSystemTip?.('*结束见面*');
    } else {
      const now = Date.now();
      setNowMs(now);
      onUpdateSettings({
        offlineMode: true,
        offlineChatStyle: settings.offlineChatStyle || 'novel',
        offlineLocation: settings.offlineLocation || '公寓客厅',
        offlineStartedAt: now,
      });
      setOfflineCardExpanded(false);
      onAddSystemTip?.('*见面中*');
    }
    setComposerDrawer('none');
  };

  useEffect(() => {
    if (!inCall) return;
    setCallSeconds(0);
    setCallMuted(false);
    const id = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [inCall]);

  const handleRightButtonClick = () => {
    const wrapOfflineDraft = () => {
      const t = draft.trim();
      if (!t) return;
      if (settings.offlineMode && narrationMode) {
        onSendMessage(`「${t}」`);
      } else if (settings.offlineMode) {
        onSendMessage(`\u201c${t}\u201d`);
      } else {
        onSendMessage();
      }
      setComposerDrawer('none');
    };

    if (isInputFocused) {
      if (draft.trim()) {
        wrapOfflineDraft();
      }
      return;
    }
    if (draft.trim()) {
      wrapOfflineDraft();
    } else {
      setComposerDrawer('none');
      onTriggerAi?.();
    }
  };

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f3f3f4] text-[#1c1c1e]">
      {/* Top Frosted Header (matches IMG_6161) */}
      <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 bg-[#f3f3f4]/88 px-3.5 pb-2.5 pt-3 backdrop-blur-md">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回消息列表"
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-white text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition hover:bg-[#fafafa] active:scale-95"
          >
            <ChevronLeft className="h-[20px] w-[20px]" strokeWidth={2.2} />
          </button>

          {onAvatarClick ? (
            <button
              type="button"
              onClick={onAvatarClick}
              aria-label="编辑小柚档案"
              className="shrink-0 rounded-full transition active:scale-95"
            >
              <AvatarCircle
                src={contactAvatar}
                alt={contactName}
                sizeClass="h-[38px] w-[38px]"
              />
            </button>
          ) : (
            <AvatarCircle
              src={contactAvatar}
              alt={contactName}
              sizeClass="h-[38px] w-[38px]"
            />
          )}

          <div className="min-w-0 flex-1">
            <div className="truncate text-[calc(15.5px*var(--os-font-scale,1))] font-bold leading-tight text-[#1c1c1e]">
              {contactName}
            </div>
            <div className="mt-0.5 truncate text-[calc(11.5px*var(--os-font-scale,1))] leading-tight text-[#8a8a8f]">
              {isAiGenerating ? '对方正在输入...' : contactStatus}
            </div>
          </div>
        </div>

        {/* Right Floating Action Circles */}
        <div className="flex shrink-0 items-center gap-1.5">
          {onAvatarClick && (
            <button
              type="button"
              onClick={() => setShowWorkModeModal(true)}
              aria-label="工作模式设置"
              className={`flex h-[36px] w-[36px] items-center justify-center rounded-full shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition active:scale-95 ${
                settings.workModeEnabled
                  ? 'bg-[#fff4e6] ring-1 ring-[#f5c77e] text-[#e08c1e]'
                  : 'bg-white text-[#1c1c1e] hover:bg-[#fafafa]'
              }`}
            >
              <Wrench className="h-[16px] w-[16px]" strokeWidth={2} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setInCall(true)}
            aria-label="语音通话"
            className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-white text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition hover:bg-[#fafafa] active:scale-95"
          >
            <Phone className="h-[16px] w-[16px]" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={() => {
              inputRef.current?.blur();
              setSidebarOpen((v) => !v);
            }}
            aria-label="打开聊天设置侧边栏"
            aria-expanded={sidebarOpen}
            className={`flex h-[36px] w-[36px] items-center justify-center rounded-full shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition active:scale-95 ${
              sidebarOpen
                ? 'bg-[#edf4fc] ring-1 ring-[#bdd4ee]'
                : 'bg-white hover:bg-[#fafafa]'
            }`}
          >
            <WhiteCloudGlyph className="h-[20px] w-[20px]" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="个人主页"
            className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-white text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition hover:bg-[#fafafa] active:scale-95"
          >
            <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={2.1} />
          </button>
        </div>
      </header>

      {/* Offline Mode Location & Duration Bar (right below header) */}
      {settings.offlineMode && (
        <div className="relative z-20 shrink-0 border-b border-t border-black/[0.06] bg-[#f3f3f4]/95 backdrop-blur-md">
          <button
            type="button"
            onClick={handleToggleOfflineCard}
            aria-expanded={offlineCardExpanded}
            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-black/[0.02] active:bg-black/[0.04]"
          >
            <span className="min-w-0 truncate text-[calc(13.5px*var(--os-font-scale,1))] font-normal text-[#66686e]">
              {settings.offlineLocation?.trim() || '公寓客厅'}
            </span>
            <span className="shrink-0 text-[calc(13.5px*var(--os-font-scale,1))] font-normal text-[#66686e] tabular-nums">
              见面{offlineElapsed.hours}小时{offlineElapsed.minutes}分钟
            </span>
          </button>

          {offlineCardExpanded && (
            <form
              onSubmit={handleSaveOfflineEdit}
              className="animate-os-fade-in border-t border-black/[0.05] bg-white/95 px-4 pb-3.5 pt-3 shadow-[0_6px_18px_rgba(0,0,0,0.05)]"
            >
              <div className="flex flex-col gap-2.5">
                <label className="block">
                  <span className="text-[calc(11.5px*var(--os-font-scale,1))] font-medium text-[#8a8a8f]">
                    地点
                  </span>
                  <input
                    type="text"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    placeholder="输入见面地点，如：维也纳·公寓客厅"
                    className="mt-1 h-[38px] w-full rounded-[10px] bg-[#f3f3f4] px-3 text-[max(16px,calc(15px*var(--os-font-scale,1)))] text-[#1c1c1e] placeholder:text-[calc(13.5px*var(--os-font-scale,1))] placeholder-[#9a9aa0] focus:outline-none"
                  />
                </label>

                <div>
                  <span className="text-[calc(11.5px*var(--os-font-scale,1))] font-medium text-[#8a8a8f]">
                    见面时长
                  </span>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="flex flex-1 items-center gap-1.5 rounded-[10px] bg-[#f3f3f4] px-3 py-1.5">
                      <input
                        type="number"
                        min={0}
                        value={editHours}
                        onChange={(e) => setEditHours(e.target.value)}
                        aria-label="见面小时数"
                        className="w-full bg-transparent text-[max(16px,calc(15px*var(--os-font-scale,1)))] text-[#1c1c1e] tabular-nums focus:outline-none"
                      />
                      <span className="shrink-0 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                        小时
                      </span>
                    </div>
                    <div className="flex flex-1 items-center gap-1.5 rounded-[10px] bg-[#f3f3f4] px-3 py-1.5">
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={editMinutes}
                        onChange={(e) => setEditMinutes(e.target.value)}
                        aria-label="见面分钟数"
                        className="w-full bg-transparent text-[max(16px,calc(15px*var(--os-font-scale,1)))] text-[#1c1c1e] tabular-nums focus:outline-none"
                      />
                      <span className="shrink-0 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                        分钟
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLeaveOfflineMode}
                    className="h-[36px] flex-1 rounded-[10px] border border-black/[0.08] bg-white text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#3a3a3c] transition hover:bg-[#f5f5f7] active:scale-[0.98]"
                  >
                    离开
                  </button>
                  <button
                    type="submit"
                    className="h-[36px] flex-1 rounded-[10px] bg-[#1c1c1e] text-[calc(13px*var(--os-font-scale,1))] font-medium text-white transition hover:bg-[#2c2c2e] active:scale-[0.98]"
                  >
                    保存
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Active Magic Card Floating Pill (matches IMG_6161) */}
      {activeMagic && (
        <div className="pointer-events-none relative z-20 flex shrink-0 justify-center px-4 pt-2">
          <div className="animate-os-fade-in pointer-events-auto flex items-center gap-2.5 rounded-full bg-white/95 py-1.5 pl-3.5 pr-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.09)] backdrop-blur-md">
            <FileText
              className="h-[14px] w-[14px] shrink-0 text-[#4e5056]"
              strokeWidth={1.9}
            />
            <span className="whitespace-nowrap text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#2c2c2e] tabular-nums">
              {activeMagic.title} · 剩余 {activeMagic.remainingTurns} 轮
            </span>
            <button
              type="button"
              onClick={onDismissMagic}
              className="whitespace-nowrap rounded-full bg-[#1f2023] px-3 py-1 text-[calc(11.5px*var(--os-font-scale,1))] font-semibold text-white transition hover:bg-[#323338] active:scale-95"
            >
              解除魔法
            </button>
          </div>
        </div>
      )}

      {/* Message Stream */}
      <main
        ref={listRef}
        onClick={() => {
          if (composerDrawer !== 'none') setComposerDrawer('none');
          if (offlineCardExpanded) setOfflineCardExpanded(false);
          if (isInputFocused) inputRef.current?.blur();
        }}
        className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-3.5 pb-4 pt-3"
      >
        {messages.map((msg, index) => {
          const prevMsg = index > 0 ? messages[index - 1] : null;
          const msgTs = msg.timestamp;
          const prevTs = prevMsg?.timestamp;
          const shouldShowTimestamp =
            !msg.hideTimestamp &&
            Boolean(msgTs) &&
            (!prevMsg || !prevTs || (msgTs! - prevTs!) >= 8 * 60 * 1000);

          const renderTimestampPill = () => {
            if (!shouldShowTimestamp || !msgTs) return null;
            return (
              <div className="my-1.5 flex justify-center">
                <button
                  type="button"
                  onPointerDown={() => {
                    if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                    longPressTimerRef.current = window.setTimeout(() => {
                      setContextMenuMsgId(msg.id);
                      longPressTimerRef.current = null;
                    }, 400);
                  }}
                  onPointerUp={() => {
                    if (longPressTimerRef.current !== null) {
                      clearTimeout(longPressTimerRef.current);
                      longPressTimerRef.current = null;
                    }
                  }}
                  onPointerLeave={() => {
                    if (longPressTimerRef.current !== null) {
                      clearTimeout(longPressTimerRef.current);
                      longPressTimerRef.current = null;
                    }
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  className="select-none rounded-full bg-black/[0.06] px-3 py-1 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f] transition active:scale-95"
                >
                  {formatWechatTimestamp(msgTs)}
                </button>
              </div>
            );
          };

          if (msg.sender === 'system') {
            const rawText = msg.text || '';
            const cleanedText = rawText.replace(/^\*+|\*+$/g, '');
            return (
              <React.Fragment key={msg.id}>
                {renderTimestampPill()}
                <div className="my-1.5 flex justify-center">
                  <button
                    type="button"
                    onPointerDown={() => {
                      if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                      longPressTimerRef.current = window.setTimeout(() => {
                        setContextMenuMsgId(msg.id);
                        longPressTimerRef.current = null;
                      }, 400);
                    }}
                    onPointerUp={() => {
                      if (longPressTimerRef.current !== null) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onPointerLeave={() => {
                      if (longPressTimerRef.current !== null) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className="select-none rounded-full bg-black/[0.05] px-3 py-1 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f] transition active:scale-95"
                  >
                    *{cleanedText}*
                  </button>
                </div>
              </React.Fragment>
            );
          }

          if (msg.sender === 'me' && msg.magicCard) {
            return (
              <React.Fragment key={msg.id}>
                {renderTimestampPill()}
                <div className="flex items-start justify-end gap-2.5">
                <div className="w-[228px] overflow-hidden rounded-[20px] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                  <div className="px-4 pb-3 pt-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#f2f2f4] text-[#3a3a3c]">
                        <FileText className="h-[16px] w-[16px]" strokeWidth={1.9} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[calc(14.5px*var(--os-font-scale,1))] font-semibold leading-tight text-[#1c1c1e]">
                          魔法卡
                        </div>
                        <div className="mt-0.5 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                          你施加了魔法
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 text-[calc(15px*var(--os-font-scale,1))] font-bold text-[#1c1c1e]">
                      {msg.magicCard.title}
                    </div>
                    <p className="mt-0.5 text-[calc(12.5px*var(--os-font-scale,1))] leading-snug text-[#8a8a8f]">
                      {msg.magicCard.description}
                    </p>
                  </div>
                  <div className="border-t border-[#f0f0f2] px-4 py-2 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f] tabular-nums">
                    持续 {msg.magicCard.turns} 轮
                  </div>
                </div>

                <AvatarCircle
                  src={myAvatar}
                  alt="我"
                  sizeClass="h-[36px] w-[36px]"
                  pinkFallback
                />
              </div>
            </React.Fragment>
          );
        }

        if (msg.sender === 'me') {
          // Image message (real data or placeholder waiting for IDB hydration)
          if (msg.imageUrl) {
            const isPlaceholder = msg.imageUrl === '__idb_image__';
            return (
              <React.Fragment key={msg.id}>
                {renderTimestampPill()}
                <div className="flex items-start justify-end gap-2.5">
                  <div
                    onPointerDown={() => {
                      if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                      longPressTimerRef.current = window.setTimeout(() => {
                        setTargetDeleteBubble({msgId: msg.id});
                        longPressTimerRef.current = null;
                      }, 550);
                    }}
                    onPointerUp={() => { if (longPressTimerRef.current !== null) { clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; } }}
                    onPointerLeave={() => { if (longPressTimerRef.current !== null) { clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; } }}
                    onContextMenu={(e) => e.preventDefault()}
                    className="max-w-[65%] select-none overflow-hidden rounded-[14px] shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition active:scale-[0.98]"
                  >
                    {isPlaceholder
                      ? <div className="flex h-[120px] w-[120px] items-center justify-center bg-[#e8e8e8]" aria-label="图片加载中"><svg className="h-8 w-8 text-[#c0c0c0]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" /><path d="M21 15l-5-5L5 21" /></svg></div>
                      : <img src={msg.imageUrl} alt="发送的图片" className="block w-full" draggable={false} />}
                  </div>
                  <AvatarCircle src={myAvatar} alt="我" sizeClass="h-[36px] w-[36px]" pinkFallback />
                </div>
              </React.Fragment>
            );
          }

          const segments = msg.heartColor
            ? []
            : parseBubbleSegments(msg.text || '');

          return (
            <React.Fragment key={msg.id}>
              {renderTimestampPill()}
              {msg.heartColor ? (
                <div className="flex items-start justify-end gap-2.5">
                  <div
                    onPointerDown={() => {
                      if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                      longPressTimerRef.current = window.setTimeout(() => {
                        setTargetDeleteBubble({msgId: msg.id});
                        longPressTimerRef.current = null;
                      }, 550);
                    }}
                    onPointerUp={() => {
                      if (longPressTimerRef.current !== null) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onPointerLeave={() => {
                      if (longPressTimerRef.current !== null) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className="relative max-w-[72%] select-none rounded-[14px] bg-[#ececef] px-3.5 py-2.5 text-[calc(14.5px*var(--os-font-scale,1))] leading-[1.48] text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition active:scale-[0.98]"
                    style={{fontSize: settings.bubbleFontSize ? `${settings.bubbleFontSize}px` : undefined, color: settings.bubbleFontColor}}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -right-[5px] top-[12px] h-0 w-0 border-y-[5px] border-l-[6px] border-y-transparent border-l-[#ececef]"
                    />
                    <HeartGlyph color={msg.heartColor} className="h-5 w-5" />
                  </div>
                  <AvatarCircle
                    src={myAvatar}
                    alt="我"
                    sizeClass="h-[36px] w-[36px]"
                    pinkFallback
                  />
                </div>
              ) : (
                segments.map((seg, segIdx) => {
                  if (seg.type === 'red_packet' && seg.redPacket) {
                    const isAccepted = Boolean(seg.redPacket.accepted);
                    return (
                      <div key={`${msg.id}-rp-${segIdx}`} className="flex items-start justify-end gap-2.5">
                        <div
                          onClick={() => {
                            setViewingRedPacket({
                              msgId: msg.id,
                              rawText: seg.text,
                              amount: seg.redPacket!.amount,
                              memo: seg.redPacket!.memo,
                              accepted: isAccepted,
                              sender: 'me',
                            });
                          }}
                          onPointerDown={() => {
                            if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = window.setTimeout(() => {
                              setTargetDeleteBubble({
                                msgId: msg.id,
                                text: segments.length > 1 ? seg.text : undefined,
                              });
                              longPressTimerRef.current = null;
                            }, 550);
                          }}
                          onPointerUp={() => {
                            if (longPressTimerRef.current !== null) {
                              clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = null;
                            }
                          }}
                          onPointerLeave={() => {
                            if (longPressTimerRef.current !== null) {
                              clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = null;
                            }
                          }}
                          onContextMenu={(e) => e.preventDefault()}
                          className={`w-[228px] cursor-pointer overflow-hidden rounded-[14px] select-none transition active:scale-[0.98] ${
                            isAccepted
                              ? 'shadow-[0_1px_4px_rgba(0,0,0,0.06)] opacity-85'
                              : 'shadow-[0_2px_8px_rgba(230,115,40,0.16)]'
                          }`}
                        >
                          <div
                            className={`flex items-center gap-3 px-3.5 py-3.5 text-white ${
                              isAccepted
                                ? 'bg-gradient-to-br from-[#f8ca9e] to-[#f4ba82]'
                                : 'bg-gradient-to-br from-[#f29538] to-[#eb7728]'
                            }`}
                          >
                            <div
                              className={`flex h-[38px] w-[30px] shrink-0 items-center justify-center rounded-[5px] shadow-xs relative overflow-hidden ${
                                isAccepted ? 'bg-[#e68a84]' : 'bg-[#d92b28]'
                              }`}
                            >
                              <div className="absolute top-0 inset-x-0 h-[12px] rounded-b-full bg-white/20" />
                              <span
                                className={`relative z-10 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                                  isAccepted
                                    ? 'bg-[#fae3a7] text-[#c7716e]'
                                    : 'bg-[#f5cc69] text-[#c42420]'
                                }`}
                              >
                                福
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[calc(15.5px*var(--os-font-scale,1))] font-medium">
                                {seg.redPacket.memo}
                              </div>
                              {isAccepted && (
                                <div className="mt-0.5 text-[calc(11.5px*var(--os-font-scale,1))] text-white/90">
                                  已被接受
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="bg-[#fdf6ea] px-3.5 py-1.5 text-[calc(11.5px*var(--os-font-scale,1))] text-[#a67638]">
                            微信红包
                          </div>
                        </div>

                        <AvatarCircle
                          src={myAvatar}
                          alt="我"
                          sizeClass="h-[36px] w-[36px]"
                          pinkFallback
                        />
                      </div>
                    );
                  }
                  if (seg.type === 'narration') {
                    const _msK = msKey(msg.id, seg.text);
                    return (
                      <div
                        key={`${msg.id}-nar-${segIdx}`}
                        className={`flex items-center gap-2 px-6 py-1.5${multiSelectMode ? ' cursor-pointer' : ''}`}
                        onClick={multiSelectMode ? () => msToggle(_msK) : undefined}
                        onPointerDown={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = window.setTimeout(() => {
                            setTargetDeleteBubble({
                              msgId: msg.id,
                              text: segments.length > 1 ? seg.text : undefined,
                            });
                            longPressTimerRef.current = null;
                          }, 550);
                        }}
                        onPointerUp={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) {
                            clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onPointerLeave={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) {
                            clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        {multiSelectMode && (
                          multiSelectedKeys.has(_msK)
                            ? <CheckCircle2 className="h-[22px] w-[22px] shrink-0 text-[#1c1c1e]" strokeWidth={2} />
                            : <Circle className="h-[22px] w-[22px] shrink-0 text-[#c7c7cc]" strokeWidth={1.6} />
                        )}
                        <p className="flex-1 select-none text-center text-[calc(13.5px*var(--os-font-scale,1))] italic leading-[1.7] text-[#8a8a8f] transition active:scale-[0.98]" style={{fontSize: settings.userNarrationFontSize ? `${settings.userNarrationFontSize}px` : undefined, color: settings.userNarrationFontColor}}>
                          {seg.text}
                        </p>
                      </div>
                    );
                  }
                  if (seg.type === 'text') {
                    return (
                      <div key={`${msg.id}-txt-${segIdx}`} className="flex justify-end pr-[46px]">
                        <span className="max-w-[72%] text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]" style={{fontSize: settings.actionDescFontSize ? `${settings.actionDescFontSize}px` : undefined, color: settings.actionDescFontColor}}>
                          {seg.text}
                        </span>
                      </div>
                    );
                  }
                  return (() => {
                    const _msK = msKey(msg.id, seg.text);
                    return (
                    <div key={`${msg.id}-b-${segIdx}`} className="flex items-start justify-end gap-2.5">
                      {multiSelectMode && (
                        <button type="button" onClick={() => msToggle(_msK)} className="mt-2 shrink-0">
                          {multiSelectedKeys.has(_msK)
                            ? <CheckCircle2 className="h-[22px] w-[22px] text-[#1c1c1e]" strokeWidth={2} />
                            : <Circle className="h-[22px] w-[22px] text-[#c7c7cc]" strokeWidth={1.6} />}
                        </button>
                      )}
                      <div
                        onClick={multiSelectMode ? () => msToggle(_msK) : undefined}
                        onPointerDown={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = window.setTimeout(() => {
                            setTargetDeleteBubble({
                              msgId: msg.id,
                              text: segments.length > 1 ? seg.text : undefined,
                            });
                            longPressTimerRef.current = null;
                          }, 550);
                        }}
                        onPointerUp={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) {
                            clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onPointerLeave={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) {
                            clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onContextMenu={(e) => e.preventDefault()}
                        className={`relative max-w-[72%] select-none rounded-[14px] bg-[#ececef] px-3.5 py-2.5 text-[calc(14.5px*var(--os-font-scale,1))] leading-[1.48] text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition active:scale-[0.98]${multiSelectMode ? ' cursor-pointer' : ''}`}
                        style={{fontSize: settings.bubbleFontSize ? `${settings.bubbleFontSize}px` : undefined, color: settings.bubbleFontColor}}
                      >
                        <span
                          aria-hidden="true"
                          className="absolute -right-[5px] top-[12px] h-0 w-0 border-y-[5px] border-l-[6px] border-y-transparent border-l-[#ececef]"
                        />
                        {seg.text}
                      </div>

                      <AvatarCircle
                        src={myAvatar}
                        alt="我"
                        sizeClass="h-[36px] w-[36px]"
                        pinkFallback
                      />
                    </div>
                    );
                  })();
                })
              )}
            </React.Fragment>
          );
        }

        const aiRawText = msg.text || '';
        const {mindCard: parsedMindCard, cleanText: aiCleanText} = parseMindCard(aiRawText);
        const resolvedMindCard = msg.mindCard || parsedMindCard;
        const aiSegments = msg.heartColor
          ? []
          : msg.skipBubbleParse
            ? [{type: 'bubble' as const, text: aiCleanText}]
            : parseBubbleSegments(aiCleanText);

        return (
          <React.Fragment key={msg.id}>
            {renderTimestampPill()}
            {msg.heartColor ? (
              <div className="flex items-start justify-start gap-2.5">
                <AvatarCircle
                  src={contactAvatar}
                  alt={contactName}
                  sizeClass="h-[36px] w-[36px]"
                />
                <div className="flex max-w-[74%] flex-col items-start gap-1.5">
                  <div
                    onPointerDown={() => {
                      if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                      longPressTimerRef.current = window.setTimeout(() => {
                        setTargetDeleteBubble({msgId: msg.id});
                        longPressTimerRef.current = null;
                      }, 550);
                    }}
                    onPointerUp={() => {
                      if (longPressTimerRef.current !== null) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onPointerLeave={() => {
                      if (longPressTimerRef.current !== null) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className="relative select-none rounded-[14px] bg-white px-3.5 py-2.5 text-[calc(14.5px*var(--os-font-scale,1))] leading-[1.48] text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition active:scale-[0.98]"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-[5px] top-[12px] h-0 w-0 border-y-[5px] border-r-[6px] border-y-transparent border-r-white"
                    />
                    <HeartGlyph color={msg.heartColor} className="h-5 w-5" />
                  </div>
                </div>
              </div>
            ) : (
              (() => {
                // Sequential reveal: compute how many renderable segments to show
                let revealLimit = Infinity;
                if (typingReveal && typingReveal.msgId === msg.id) {
                  revealLimit = typingReveal.count;
                }
                let renderableIdx = 0;
                return aiSegments.map((seg, segIdx) => {
                  // Count renderable segments (bubble/narration/red_packet)
                  if (seg.type === 'bubble' || seg.type === 'narration' || seg.type === 'red_packet') {
                    renderableIdx++;
                    if (renderableIdx > revealLimit) return null;
                  }
                if (seg.type === 'red_packet' && seg.redPacket) {
                  const isAccepted = Boolean(seg.redPacket.accepted);
                  return (
                    <div key={`${msg.id}-rp-${segIdx}`} className="flex items-start justify-start gap-2.5">
                      <AvatarCircle
                        src={contactAvatar}
                        alt={contactName}
                        sizeClass="h-[36px] w-[36px]"
                      />
                      <div className="flex flex-col items-start gap-1.5">
                        <div
                          onClick={() => {
                            setViewingRedPacket({
                              msgId: msg.id,
                              rawText: seg.text,
                              amount: seg.redPacket!.amount,
                              memo: seg.redPacket!.memo,
                              accepted: isAccepted,
                              sender: 'them',
                            });
                          }}
                          onPointerDown={() => {
                            if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = window.setTimeout(() => {
                              setTargetDeleteBubble({
                                msgId: msg.id,
                                text: aiSegments.length > 1 ? seg.text : undefined,
                              });
                              longPressTimerRef.current = null;
                            }, 550);
                          }}
                          onPointerUp={() => {
                            if (longPressTimerRef.current !== null) {
                              clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = null;
                            }
                          }}
                          onPointerLeave={() => {
                            if (longPressTimerRef.current !== null) {
                              clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = null;
                            }
                          }}
                          onContextMenu={(e) => e.preventDefault()}
                          className={`w-[228px] cursor-pointer overflow-hidden rounded-[14px] select-none transition active:scale-[0.98] ${
                            isAccepted
                              ? 'shadow-[0_1px_4px_rgba(0,0,0,0.06)] opacity-85'
                              : 'shadow-[0_2px_8px_rgba(230,115,40,0.16)]'
                          }`}
                        >
                          <div
                            className={`flex items-center gap-3 px-3.5 py-3.5 text-white ${
                              isAccepted
                                ? 'bg-gradient-to-br from-[#f8ca9e] to-[#f4ba82]'
                                : 'bg-gradient-to-br from-[#f29538] to-[#eb7728]'
                            }`}
                          >
                            <div
                              className={`flex h-[38px] w-[30px] shrink-0 items-center justify-center rounded-[5px] shadow-xs relative overflow-hidden ${
                                isAccepted ? 'bg-[#e68a84]' : 'bg-[#d92b28]'
                              }`}
                            >
                              <div className="absolute top-0 inset-x-0 h-[12px] rounded-b-full bg-white/20" />
                              <span
                                className={`relative z-10 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                                  isAccepted
                                    ? 'bg-[#fae3a7] text-[#c7716e]'
                                    : 'bg-[#f5cc69] text-[#c42420]'
                                }`}
                              >
                                福
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[calc(15.5px*var(--os-font-scale,1))] font-medium">
                                {seg.redPacket.memo}
                              </div>
                              {isAccepted && (
                                <div className="mt-0.5 text-[calc(11.5px*var(--os-font-scale,1))] text-white/90">
                                  已被接受
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="bg-[#fdf6ea] px-3.5 py-1.5 text-[calc(11.5px*var(--os-font-scale,1))] text-[#a67638]">
                            微信红包
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }
                if (seg.type === 'narration') {
                  const _msK = msKey(msg.id, seg.text);
                  return (
                    <div
                      key={`${msg.id}-nar-${segIdx}`}
                      className={`flex items-center gap-2 px-6 py-1.5${multiSelectMode ? ' cursor-pointer' : ''}`}
                      onClick={multiSelectMode ? () => msToggle(_msK) : undefined}
                      onPointerDown={multiSelectMode ? undefined : () => {
                        if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = window.setTimeout(() => {
                          setTargetDeleteBubble({
                            msgId: msg.id,
                            text: seg.text,
                          });
                          longPressTimerRef.current = null;
                        }, 550);
                      }}
                      onPointerUp={multiSelectMode ? undefined : () => {
                        if (longPressTimerRef.current !== null) {
                          clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = null;
                        }
                      }}
                      onPointerLeave={multiSelectMode ? undefined : () => {
                        if (longPressTimerRef.current !== null) {
                          clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = null;
                        }
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      {multiSelectMode && (
                        multiSelectedKeys.has(_msK)
                          ? <CheckCircle2 className="h-[22px] w-[22px] shrink-0 text-[#1c1c1e]" strokeWidth={2} />
                          : <Circle className="h-[22px] w-[22px] shrink-0 text-[#c7c7cc]" strokeWidth={1.6} />
                      )}
                      <p className="flex-1 select-none text-center text-[calc(13.5px*var(--os-font-scale,1))] italic leading-[1.7] text-[#8a8a8f] transition active:scale-[0.98]" style={{fontSize: settings.aiNarrationFontSize ? `${settings.aiNarrationFontSize}px` : undefined, color: settings.aiNarrationFontColor}}>
                        {seg.text}
                      </p>
                    </div>
                  );
                }
                if (seg.type === 'text') {
                  return (
                    <div key={`${msg.id}-txt-${segIdx}`} className="flex justify-start pl-[46px]">
                      <span className="max-w-[74%] text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]" style={{fontSize: settings.actionDescFontSize ? `${settings.actionDescFontSize}px` : undefined, color: settings.actionDescFontColor}}>
                        {seg.text}
                      </span>
                    </div>
                  );
                }
                return (() => {
                  const _msK = msKey(msg.id, seg.text);
                  return (
                  <div key={`${msg.id}-b-${segIdx}`} className="flex items-start justify-start gap-2.5">
                    {multiSelectMode && (
                      <button type="button" onClick={() => msToggle(_msK)} className="mt-2 shrink-0">
                        {multiSelectedKeys.has(_msK)
                          ? <CheckCircle2 className="h-[22px] w-[22px] text-[#1c1c1e]" strokeWidth={2} />
                          : <Circle className="h-[22px] w-[22px] text-[#c7c7cc]" strokeWidth={1.6} />}
                      </button>
                    )}
                    <AvatarCircle
                      src={contactAvatar}
                      alt={contactName}
                      sizeClass="h-[36px] w-[36px]"
                    />
                    <div className="flex max-w-[74%] flex-col items-start gap-1.5">
                      <div
                        onClick={multiSelectMode ? () => msToggle(_msK) : () => {
                          if (segIdx === aiSegments.length - 1 && resolvedMindCard) {
                            setViewingMindCard({msgId: msg.id, data: resolvedMindCard!});
                          }
                        }}
                        onPointerDown={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = window.setTimeout(() => {
                            setTargetDeleteBubble({
                              msgId: msg.id,
                              text: seg.text,
                            });
                            longPressTimerRef.current = null;
                          }, 550);
                        }}
                        onPointerUp={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) {
                            clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onPointerLeave={multiSelectMode ? undefined : () => {
                          if (longPressTimerRef.current !== null) {
                            clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onContextMenu={(e) => e.preventDefault()}
                        className={`relative select-none rounded-[14px] bg-white px-3.5 py-2.5 text-[calc(14.5px*var(--os-font-scale,1))] leading-[1.48] text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition active:scale-[0.98]${multiSelectMode ? ' cursor-pointer' : segIdx === aiSegments.length - 1 && resolvedMindCard ? ' cursor-pointer' : ''}`}
                        style={{fontSize: settings.bubbleFontSize ? `${settings.bubbleFontSize}px` : undefined, color: settings.bubbleFontColor}}
                      >
                        <span
                          aria-hidden="true"
                          className="absolute -left-[5px] top-[12px] h-0 w-0 border-y-[5px] border-r-[6px] border-y-transparent border-r-white"
                        />
                        {seg.text}
                        {/* Mind card dot indicator on the last bubble */}
                        {segIdx === aiSegments.length - 1 && resolvedMindCard && (
                          <span
                            aria-label="有心声"
                            className="absolute -right-1 -top-1 flex h-[18px] w-[18px] items-center justify-center pointer-events-none"
                          >
                            <span className="block h-[9px] w-[9px] rounded-full bg-[#e88da0] shadow-[0_0_3px_rgba(232,141,160,0.5)]" />
                          </span>
                        )}
                      </div>

                      {segIdx === aiSegments.length - 1 && msg.translation && (
                        <div className="w-full overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                          <div className="px-3.5 py-2 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#2c2c2e]">
                            {msg.translation}
                          </div>
                          <div className="flex items-center gap-1 border-t border-[#f2f2f4] px-3.5 py-1.5 text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">
                            <Check className="h-[12px] w-[12px] text-[#9a9aa0]" strokeWidth={2.2} />
                            <span>翻译完成</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  );
                })()
              }).filter(Boolean);
              })()
            )}
          </React.Fragment>
        );
        })}
      </main>

      {/* Multi-Select Floating Toolbar */}
      {multiSelectMode && (
        <div className="shrink-0 animate-os-fade-in border-t border-[#f0f0f2] bg-white/95 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
              已选 {multiSelectedKeys.size} 条
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  // Select all selectable bubbles
                  const allKeys = new Set<string>();
                  messages.forEach((m) => {
                    if (m.sender === 'system') return;
                    const segs = parseBubbleSegments(m.text || '');
                    segs.forEach((s) => {
                      if (s.type === 'bubble' || s.type === 'narration') {
                        allKeys.add(msKey(m.id, s.text));
                      }
                    });
                  });
                  setMultiSelectedKeys(allKeys);
                }}
                className="rounded-full bg-[#f3f3f4] px-3.5 py-2 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#e9e9eb] active:scale-95"
              >
                全选
              </button>
              <button
                type="button"
                disabled={multiSelectedKeys.size === 0}
                onClick={() => {
                  if (multiSelectedKeys.size === 0) return;
                  const items: Array<{msgId: string; text?: string}> = [];
                  multiSelectedKeys.forEach((key) => {
                    const sep = key.indexOf('::');
                    if (sep > -1) {
                      items.push({msgId: key.slice(0, sep), text: key.slice(sep + 2)});
                    } else {
                      items.push({msgId: key});
                    }
                  });
                  onBatchDeleteMessages?.(items);
                  msExit();
                }}
                className="rounded-full bg-[#e5484d] px-3.5 py-2 text-[calc(13px*var(--os-font-scale,1))] font-semibold text-white transition hover:bg-[#d13438] active:scale-95 disabled:opacity-40"
              >
                <span className="flex items-center gap-1.5">
                  <Trash2 className="h-[14px] w-[14px]" strokeWidth={2} />
                  删除
                </span>
              </button>
              <button
                type="button"
                onClick={msExit}
                className="rounded-full bg-[#f3f3f4] px-3.5 py-2 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#e9e9eb] active:scale-95"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expandable Composer Drawers (+ / Emoji / Magic Card) */}
      {composerDrawer === 'plus' && (
        <div className="animate-os-fade-in shrink-0 px-3.5 pb-2">
          <div className="grid grid-cols-5 gap-2 rounded-[20px] bg-white p-2.5 shadow-[0_6px_22px_rgba(0,0,0,0.07)]">
            <button
              type="button"
              onClick={() => setComposerDrawer('magic')}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <FileText className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>魔法卡</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSendHeart();
                setComposerDrawer('none');
              }}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <Heart className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>发送爱心</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setComposerDrawer('none');
                setInCall(true);
              }}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <Phone className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>语音通话</span>
            </button>

            <button
              type="button"
              onClick={() => { setRerollInstruction(''); setShowRerollModal(true); setComposerDrawer('none'); }}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <RotateCcw className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>重回</span>
            </button>

            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <Camera className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>相机</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRedPacketAmount('');
                setRedPacketMemo('');
                setShowRedPacketModal(true);
                setComposerDrawer('none');
              }}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <Gift className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>红包</span>
            </button>

            <button
              type="button"
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <ArrowLeftRight className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>转账</span>
            </button>

            <button
              type="button"
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <MapPin className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>位置</span>
            </button>

            <button
              type="button"
              onClick={handleToggleOfflineButton}
              aria-pressed={Boolean(settings.offlineMode)}
              className={`flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] text-[calc(10.5px*var(--os-font-scale,1))] font-medium transition active:scale-95 ${
                settings.offlineMode
                  ? 'bg-[#1c1c1e] text-white'
                  : 'bg-[#f6f6f8] text-[#1c1c1e] hover:bg-[#ededf0]'
              }`}
            >
              <Users
                className={`h-[17px] w-[17px] ${
                  settings.offlineMode ? 'text-white' : 'text-[#2c2c2e]'
                }`}
                strokeWidth={1.8}
              />
              <span>线下</span>
            </button>

            <button
              type="button"
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <Package className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>道具</span>
            </button>
          </div>
        </div>
      )}

      {composerDrawer === 'emoji' && (
        <div className="animate-os-fade-in shrink-0 px-3.5 pb-2">
          <div className="grid grid-cols-6 gap-1.5 rounded-[22px] bg-white p-2.5 shadow-[0_6px_22px_rgba(0,0,0,0.07)]">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onDraftChange(`${draft}${emoji}`)}
                className="flex h-[38px] items-center justify-center rounded-[12px] text-[calc(20px*var(--os-font-scale,1))] transition hover:bg-[#f3f3f4] active:scale-90"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {composerDrawer === 'magic' && (
        <div className="animate-os-fade-in shrink-0 px-3.5 pb-2">
          <div className="rounded-[22px] bg-white p-3.5 shadow-[0_6px_22px_rgba(0,0,0,0.07)]">
            <div className="mb-2.5 flex items-center justify-between px-0.5">
              <span className="text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                选择魔法卡
              </span>
              <button
                type="button"
                onClick={() => setComposerDrawer('none')}
                aria-label="关闭魔法卡"
                className="text-[#8a8a8f] hover:text-[#1c1c1e]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MAGIC_PRESETS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    onSendMagicCard(card);
                    setComposerDrawer('none');
                  }}
                  className="rounded-[16px] bg-[#f6f6f8] p-3 text-left transition hover:bg-[#ededf0] active:scale-[0.98]"
                >
                  <div className="text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                    {card.title}
                  </div>
                  <div className="mt-0.5 truncate text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    {card.description}
                  </div>
                  <div className="mt-1.5 text-[calc(11px*var(--os-font-scale,1))] text-[#6e6e73] tabular-nums">
                    持续 {card.turns} 轮
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Floating Pill Composer Bar (matches IMG_6161) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) {
            if (settings.offlineMode && narrationMode) {
              onSendMessage(`「${draft.trim()}」`);
            } else if (settings.offlineMode && !narrationMode) {
              onSendMessage(`\u201c${draft.trim()}\u201d`);
            } else {
              onSendMessage(e);
            }
            setComposerDrawer('none');
          }
        }}
        className="shrink-0 px-3 pb-5 pt-1"
      >
        <div className="flex h-[50px] items-center gap-1.5 rounded-full bg-white pl-2 pr-1.5 shadow-[0_6px_24px_rgba(0,0,0,0.07)]">
          <button
            type="button"
            onClick={() =>
              setComposerDrawer((prev) => (prev === 'plus' ? 'none' : 'plus'))
            }
            aria-label="更多功能"
            className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full border border-[#d6d7dc] text-[#7a7b80] transition hover:bg-[#f4f4f6] active:scale-95"
          >
            <Plus className="h-[16px] w-[16px]" strokeWidth={2} />
          </button>

          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onFocus={() => {
              setIsInputFocused(true);
              setComposerDrawer('none');
            }}
            onBlur={() => setIsInputFocused(false)}
            placeholder={settings.offlineMode ? (narrationMode ? '旁白「...」' : '对话\u201c...\u201d') : '发消息...'}
            aria-label="输入消息"
            className="min-w-0 flex-1 bg-transparent px-1.5 text-[max(16px,calc(16px*var(--os-font-scale,1)))] text-[#1c1c1e] placeholder:text-[calc(14.5px*var(--os-font-scale,1))] placeholder-[#a1a1a6] focus:outline-none"
          />

          {/* Narration mode toggle — only in offline mode */}
          {settings.offlineMode && (
            <button
              type="button"
              onPointerDown={(e) => {
                if (isInputFocused) e.preventDefault();
              }}
              onClick={() => setNarrationMode((v) => !v)}
              aria-label={narrationMode ? '切换为对话模式' : '切换为旁白模式'}
              aria-pressed={narrationMode}
              className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
                narrationMode
                  ? 'bg-[#1c1c1e] text-white'
                  : 'text-[#7a7b80] hover:bg-[#f4f4f6]'
              }`}
            >
              <Pencil className="h-[17px] w-[17px]" strokeWidth={narrationMode ? 2.2 : 1.8} />
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              if (isInputFocused) e.preventDefault();
            }}
            onClick={() =>
              setComposerDrawer((prev) => (prev === 'emoji' ? 'none' : 'emoji'))
            }
            aria-label="选择表情"
            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[#7a7b80] transition hover:bg-[#f4f4f6] active:scale-95"
          >
            <Smile className="h-[20px] w-[20px]" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              if (isInputFocused) {
                e.preventDefault();
              }
            }}
            onClick={handleRightButtonClick}
            disabled={isAiGenerating}
            aria-label={isInputFocused || draft.trim() ? '发送' : '触发 AI 回复'}
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#1f2023] text-white transition hover:bg-[#323338] active:scale-95 disabled:opacity-60"
          >
            {isInputFocused || isAiGenerating ? (
              <span className="flex items-center gap-[3.5px]" aria-hidden="true">
                <span className="animate-chat-dot-1 h-[4.5px] w-[4.5px] rounded-full bg-white" />
                <span className="animate-chat-dot-2 h-[4.5px] w-[4.5px] rounded-full bg-white" />
                <span className="animate-chat-dot-3 h-[4.5px] w-[4.5px] rounded-full bg-white" />
              </span>
            ) : (
              <FourPointStarIcon className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>
      </form>

      {/* Left-Docked 聊天设置 Sidebar (triggered by White Cloud button) */}
      <div
        className={`absolute inset-0 z-40 transition-opacity duration-200 ${
          sidebarOpen
            ? 'pointer-events-auto bg-black/25 opacity-100 backdrop-blur-[1.5px]'
            : 'pointer-events-none opacity-0'
        }`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden={!sidebarOpen}
      >
        <aside
          onClick={(e) => e.stopPropagation()}
          aria-label="聊天设置"
          className={`flex h-full w-[78%] max-w-[300px] flex-col rounded-r-[26px] bg-[#f4f5f7] shadow-[10px_0_32px_rgba(0,0,0,0.14)] transition-transform duration-250 ease-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Sidebar Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-black/[0.05] px-4 pb-3.5 pt-10 sm:pt-12">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
                <WhiteCloudGlyph className="h-[17px] w-[17px]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate text-[calc(16px*var(--os-font-scale,1))] font-bold leading-tight text-[#1c1c1e]">
                    聊天设置
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowPromptPreview(true)}
                    aria-label="预览发送给 AI 的提示词"
                    title="预览提示词"
                    className="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full text-[#8a8a8f] transition hover:bg-black/[0.06] hover:text-[#1c1c1e] active:scale-90"
                  >
                    <Eye className="h-[15px] w-[15px]" strokeWidth={1.9} />
                  </button>
                </div>
                <p className="truncate text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                  {contactName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="收起聊天设置"
              className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-white text-[#6e6e73] shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition hover:text-[#1c1c1e] active:scale-90"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Sidebar Body */}
          <div className="custom-scrollbar min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-3.5 py-4 pb-8">
            {/* Preset Bindings Card */}
            <div className="divide-y divide-[#f0f0f2] overflow-hidden rounded-[20px] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
              <button
                type="button"
                onClick={() => setPresetPickerMode('online')}
                className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f2f2f4]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                      线上预设绑定
                    </span>
                    {!settings.offlineMode && (
                      <span className="rounded-full bg-[#1c1c1e] px-1.5 py-0.5 text-[calc(10px*var(--os-font-scale,1))] font-medium text-white">
                        使用中
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    {resolvePresetLabel(settings.onlinePresetId)}
                  </div>
                </div>
                <ChevronRight
                  className="h-[16px] w-[16px] shrink-0 text-[#c7c7cc]"
                  strokeWidth={2.2}
                />
              </button>

              <button
                type="button"
                onClick={() => setPresetPickerMode('offline')}
                className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f2f2f4]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                      线下预设绑定
                    </span>
                    {settings.offlineMode && (
                      <span className="rounded-full bg-[#1c1c1e] px-1.5 py-0.5 text-[calc(10px*var(--os-font-scale,1))] font-medium text-white">
                        使用中
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    {resolvePresetLabel(settings.offlinePresetId)}
                  </div>
                </div>
                <ChevronRight
                  className="h-[16px] w-[16px] shrink-0 text-[#c7c7cc]"
                  strokeWidth={2.2}
                />
              </button>

              <button
                type="button"
                onClick={() => setShowWorldbookPicker(true)}
                className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f2f2f4]"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                    世界书绑定
                  </div>
                  <div className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    {worldbookBindingLabel}
                  </div>
                </div>
                <ChevronRight
                  className="h-[16px] w-[16px] shrink-0 text-[#c7c7cc]"
                  strokeWidth={2.2}
                />
              </button>
            </div>

            {/* char心声 Toggle Card */}
            <div className="overflow-hidden rounded-[20px] bg-white px-3.5 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                    char心声
                  </div>
                  <div className="mt-0.5 text-[calc(11.5px*var(--os-font-scale,1))] leading-snug text-[#8a8a8f]">
                    开启后对话时附带角色内心想法
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={innerVoiceOn}
                  aria-label="char心声"
                  onClick={() =>
                    onUpdateSettings({innerVoiceEnabled: !innerVoiceOn})
                  }
                  className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${
                    innerVoiceOn ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'
                  }`}
                >
                  <span
                    className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${
                      innerVoiceOn ? 'left-[21px]' : 'left-[3px]'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* 聊天模式 */}
            <div>
              <div className="mb-1.5 px-1 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                聊天模式
              </div>
              <div className="grid grid-cols-3 rounded-[16px] border border-black/[0.06] bg-white p-1 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                {(
                  [
                    {id: 'online', label: '线上'},
                    {id: 'offline_narration', label: '线下旁白'},
                    {id: 'offline_novel', label: '线下长文'},
                  ] as const
                ).map((mode) => {
                  const selected = activeChatMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        if (mode.id === 'online') {
                          if (settings.offlineMode) {
                            onUpdateSettings({offlineMode: false});
                            setOfflineCardExpanded(false);
                            onAddSystemTip?.('*结束见面*');
                          }
                        } else {
                          const wasOffline = Boolean(settings.offlineMode);
                          const style =
                            mode.id === 'offline_narration'
                              ? 'narration'
                              : 'novel';
                          const startedAt = settings.offlineMode
                            ? settings.offlineStartedAt || Date.now()
                            : Date.now();
                          if (!settings.offlineMode) {
                            setNowMs(startedAt);
                          }
                          onUpdateSettings({
                            offlineMode: true,
                            offlineChatStyle: style,
                            offlineLocation:
                              settings.offlineLocation || '公寓客厅',
                            offlineStartedAt: startedAt,
                          });
                          if (!wasOffline) {
                            onAddSystemTip?.('*见面中*');
                          }
                        }
                      }}
                      className={`rounded-[12px] py-2 text-center text-[calc(13.5px*var(--os-font-scale,1))] transition ${
                        selected
                          ? 'font-semibold text-[#1c1c1e]'
                          : 'font-normal text-[#8a8a8f] hover:text-[#525256]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 回复显示 */}
            <div>
              <div className="mb-1.5 px-1 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                回复显示
              </div>
              <div className="flex items-center justify-between gap-2.5 rounded-[16px] border border-black/[0.06] bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-normal text-[#1c1c1e]">
                  流式输出
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={streamOutputOn}
                  aria-label="流式输出"
                  onClick={() =>
                    onUpdateSettings({streamOutput: !streamOutputOn})
                  }
                  className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${
                    streamOutputOn ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'
                  }`}
                >
                  <span
                    className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${
                      streamOutputOn ? 'left-[21px]' : 'left-[3px]'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* 线下长文 */}
            <div>
              <div className="mb-1.5 px-1 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                线下长文
              </div>
              <div className="rounded-[18px] border border-black/[0.06] bg-white px-3.5 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                {/* 仅写 Char / 双方续写 */}
                <div className="grid grid-cols-2 gap-2 pb-3.5">
                  {(
                    [
                      {id: 'char_only', label: '仅写 Char'},
                      {id: 'both', label: '双方续写'},
                    ] as const
                  ).map((item) => {
                    const selected = offlineWriteMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({offlineWriteMode: item.id})
                        }
                        className={`py-1 text-center text-[calc(14px*var(--os-font-scale,1))] transition ${
                          selected
                            ? 'font-semibold text-[#1c1c1e]'
                            : 'font-normal text-[#8a8a8f] hover:text-[#525256]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* 叙述中的 Char */}
                <div className="mt-1">
                  <div className="text-[calc(13.5px*var(--os-font-scale,1))] font-normal text-[#1c1c1e]">
                    叙述中的 Char
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(
                      [
                        {id: 'first', label: '第一人称'},
                        {id: 'second', label: '第二人称'},
                        {id: 'third', label: '第三人称'},
                      ] as const
                    ).map((opt) => {
                      const selected = charPov === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({charPov: opt.id})}
                          className={`rounded-[10px] px-1 py-1 text-left text-[calc(13px*var(--os-font-scale,1))] leading-snug transition ${
                            selected
                              ? 'font-semibold text-[#1c1c1e]'
                              : 'font-normal text-[#8a8a8f] hover:text-[#525256]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 叙述中的 User */}
                <div className="mt-4">
                  <div className="text-[calc(13.5px*var(--os-font-scale,1))] font-normal text-[#1c1c1e]">
                    叙述中的 User
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(
                      [
                        {id: 'first', label: '第一人称'},
                        {id: 'second', label: '第二人称'},
                        {id: 'third', label: '第三人称'},
                      ] as const
                    ).map((opt) => {
                      const selected = userPov === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({userPov: opt.id})}
                          className={`rounded-[10px] px-1 py-1 text-left text-[calc(13px*var(--os-font-scale,1))] leading-snug transition ${
                            selected
                              ? 'font-semibold text-[#1c1c1e]'
                              : 'font-normal text-[#8a8a8f] hover:text-[#525256]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 最低字数 */}
                <div className="mt-4 flex items-center justify-between gap-3 pt-1">
                  <div className="min-w-0">
                    <div className="text-[calc(14px*var(--os-font-scale,1))] font-normal text-[#1c1c1e]">
                      最低字数
                    </div>
                    <div className="mt-0.5 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                      留空自由发挥
                    </div>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      settings.minWordCount != null
                        ? String(settings.minWordCount)
                        : ''
                    }
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '');
                      if (!digits) {
                        onUpdateSettings({minWordCount: null});
                        return;
                      }
                      const num = Number.parseInt(digits, 10);
                      onUpdateSettings({
                        minWordCount: Number.isFinite(num) ? num : null,
                      });
                    }}
                    placeholder="5000"
                    aria-label="最低字数"
                    className="h-[38px] w-[88px] shrink-0 rounded-[12px] border border-black/[0.1] bg-white px-2.5 text-center text-[max(16px,calc(14px*var(--os-font-scale,1)))] text-[#1c1c1e] placeholder:text-[#b0b0b5] focus:border-[#1c1c1e] focus:outline-none tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* 个性动签 */}
            <div className="pb-2">
              <div className="mb-1.5 px-1 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                个性动签
              </div>
              <div className="flex items-center justify-between gap-2.5 rounded-[16px] border border-black/[0.06] bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-normal text-[#1c1c1e]">
                  启用个性动签
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dynamicSignatureOn}
                  aria-label="启用个性动签"
                  onClick={() =>
                    onUpdateSettings({
                      dynamicSignatureEnabled: !dynamicSignatureOn,
                    })
                  }
                  className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${
                    dynamicSignatureOn ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'
                  }`}
                >
                  <span
                    className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${
                      dynamicSignatureOn ? 'left-[21px]' : 'left-[3px]'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* API Quick-Tune Card */}
            <div className="overflow-hidden rounded-[16px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
              <button
                type="button"
                onClick={() => setGenerationParamsExpanded(!generationParamsExpanded)}
                className="flex w-full items-center justify-between px-3.5 py-3 transition hover:bg-[#fafafa]"
              >
                <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-normal text-[#1c1c1e]">
                  API 速调
                </span>
                <div className="flex items-center gap-1.5 text-[#c7c7cc]">
                  <span className="mb-[6px] tracking-[2px] leading-none select-none">...</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${generationParamsExpanded ? 'rotate-180' : ''}`}
                    strokeWidth={2.2}
                  />
                </div>
              </button>

              {generationParamsExpanded && (
                <div className="border-t border-[#f0f0f2] pb-3.5 pt-1.5 animate-os-fade-in">
                  {/* Current API Scheme */}
                  {apiStore && apiStore.schemes.length > 0 ? (
                    <div className="px-3.5 py-2">
                      <span className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">当前 API 方案</span>
                      <select value={apiStore.activeSchemeId} onChange={(e) => { if (onApiStoreChange) onApiStoreChange({...apiStore, activeSchemeId: e.target.value}); }} className="mt-1.5 h-[38px] w-full appearance-none rounded-[10px] border border-[#e5e5ea] bg-white px-3 pr-7 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e] focus:border-[#1c1c1e] focus:outline-none" style={{backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238a8a8f' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 10l5 5 5-5'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center'}}>
                        {apiStore.schemes.map((s) => (<option key={s.id} value={s.id}>{s.name} ({s.model})</option>))}
                      </select>
                      {(() => { const a = apiStore.schemes.find((s) => s.id === apiStore.activeSchemeId); return a ? (<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]"><span>{a.provider}</span><span>Key: {'•'.repeat(4)}{a.apiKey.slice(-4)}</span></div>) : null; })()}
                    </div>
                  ) : (
                    <div className="px-3.5 py-3 text-center text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                      未配置 API 方案，请前往设置添加
                    </div>
                  )}

                  {/* Model quick edit + fetch/test */}
                  {apiStore && apiStore.schemes.length > 0 && (() => {
                    const a = apiStore.schemes.find((s) => s.id === apiStore.activeSchemeId);
                    if (!a) return null;
                    return (
                      <div className="px-3.5 py-2 border-t border-[#f0f0f2]">
                        <span className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">模型名称</span>
                        {apiFetchedModels.length > 0 ? (
                          <select value={a.model} onChange={(e) => { if (!onApiStoreChange) return; const ns = apiStore.schemes.map((s) => s.id === a.id ? {...s, model: e.target.value, updatedAt: Date.now()} : s); onApiStoreChange({...apiStore, schemes: ns}); }} className="mt-1.5 h-[38px] w-full appearance-none rounded-[10px] border border-[#e5e5ea] bg-white px-3 pr-7 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e] focus:border-[#1c1c1e] focus:outline-none" style={{backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238a8a8f' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 10l5 5 5-5'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center'}}>
                            <option value={a.model}>{a.model}</option>
                            {apiFetchedModels.filter((m) => m !== a.model).map((m) => (<option key={m} value={m}>{m}</option>))}
                          </select>
                        ) : (
                          <input type="text" value={a.model} onChange={(e) => { if (!onApiStoreChange) return; const ns = apiStore.schemes.map((s) => s.id === a.id ? {...s, model: e.target.value, updatedAt: Date.now()} : s); onApiStoreChange({...apiStore, schemes: ns}); }} className="mt-1.5 h-[38px] w-full rounded-[10px] border border-[#e5e5ea] bg-white px-3 text-[max(16px,calc(13.5px*var(--os-font-scale,1)))] text-[#1c1c1e] focus:border-[#1c1c1e] focus:outline-none" />
                        )}
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <button type="button" onClick={async () => {
                            setApiQuickFeedback({type: 'info', text: '拉取中…'});
                            const res = await fetchRemoteModels(a);
                            if (res.ok && res.models.length > 0) { setApiFetchedModels(res.models); setApiQuickFeedback({type: 'ok', text: `已获取 ${res.models.length} 个模型`}); }
                            else { setApiFetchedModels([]); setApiQuickFeedback({type: 'err', text: res.error || '拉取失败'}); }
                          }} className="flex h-[36px] items-center justify-center gap-1.5 rounded-[10px] border border-black/[0.06] bg-white text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition active:scale-[0.97]">
                            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                            <span>拉取模型</span>
                          </button>
                          <button type="button" onClick={async () => {
                            setApiQuickFeedback({type: 'info', text: '测试中…'});
                            const res = await testApiConnection(a);
                            setApiQuickFeedback({type: res.ok ? 'ok' : 'err', text: res.message});
                          }} className="flex h-[36px] items-center justify-center gap-1.5 rounded-[10px] bg-[#22c55e] text-[calc(12.5px*var(--os-font-scale,1))] font-semibold text-white shadow-[0_4px_12px_rgba(34,197,94,0.22)] transition active:scale-[0.97]">
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                            <span>测试连接</span>
                          </button>
                        </div>
                        {apiQuickFeedback && (
                          <div className={`mt-2 rounded-[8px] px-3 py-2 text-[calc(11.5px*var(--os-font-scale,1))] ${apiQuickFeedback.type === 'err' ? 'bg-[#feeceb] text-[#d93025]' : apiQuickFeedback.type === 'ok' ? 'bg-[#e8f8ee] text-[#15803d]' : 'bg-[#f2f2f4] text-[#4a4b50]'}`}>
                            {apiQuickFeedback.text}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Temperature */}
                  <div className="px-3.5 py-2 border-t border-[#f0f0f2]">
                    <div className="flex items-center justify-between text-[calc(13px*var(--os-font-scale,1))]">
                      <span className="text-[#4a4b50]">温度</span>
                      <span className="font-mono font-semibold text-[#1c1c1e] tabular-nums">
                        {settings.temperature === undefined ? '0.8' : settings.temperature.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.1"
                      value={settings.temperature ?? 0.8}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateSettings({temperature: val === 0.8 ? undefined : val});
                      }}
                      className="theme-slider mt-2 w-full"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* AI Time Perception Card */}
            <div className="overflow-hidden rounded-[16px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
              <div className="px-3.5 py-3">
                <span className="text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">AI 时间感知</span>
              </div>
              <div className="border-t border-[#f0f0f2] px-3.5 py-3 space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[calc(14px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">停用时间感知</span>
                    <button type="button" role="switch" aria-checked={settings.disableTimePerception ?? false} onClick={() => onUpdateSettings({disableTimePerception: !(settings.disableTimePerception ?? false)})} className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${settings.disableTimePerception ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'}`}><span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${settings.disableTimePerception ? 'left-[21px]' : 'left-[3px]'}`} /></button>
                  </div>
                  <p className="mt-1 text-[calc(12px*var(--os-font-scale,1))] leading-relaxed text-[#8a8a8f]">开启后 AI 不再感知时间流逝，仅续接上文对话。消息时间戳、定时消息等不受影响。</p>
                </div>
                <div className="border-t border-dashed border-[#f0f0f2] pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[calc(14px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">AI 所在时区</span>
                    <select value={settings.aiTimezone ?? 'follow_user'} onChange={(e) => onUpdateSettings({aiTimezone: e.target.value === 'follow_user' ? undefined : e.target.value})} className="min-w-[140px] appearance-none rounded-[10px] border border-[#e5e5ea] bg-white px-3 py-2 pr-7 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e] focus:border-[#1c1c1e] focus:outline-none" style={{backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238a8a8f' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 10l5 5 5-5'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center'}}>
                      <option value="follow_user">跟随用户</option>
                      <option value="follow_char">跟随角色档案</option>
                      <option value="auto">自行判断（按上下文）</option>
                      <option value="UTC+8">北京时间 (UTC+8)</option>
                      <option value="UTC+9">东京时间 (UTC+9)</option>
                      <option value="UTC+0">伦敦时间 (UTC+0)</option>
                      <option value="UTC-5">纽约时间 (UTC-5)</option>
                      <option value="UTC-8">洛杉矶 (UTC-8)</option>
                      <option value="UTC+5:30">孟买 (UTC+5:30)</option>
                    </select>
                  </div>
                  <p className="mt-1 text-[calc(12px*var(--os-font-scale,1))] leading-relaxed text-[#8a8a8f]">设置后 AI 感知所选时区的当地时间，模拟异地生活</p>
                </div>
                <div className="border-t border-dashed border-[#f0f0f2] pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[calc(14px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">自定义时间</span>
                    <button type="button" role="switch" aria-checked={settings.customTimeEnabled ?? false} onClick={() => { if (settings.customTimeEnabled) { onUpdateSettings({customTimeEnabled: false}); } else { onUpdateSettings({customTimeEnabled: true, customTimeValue: settings.customTimeValue ?? Date.now()}); } }} className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${settings.customTimeEnabled ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'}`}><span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${settings.customTimeEnabled ? 'left-[21px]' : 'left-[3px]'}`} /></button>
                  </div>
                  <p className="mt-1 text-[calc(12px*var(--os-font-scale,1))] leading-relaxed text-[#8a8a8f]">开启后 AI 感知你设定的时间，设定后会自动走秒。关闭恢复真实时间。</p>
                </div>
              </div>
            </div>

            {/* Font & Color Card */}
            <div className="overflow-hidden rounded-[16px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
              <button type="button" onClick={() => setFontStyleExpanded(!fontStyleExpanded)} className="flex w-full items-center justify-between px-3.5 py-3 transition hover:bg-[#fafafa]">
                <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-normal text-[#1c1c1e]">字体与颜色</span>
                <ChevronDown className={`h-4 w-4 text-[#c7c7cc] transition-transform duration-200 ${fontStyleExpanded ? 'rotate-180' : ''}`} strokeWidth={2.2} />
              </button>
              {fontStyleExpanded && (
                <div className="border-t border-[#f0f0f2] animate-os-fade-in">
                  {/* 气泡消息 */}
                  <div className="px-3.5 pt-3.5 pb-3">
                    <div className="text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">气泡消息</div>
                    <div className="mt-2 flex items-center gap-2 text-[calc(12px*var(--os-font-scale,1))] text-[#4a4b50]">
                      <span>字号</span><span className="text-[#8a8a8f]">小</span>
                      <input type="range" min="10" max="20" step="0.5" value={settings.bubbleFontSize ?? 14.5} onChange={(e) => onUpdateSettings({bubbleFontSize: Number(e.target.value) === 14.5 ? undefined : Number(e.target.value)})} className="theme-slider flex-1" />
                      <span className="text-[#8a8a8f]">大</span><span className="w-[38px] text-right font-mono font-semibold text-[#1c1c1e] tabular-nums">{settings.bubbleFontSize ?? 14.5}px</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[calc(12px*var(--os-font-scale,1))] text-[#4a4b50]">
                      <span>颜色</span>
                      <label className="relative h-[28px] w-[28px] shrink-0 cursor-pointer overflow-hidden rounded-[6px] border border-[#e5e5ea]" style={{backgroundColor: settings.bubbleFontColor ?? '#1c1c1e'}}><input type="color" value={settings.bubbleFontColor ?? '#1c1c1e'} onChange={(e) => onUpdateSettings({bubbleFontColor: e.target.value})} className="absolute inset-0 cursor-pointer opacity-0" /></label>
                      <span className="font-mono text-[#4a4b50]">{(settings.bubbleFontColor ?? '#1c1c1e').toUpperCase()}</span>
                      <button type="button" onClick={() => onUpdateSettings({bubbleFontColor: undefined})} className="rounded-[6px] border border-[#e5e5ea] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] text-[#4a4b50]">重置</button>
                    </div>
                  </div>
                  <div className="mx-3.5 border-t border-dashed border-[#f0f0f2]" />
                  {/* AI旁白 */}
                  <div className="px-3.5 pt-3.5 pb-3">
                    <div className="text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">AI旁白</div>
                    <div className="mt-2 flex items-center gap-2 text-[calc(12px*var(--os-font-scale,1))] text-[#4a4b50]">
                      <span>字号</span><span className="text-[#8a8a8f]">小</span>
                      <input type="range" min="10" max="20" step="0.5" value={settings.aiNarrationFontSize ?? 13.5} onChange={(e) => onUpdateSettings({aiNarrationFontSize: Number(e.target.value) === 13.5 ? undefined : Number(e.target.value)})} className="theme-slider flex-1" />
                      <span className="text-[#8a8a8f]">大</span><span className="w-[38px] text-right font-mono font-semibold text-[#1c1c1e] tabular-nums">{settings.aiNarrationFontSize ?? 13.5}px</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[calc(12px*var(--os-font-scale,1))] text-[#4a4b50]">
                      <span>颜色</span>
                      <label className="relative h-[28px] w-[28px] shrink-0 cursor-pointer overflow-hidden rounded-[6px] border border-[#e5e5ea]" style={{backgroundColor: settings.aiNarrationFontColor ?? '#8a8a8f'}}><input type="color" value={settings.aiNarrationFontColor ?? '#8a8a8f'} onChange={(e) => onUpdateSettings({aiNarrationFontColor: e.target.value})} className="absolute inset-0 cursor-pointer opacity-0" /></label>
                      <span className="font-mono text-[#4a4b50]">{(settings.aiNarrationFontColor ?? '#8a8a8f').toUpperCase()}</span>
                      <button type="button" onClick={() => onUpdateSettings({aiNarrationFontColor: undefined})} className="rounded-[6px] border border-[#e5e5ea] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] text-[#4a4b50]">重置</button>
                    </div>
                  </div>
                  <div className="mx-3.5 border-t border-dashed border-[#f0f0f2]" />
                  {/* 用户旁白 */}
                  <div className="px-3.5 pt-3.5 pb-3">
                    <div className="text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">用户旁白</div>
                    <div className="mt-2 flex items-center gap-2 text-[calc(12px*var(--os-font-scale,1))] text-[#4a4b50]">
                      <span>字号</span><span className="text-[#8a8a8f]">小</span>
                      <input type="range" min="10" max="20" step="0.5" value={settings.userNarrationFontSize ?? 13.5} onChange={(e) => onUpdateSettings({userNarrationFontSize: Number(e.target.value) === 13.5 ? undefined : Number(e.target.value)})} className="theme-slider flex-1" />
                      <span className="text-[#8a8a8f]">大</span><span className="w-[38px] text-right font-mono font-semibold text-[#1c1c1e] tabular-nums">{settings.userNarrationFontSize ?? 13.5}px</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[calc(12px*var(--os-font-scale,1))] text-[#4a4b50]">
                      <span>颜色</span>
                      <label className="relative h-[28px] w-[28px] shrink-0 cursor-pointer overflow-hidden rounded-[6px] border border-[#e5e5ea]" style={{backgroundColor: settings.userNarrationFontColor ?? '#333333'}}><input type="color" value={settings.userNarrationFontColor ?? '#333333'} onChange={(e) => onUpdateSettings({userNarrationFontColor: e.target.value})} className="absolute inset-0 cursor-pointer opacity-0" /></label>
                      <span className="font-mono text-[#4a4b50]">{(settings.userNarrationFontColor ?? '#333333').toUpperCase()}</span>
                      <button type="button" onClick={() => onUpdateSettings({userNarrationFontColor: undefined})} className="rounded-[6px] border border-[#e5e5ea] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] text-[#4a4b50]">重置</button>
                    </div>
                  </div>
                  <div className="mx-3.5 border-t border-dashed border-[#f0f0f2]" />
                  {/* 主动消息描述 */}
                  <div className="px-3.5 pt-3.5 pb-3">
                    <div className="text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">主动消息描述</div>
                    <div className="mt-2 flex items-center gap-2 text-[calc(12px*var(--os-font-scale,1))] text-[#4a4b50]">
                      <span>字号</span><span className="text-[#8a8a8f]">小</span>
                      <input type="range" min="10" max="20" step="0.5" value={settings.actionDescFontSize ?? 12.5} onChange={(e) => onUpdateSettings({actionDescFontSize: Number(e.target.value) === 12.5 ? undefined : Number(e.target.value)})} className="theme-slider flex-1" />
                      <span className="text-[#8a8a8f]">大</span><span className="w-[38px] text-right font-mono font-semibold text-[#1c1c1e] tabular-nums">{settings.actionDescFontSize ?? 12.5}px</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[calc(12px*var(--os-font-scale,1))] text-[#4a4b50]">
                      <span>颜色</span>
                      <label className="relative h-[28px] w-[28px] shrink-0 cursor-pointer overflow-hidden rounded-[6px] border border-[#e5e5ea]" style={{backgroundColor: settings.actionDescFontColor ?? '#333333'}}><input type="color" value={settings.actionDescFontColor ?? '#333333'} onChange={(e) => onUpdateSettings({actionDescFontColor: e.target.value})} className="absolute inset-0 cursor-pointer opacity-0" /></label>
                      <span className="font-mono text-[#4a4b50]">{(settings.actionDescFontColor ?? '#333333').toUpperCase()}</span>
                      <button type="button" onClick={() => onUpdateSettings({actionDescFontColor: undefined})} className="rounded-[6px] border border-[#e5e5ea] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] text-[#4a4b50]">重置</button>
                    </div>
                  </div>
                  {/* Preview */}
                  <div className="mx-3.5 mt-1 mb-3.5 rounded-[12px] bg-[#f8f8fa] p-3 space-y-2">
                    <div className="flex items-start gap-2"><span className="shrink-0 text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">气泡</span><span className="rounded-[10px] bg-white px-3 py-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]" style={{fontSize: `${settings.bubbleFontSize ?? 14.5}px`, color: settings.bubbleFontColor ?? '#1c1c1e'}}>你好，这是气泡消息预览</span></div>
                    <div className="flex items-start gap-2"><span className="shrink-0 text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">AI旁白</span><span className="italic" style={{fontSize: `${settings.aiNarrationFontSize ?? 13.5}px`, color: settings.aiNarrationFontColor ?? '#8a8a8f'}}>这是AI旁白预览文字</span></div>
                    <div className="flex items-start gap-2"><span className="shrink-0 text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">用户旁白</span><span className="italic" style={{fontSize: `${settings.userNarrationFontSize ?? 13.5}px`, color: settings.userNarrationFontColor ?? '#333333'}}>这是用户旁白预览文字</span></div>
                    <div className="flex items-start gap-2"><span className="shrink-0 text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">主动消息</span><span style={{fontSize: `${settings.actionDescFontSize ?? 12.5}px`, color: settings.actionDescFontColor ?? '#333333'}}>这是主动消息描述预览</span></div>
                  </div>
                </div>
              )}
            </div>

            {/* AI Memory Settings Card */}
            <div className="overflow-hidden rounded-[16px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
              <div className="px-3.5 py-3">
                <span className="text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                  AI 记忆设置
                </span>
              </div>
              <div className="border-t border-[#f0f0f2] pb-3.5 pt-1.5">
                {/* 上下文记忆条数 */}
                <div className="px-3.5 py-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">上下文记忆条数</span>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={settings.memoryMessageCount ?? 300}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(999, Number(e.target.value) || 1));
                        onUpdateSettings({memoryMessageCount: val === 300 ? undefined : val});
                      }}
                      className="w-[72px] rounded-[10px] border border-[#e5e5ea] bg-white px-2.5 py-1.5 text-center text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] tabular-nums focus:border-[#1c1c1e] focus:outline-none"
                    />
                  </div>
                </div>

                {/* 自动总结 */}
                <div className="px-3.5 py-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">自动总结</span>
                    <button type="button" role="switch" aria-checked={settings.autoSummarize ?? false} onClick={() => onUpdateSettings({autoSummarize: !(settings.autoSummarize ?? false)})} className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${settings.autoSummarize ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'}`}>
                      <span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${settings.autoSummarize ? 'left-[21px]' : 'left-[3px]'}`} />
                    </button>
                  </div>
                </div>

                {/* 自动总结触发条数 */}
                <div className="px-3.5 py-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">自动总结触发条数</span>
                    <input type="number" min={10} max={999} value={settings.autoSummarizeTrigger ?? 200} onChange={(e) => { const val = Math.max(10, Math.min(999, Number(e.target.value) || 10)); onUpdateSettings({autoSummarizeTrigger: val === 200 ? undefined : val}); }} className="w-[72px] rounded-[10px] border border-[#e5e5ea] bg-white px-2.5 py-1.5 text-center text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] tabular-nums focus:border-[#1c1c1e] focus:outline-none" />
                  </div>
                </div>

                {/* Stats line */}
                <div className="px-3.5 pt-1 pb-2">
                  <span className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">已总结 {summarizedUpTo} 条 / 共 {totalMsgs} 条，待总结 {pending} 条</span>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2.5 px-3.5 pb-3">
                  <button type="button" disabled={pending === 0 || isSummarizing || !contactId} onClick={() => handleSummarizeBatch(false)} className={`flex-1 rounded-[10px] border border-[#e5e5ea] bg-white py-2 text-center text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition active:scale-95 ${pending === 0 || isSummarizing ? 'opacity-50' : ''}`}>{isSummarizing ? '总结中…' : '总结下一批'}</button>
                  <button type="button" disabled={pending === 0 || isSummarizing || !contactId} onClick={() => handleSummarizeBatch(true)} className={`flex-1 rounded-[10px] border border-[#e5e5ea] bg-white py-2 text-center text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition active:scale-95 ${pending === 0 || isSummarizing ? 'opacity-50' : ''}`}>{isSummarizing ? '总结中…' : '全部总结'}</button>
                </div>
              </div>
            </div>

            {/* 记忆注入数量 section (inside the AI Memory card) */}
            <div className="overflow-hidden rounded-[16px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
              <div className="px-3.5 py-3">
                <span className="text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">记忆注入数量</span>
                <div className="mt-2 flex gap-2">
                  {[15, 30, 50].map((n) => (
                    <button key={n} type="button" onClick={() => onUpdateSettings({memoryInjectionCount: n})} className={`flex-1 rounded-[10px] border py-2 text-center text-[calc(14px*var(--os-font-scale,1))] font-semibold tabular-nums transition active:scale-95 ${(settings.memoryInjectionCount ?? 50) === n ? 'border-[#1c1c1e] bg-[#f3f3f4] text-[#1c1c1e]' : 'border-[#e5e5ea] bg-white text-[#1c1c1e]'}`}>
                      {n}
                    </button>
                  ))}
                  <input type="number" min={1} max={999} value={settings.memoryInjectionCount ?? 50} onChange={(e) => { const val = Math.max(1, Math.min(999, Number(e.target.value) || 1)); onUpdateSettings({memoryInjectionCount: val}); }} className="w-[60px] flex-1 rounded-[10px] border border-[#e5e5ea] bg-white py-2 text-center text-[calc(14px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] tabular-nums focus:border-[#1c1c1e] focus:outline-none" />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[#f0f0f2] px-3.5 py-2.5">
                <span className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">当前消息总数: {messages.length}</span>
                <span className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">当前消耗 Token: ~{messages.reduce((acc, m) => acc + (m.text?.length ?? 0), 0) * 2}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Preset Picker Sheet (线上 / 线下) */}
      {presetPickerMode && (
        <div
          className="absolute inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px]"
          onClick={() => setPresetPickerMode(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex max-h-[75%] w-full flex-col overflow-hidden rounded-t-[26px] bg-white shadow-2xl"
          >
            <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-black/[0.05] px-5">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                {presetPickerMode === 'online'
                  ? '选择线上绑定预设'
                  : '选择线下绑定预设'}
              </h3>
              <button
                type="button"
                onClick={() => setPresetPickerMode(null)}
                aria-label="关闭"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f3f4] text-[#6e6e73]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
              <div className="flex flex-col gap-2">
                {(() => {
                  const selectedId =
                    presetPickerMode === 'online'
                      ? settings.onlinePresetId
                      : settings.offlinePresetId;
                  const selectPreset = (id?: string) => {
                    if (presetPickerMode === 'online') {
                      onUpdateSettings({onlinePresetId: id});
                    } else {
                      onUpdateSettings({offlinePresetId: id});
                    }
                    setPresetPickerMode(null);
                  };

                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => selectPreset(undefined)}
                        className={`flex items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-left transition ${
                          !selectedId
                            ? 'bg-[#1c1c1e] text-white'
                            : 'bg-[#f4f4f6] text-[#1c1c1e] hover:bg-[#ebebee]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium">
                            跟随当前全局默认
                          </div>
                          <div
                            className={`mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] ${
                              !selectedId ? 'text-white/70' : 'text-[#8a8a8f]'
                            }`}
                          >
                            当前默认：{globalDefaultPreset?.name ?? '默认预设'}
                          </div>
                        </div>
                        {!selectedId && (
                          <Check className="h-4 w-4 shrink-0" strokeWidth={2.4} />
                        )}
                      </button>

                      {presetData.presets.map((presetItem) => {
                        const isChosen = selectedId === presetItem.id;
                        return (
                          <button
                            key={presetItem.id}
                            type="button"
                            onClick={() => selectPreset(presetItem.id)}
                            className={`flex items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-left transition ${
                              isChosen
                                ? 'bg-[#1c1c1e] text-white'
                                : 'bg-[#f4f4f6] text-[#1c1c1e] hover:bg-[#ebebee]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[calc(14.5px*var(--os-font-scale,1))] font-medium">
                                {presetItem.name}
                              </div>
                              {presetItem.description && (
                                <div
                                  className={`mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] ${
                                    isChosen
                                      ? 'text-white/70'
                                      : 'text-[#8a8a8f]'
                                  }`}
                                >
                                  {presetItem.description}
                                </div>
                              )}
                            </div>
                            {isChosen && (
                              <Check
                                className="h-4 w-4 shrink-0"
                                strokeWidth={2.4}
                              />
                            )}
                          </button>
                        );
                      })}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Worldbook Multi-Select Picker Sheet */}
      {showWorldbookPicker && (
        <div
          className="absolute inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px]"
          onClick={() => setShowWorldbookPicker(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex max-h-[75%] w-full flex-col overflow-hidden rounded-t-[26px] bg-white shadow-2xl"
          >
            <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-black/[0.05] px-5">
              <div className="flex items-center gap-2">
                <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                  绑定世界书（可多选）
                </h3>
                {boundWorldbookIds.length > 0 && (
                  <span className="rounded-full bg-[#1c1c1e] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] font-medium text-white tabular-nums">
                    已选 {boundWorldbookIds.length}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {boundWorldbookIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({worldbookIds: undefined})}
                    className="rounded-full bg-[#f3f3f4] px-2.5 py-1 text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#6e6e73] transition hover:text-[#1c1c1e]"
                  >
                    清空
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowWorldbookPicker(false)}
                  aria-label="完成"
                  className="rounded-full bg-[#1c1c1e] px-3 py-1 text-[calc(12px*var(--os-font-scale,1))] font-medium text-white active:scale-95"
                >
                  完成
                </button>
              </div>
            </div>

            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
              {worldbooks.length === 0 ? (
                <div className="rounded-[18px] bg-[#f6f6f8] px-4 py-8 text-center">
                  <div className="text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]">
                    暂无已有世界书
                  </div>
                  <p className="mt-1 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    请先前往桌面「世界书」App 创建或导入世界书
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {worldbooks.map((wb) => {
                    const checked = boundWorldbookIds.includes(wb.id);
                    return (
                      <button
                        key={wb.id}
                        type="button"
                        onClick={() => toggleWorldbookId(wb.id)}
                        className={`flex items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-left transition ${
                          checked
                            ? 'bg-[#1c1c1e] text-white'
                            : 'bg-[#f4f4f6] text-[#1c1c1e] hover:bg-[#ebebee]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[calc(14.5px*var(--os-font-scale,1))] font-medium">
                              {wb.name}
                            </span>
                            <span
                              className={`shrink-0 text-[calc(11px*var(--os-font-scale,1))] tabular-nums ${
                                checked ? 'text-white/70' : 'text-[#8a8a8f]'
                              }`}
                            >
                              {wb.entries.length} 条目
                            </span>
                          </div>
                          {wb.description && (
                            <div
                              className={`mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] ${
                                checked ? 'text-white/70' : 'text-[#8a8a8f]'
                              }`}
                            >
                              {wb.description}
                            </div>
                          )}
                        </div>
                        <span
                          className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border transition ${
                            checked
                              ? 'border-white bg-white text-[#1c1c1e]'
                              : 'border-[#c7c7cc] bg-white/80 text-transparent'
                          }`}
                        >
                          <Check className="h-[13px] w-[13px]" strokeWidth={2.6} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Prompt Preview Modal (triggered by Eye icon in Sidebar Header) */}
      {showPromptPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-os-fade-in"
          onClick={() => setShowPromptPreview(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[82vh] max-h-[620px] w-full max-w-[370px] flex-col overflow-hidden rounded-[26px] bg-[#f8f8fa] shadow-2xl ring-1 ring-black/5"
          >
            {/* Modal Header */}
            <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-black/[0.06] bg-white px-4">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#4f83f1]/10 px-2.5 py-1 text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#2d6fe8]">
                  预览 Prompt
                </span>
                <span className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                  {contactName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowPromptPreview(false)}
                aria-label="关闭预览"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#8e8e93] transition hover:bg-[#f2f2f4] hover:text-[#1c1c1e]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Prompt Composition Body */}
            <div className="custom-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto p-3.5 space-y-3">
              {/* Header stats & toggle */}
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5 text-[calc(13.5px*var(--os-font-scale,1))] font-bold text-[#1c1c1e]">
                  <span>▶ 提示词组成</span>
                  <span className="text-[#8e8e93] font-normal text-[calc(12px*var(--os-font-scale,1))]">
                    · {promptPreviewBlocks ? promptPreviewBlocks.length : 0} 条消息
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExpandAllPrompts((v) => !v);
                    setExpandedBlockIds(new Set());
                  }}
                  className="rounded-full bg-white px-2.5 py-1 text-[calc(11.5px*var(--os-font-scale,1))] font-medium text-[#525256] shadow-[0_1px_4px_rgba(0,0,0,0.05)] border border-black/[0.04] transition hover:bg-[#f2f2f4]"
                >
                  {expandAllPrompts ? '折叠全部' : '全部展开'}
                </button>
              </div>

              {/* Render real prompt blocks */}
              {promptPreviewBlocks && promptPreviewBlocks.length > 0 ? (() => {
                // Group consecutive history blocks into collapsible sections
                type PBlock = (typeof promptPreviewBlocks)[0];
                const groups: Array<
                  | {type: 'single'; block: PBlock; idx: number}
                  | {type: 'history'; blocks: Array<{block: PBlock; idx: number}>}
                > = [];
                promptPreviewBlocks.forEach((block, idx) => {
                  if (block.source === 'history') {
                    const last = groups[groups.length - 1];
                    if (last && last.type === 'history') last.blocks.push({block, idx});
                    else groups.push({type: 'history', blocks: [{block, idx}]});
                  } else {
                    groups.push({type: 'single', block, idx});
                  }
                });
                return groups.map((group, gi) => {
                  if (group.type === 'single') {
                    const block = group.block;
                    const blockKey = block.id || `block-${group.idx}`;
                  const roleBadge =
                    block.role === 'system'
                      ? {bg: 'bg-[#eaf2ff]', text: 'text-[#2d6fe8]', label: 'SYSTEM'}
                      : block.role === 'user'
                        ? {bg: 'bg-[#eaf8f0]', text: 'text-[#1e8e50]', label: 'USER'}
                        : {bg: 'bg-[#fef3e6]', text: 'text-[#e67e22]', label: 'ASSISTANT'};
                  const sourceLabel =
                    block.source === 'fixed_depth'
                      ? `固定深度 D${block.depth ?? 0}`
                      : '预设条目';
                  const isExpanded = expandAllPrompts || expandedBlockIds.has(blockKey);
                  return (
                    <button
                      type="button"
                      key={blockKey}
                      onClick={() => {
                        setExpandedBlockIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(blockKey)) {
                            next.delete(blockKey);
                          } else {
                            next.add(blockKey);
                          }
                          return next;
                        });
                      }}
                      className="w-full text-left rounded-[18px] bg-white p-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)] border border-black/[0.04] transition-colors hover:bg-[#f9f9fb] active:bg-[#f2f2f5]"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] font-bold ${roleBadge.bg} ${roleBadge.text}`}
                          >
                            {roleBadge.label}
                          </span>
                          <span className="text-[calc(12px*var(--os-font-scale,1))] text-[#3c3c3e] truncate">
                            {block.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[calc(10.5px*var(--os-font-scale,1))] text-[#a1a1a6]">
                            {sourceLabel}
                          </span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 text-[#b0b0b4] transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </div>
                      </div>
                      {isExpanded && (
                        <div className="mt-2.5 whitespace-pre-wrap break-words rounded-[12px] bg-[#f7f7f9] p-3 text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#2c2d30]">
                          {block.content}
                        </div>
                      )}
                    </button>
                  );
                  }
                  // History group card
                  const groupKey = `history-group-${gi}`;
                  const count = group.blocks.length;
                  const isGrpOpen = expandAllPrompts || expandedBlockIds.has(groupKey);
                  return (
                    <div key={groupKey} className="w-full rounded-[18px] bg-white p-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)] border border-black/[0.04]">
                      <button type="button" onClick={() => { setExpandedBlockIds((prev) => { const n = new Set(prev); if (n.has(groupKey)) n.delete(groupKey); else n.add(groupKey); return n; }); }} className="w-full flex items-center justify-between text-left">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 rounded-md bg-[#f0eef8] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] font-bold text-[#7c5cbf]">聊天记录</span>
                          <span className="text-[calc(12px*var(--os-font-scale,1))] text-[#3c3c3e] tabular-nums">共 {count} 条消息</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[calc(10.5px*var(--os-font-scale,1))] text-[#a1a1a6]">{isGrpOpen ? '收起' : '展开'}</span>
                          <ChevronDown className={`h-3.5 w-3.5 text-[#b0b0b4] transition-transform duration-200 ${isGrpOpen ? 'rotate-180' : ''}`} />
                        </div>
                      </button>
                      {isGrpOpen && (
                        <div className="mt-2.5 flex flex-col gap-1.5 rounded-[12px] bg-[#f7f7f9] p-2.5 max-h-[320px] overflow-y-auto">
                          {group.blocks.map(({block: hb, idx: bi}) => {
                            const rb = hb.role === 'user' ? {bg:'bg-[#eaf8f0]',text:'text-[#1e8e50]',label:'USER'} : {bg:'bg-[#fef3e6]',text:'text-[#e67e22]',label:'ASSISTANT'};
                            const ik = hb.id || `hb-${bi}`;
                            const io = expandedBlockIds.has(ik);
                            return (
                              <button key={ik} type="button" onClick={() => { setExpandedBlockIds((prev) => { const n = new Set(prev); if (n.has(ik)) n.delete(ik); else n.add(ik); return n; }); }} className="w-full text-left rounded-[10px] bg-white px-3 py-2 transition hover:bg-[#f2f2f5]">
                                <div className="flex items-center gap-2">
                                  <span className={`shrink-0 rounded px-1.5 py-px text-[calc(10px*var(--os-font-scale,1))] font-bold ${rb.bg} ${rb.text}`}>{rb.label}</span>
                                  <span className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#3c3c3e] truncate flex-1">{hb.title}</span>
                                  <ChevronDown className={`h-3 w-3 shrink-0 text-[#c0c0c4] transition-transform duration-200 ${io ? 'rotate-180' : ''}`} />
                                </div>
                                {io && (<div className="mt-1.5 whitespace-pre-wrap break-words text-[calc(12px*var(--os-font-scale,1))] leading-relaxed text-[#2c2d30]">{hb.content}</div>)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                });
              })() : (
                <>
                  {/* Fallback: no preset loaded */}
                  <div className="rounded-[18px] bg-white p-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)] border border-black/[0.04]">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="rounded-md bg-[#eaf2ff] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] font-bold text-[#2d6fe8]">
                        SYSTEM
                      </span>
                      <span className="text-[calc(11px*var(--os-font-scale,1))] text-[#8e8e93]">
                        保底逻辑（未加载预设）
                      </span>
                    </div>
                    <div className="space-y-1.5 text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#2c2d30]">
                      <p className="font-medium text-[#1c1c1e]">你是「{contactName}」。</p>
                      {contactStatus && (
                        <p className="text-[#6e6e73]">[设定/签名]: {contactStatus}</p>
                      )}
                      <p className="text-[#6e6e73]">
                        [规则]: 请以自然、贴近角色人设的语气回复对方，像日常微信聊天一样。
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* Total Footer Summary */}
              <div className="pt-2 text-center text-[calc(11.5px*var(--os-font-scale,1))] text-[#8e8e93]">
                {promptPreviewBlocks
                  ? `${promptPreviewBlocks.length} 条提示词 · 将发送给 AI`
                  : `${messages.length} 条历史消息记录 · 将自动打包给 AI`}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Long-Press Action Sheet for Message Bubble (matches reference screenshot) */}
      {targetDeleteBubble && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5 backdrop-blur-[2px] animate-os-fade-in"
          onClick={() => setTargetDeleteBubble(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[290px] overflow-hidden rounded-[24px] bg-white shadow-2xl animate-os-fade-in divide-y divide-[#efeff2]"
          >
            {/* 1. 引用 */}
            <button
              type="button"
              onClick={() => {
                const quoteText = targetDeleteBubble.text ? `「${targetDeleteBubble.text}」\n- - -\n` : '';
                onDraftChange(`${quoteText}${draft}`);
                setTargetDeleteBubble(null);
              }}
              className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:bg-[#eeeeef]"
            >
              <MessageSquareQuote className="h-[18px] w-[18px] text-[#4a4a4e]" strokeWidth={1.8} />
              <span>引用</span>
            </button>

            {/* 2. 复制 */}
            <button
              type="button"
              onClick={() => {
                if (targetDeleteBubble.text) {
                  void navigator.clipboard?.writeText(targetDeleteBubble.text);
                }
                setTargetDeleteBubble(null);
              }}
              className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:bg-[#eeeeef]"
            >
              <Copy className="h-[18px] w-[18px] text-[#4a4a4e]" strokeWidth={1.8} />
              <span>复制</span>
            </button>

            {/* 3. 编辑 */}
            <button
              type="button"
              onClick={() => {
                const bubbleText = targetDeleteBubble.text
                  || messages.find((m) => m.id === targetDeleteBubble.msgId)?.text
                  || '';
                if (bubbleText) {
                  setEditBubbleDraft(bubbleText);
                  setEditBubbleTarget({msgId: targetDeleteBubble.msgId, oldText: bubbleText, isNarration: false});
                }
                setTargetDeleteBubble(null);
              }}
              className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:bg-[#eeeeef]"
            >
              <Edit3 className="h-[18px] w-[18px] text-[#4a4a4e]" strokeWidth={1.8} />
              <span>编辑</span>
            </button>

            {/* 4. 删除 */}
            <button
              type="button"
              onClick={() => {
                if (targetDeleteBubble) {
                  onDeleteMessage?.(targetDeleteBubble.msgId, targetDeleteBubble.text);
                }
                setTargetDeleteBubble(null);
              }}
              className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:bg-[#eeeeef]"
            >
              <Trash2 className="h-[18px] w-[18px] text-[#4a4a4e]" strokeWidth={1.8} />
              <span>删除</span>
            </button>

            {/* 5. 多选 */}
            <button
              type="button"
              onClick={() => {
                const key = msKey(targetDeleteBubble.msgId, targetDeleteBubble.text);
                msEnter(key);
              }}
              className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:bg-[#eeeeef]"
            >
              <LayoutGrid className="h-[18px] w-[18px] text-[#4a4a4e]" strokeWidth={1.8} />
              <span>多选</span>
            </button>

            {/* 6. 格式修正 */}
            <button
              type="button"
              onClick={() => setTargetDeleteBubble(null)}
              className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:bg-[#eeeeef]"
            >
              <FileText className="h-[18px] w-[18px] text-[#4a4a4e]" strokeWidth={1.8} />
              <span>格式修正</span>
            </button>

            {/* 7. 单条修正 */}
            <button
              type="button"
              onClick={() => setTargetDeleteBubble(null)}
              className="flex w-full items-center justify-center gap-2.5 py-3.5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:bg-[#eeeeef]"
            >
              <Pencil className="h-[18px] w-[18px] text-[#4a4a4e]" strokeWidth={1.8} />
              <span>单条修正</span>
            </button>
          </div>
        </div>
      )}

      {/* Long-Press Action Sheet for Timestamp / System Tip Deletion (Single Delete Button) */}
      {contextMenuMsgId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px] animate-os-fade-in"
          onClick={() => setContextMenuMsgId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] overflow-hidden rounded-[24px] bg-white p-2 shadow-2xl mb-6 mx-4 animate-os-fade-in"
          >
            <button
              type="button"
              onClick={() => {
                if (contextMenuMsgId) {
                  onDeleteMessage?.(contextMenuMsgId);
                }
                setContextMenuMsgId(null);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-[16px] py-3.5 text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#e5484d] transition hover:bg-[#fff0f0] active:scale-[0.98]"
            >
              <Trash2 className="h-4 w-4" />
              <span>删除</span>
            </button>
            <button
              type="button"
              onClick={() => setContextMenuMsgId(null)}
              className="mt-1 flex w-full items-center justify-center rounded-[16px] bg-[#f4f4f6] py-3 text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#6e6e73] transition hover:bg-[#e9e9eb]"
            >
              取消
            </button>
          </div>
        </div>
      )}
      {/* Red Packet Send Modal (matches Reference Image 1) */}
      {showRedPacketModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-5 backdrop-blur-[2px] animate-os-fade-in"
          onClick={() => setShowRedPacketModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] overflow-hidden rounded-[26px] bg-white shadow-2xl animate-os-fade-in"
          >
            {/* Red Packet Header */}
            <div className="flex flex-col items-center bg-gradient-to-b from-[#e65a36] to-[#dc4e2d] pb-6 pt-5 text-white">
              <div className="relative mb-2 flex h-[46px] w-[36px] items-center justify-center overflow-hidden rounded-[6px] bg-[#c82b20] shadow-md">
                <div className="absolute inset-x-0 top-0 h-[15px] rounded-b-full bg-[#d63b2f]/90" />
                <span className="relative z-10 flex h-4 w-4 items-center justify-center rounded-full bg-[#f4cd68] text-[10px] font-bold text-[#b9211c]">
                  福
                </span>
              </div>
              <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold tracking-tight">
                发红包
              </h3>
            </div>

            {/* Red Packet Body */}
            <div className="p-5">
              {/* 金额 */}
              <div>
                <span className="text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#8a8a8f]">
                  金额
                </span>
                <div className="mt-1 flex items-baseline border-b-2 border-[#dc4e2d] pb-1.5">
                  <span className="text-[calc(20px*var(--os-font-scale,1))] font-bold text-[#dc4e2d]">
                    ¥
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={redPacketAmount}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^\d.]/g, '');
                      setRedPacketAmount(val);
                    }}
                    className="w-full bg-transparent text-center font-mono text-[calc(30px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] placeholder-[#8e8e93] focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              {/* 留言 */}
              <div className="mt-4">
                <span className="text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#8a8a8f]">
                  留言
                </span>
                <input
                  type="text"
                  placeholder="恭喜发财，大吉大利"
                  value={redPacketMemo}
                  onChange={(e) => setRedPacketMemo(e.target.value)}
                  className="mt-1.5 w-full rounded-[14px] bg-[#f2f2f4] px-3.5 py-3 text-[calc(14px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#8e8e93] focus:outline-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowRedPacketModal(false)}
                  className="h-[44px] flex-1 rounded-[16px] border border-black/[0.1] bg-white text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#525256] transition hover:bg-[#fafafa] active:scale-[0.98]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const amountVal = redPacketAmount.trim() || '0.00';
                    const memoVal = redPacketMemo.trim() || '恭喜发财，大吉大利';
                    const rawMsg = `[红包:${amountVal}:${memoVal}]`;
                    onSendMessage(rawMsg);
                    setShowRedPacketModal(false);
                  }}
                  className="h-[44px] flex-1 rounded-[16px] bg-[#8e9095] text-[calc(15px*var(--os-font-scale,1))] font-medium text-white shadow-sm transition hover:bg-[#7e8085] active:scale-[0.98]"
                >
                  塞入红包
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Simulated Voice Call Overlay */}
      {inCall && (
        <div className="animate-os-fade-in absolute inset-0 z-50 flex flex-col items-center justify-between bg-[#1c1c1e]/95 px-6 pb-14 pt-20 text-white backdrop-blur-lg">
          <div className="flex flex-col items-center">
            <AvatarCircle
              src={contactAvatar}
              alt={contactName}
              sizeClass="h-[96px] w-[96px]"
            />
            <h2 className="mt-5 text-[calc(24px*var(--os-font-scale,1))] font-semibold tracking-tight">
              {contactName}
            </h2>
            <p className="mt-2 text-[calc(14px*var(--os-font-scale,1))] text-white/65 tabular-nums">
              {callSeconds === 0
                ? '正在呼叫...'
                : formatCallDuration(callSeconds)}
            </p>
          </div>

          <div className="flex items-center gap-10">
            <button
              type="button"
              onClick={() => setCallMuted((v) => !v)}
              aria-label={callMuted ? '取消静音' : '静音'}
              className={`flex h-[62px] w-[62px] items-center justify-center rounded-full transition active:scale-95 ${
                callMuted ? 'bg-white text-[#1c1c1e]' : 'bg-white/15 text-white'
              }`}
            >
              {callMuted ? (
                <MicOff className="h-[24px] w-[24px]" />
              ) : (
                <Mic className="h-[24px] w-[24px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setInCall(false)}
              aria-label="挂断"
              className="flex h-[62px] w-[62px] items-center justify-center rounded-full bg-[#e04f44] text-white transition hover:bg-[#cc4136] active:scale-95"
            >
              <PhoneOff className="h-[24px] w-[24px]" />
            </button>
          </div>
        </div>
      )}

      {/* View / Accept Red Packet Modal */}
      {viewingRedPacket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-5 backdrop-blur-[2px] animate-os-fade-in"
          onClick={() => setViewingRedPacket(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[300px] overflow-hidden rounded-[26px] bg-[#d94d38] text-white shadow-2xl animate-os-fade-in"
          >
            {/* Top Arch Cover */}
            <div className="relative flex flex-col items-center bg-gradient-to-b from-[#e4593e] to-[#d94d38] px-6 pb-8 pt-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#fce6b4] text-[18px] font-bold text-[#c43a24] shadow-md">
                福
              </div>
              <div className="text-[calc(14px*var(--os-font-scale,1))] text-white/85">
                {viewingRedPacket.sender === 'me' ? '我发出的红包' : `${contactName} 发出的红包`}
              </div>
              <div className="mt-2 text-[calc(18px*var(--os-font-scale,1))] font-semibold leading-snug">
                {viewingRedPacket.memo}
              </div>

              {viewingRedPacket.accepted && (
                <div className="mt-4 flex flex-col items-center">
                  <div className="font-mono text-[calc(32px*var(--os-font-scale,1))] font-bold text-[#fce6b4] tabular-nums">
                    ¥{viewingRedPacket.amount}
                  </div>
                  <div className="mt-1 rounded-full bg-black/15 px-3 py-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#fce6b4]">
                    已被接受
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Action Area */}
            <div className="flex flex-col items-center justify-center bg-[#c83e2b] px-6 py-6">
              {!viewingRedPacket.accepted ? (
                <button
                  type="button"
                  onClick={() => {
                    onAcceptRedPacket?.(viewingRedPacket.msgId, viewingRedPacket.rawText);
                    setViewingRedPacket(null);
                  }}
                  className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#f4cd68] text-[calc(16px*var(--os-font-scale,1))] font-bold text-[#8a4d11] shadow-[0_4px_16px_rgba(0,0,0,0.22)] transition hover:bg-[#f7d780] active:scale-90"
                >
                  接受
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setViewingRedPacket(null)}
                  className="rounded-full bg-white/15 px-6 py-2 text-[calc(14px*var(--os-font-scale,1))] font-medium text-white transition hover:bg-white/25"
                >
                  关闭
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Bubble Modal */}
      {editBubbleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5 backdrop-blur-[2px] animate-os-fade-in"
          onClick={() => setEditBubbleTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] overflow-hidden rounded-[22px] bg-white shadow-2xl animate-os-fade-in"
          >
            <div className="px-5 pt-5 pb-2">
              <h3 className="text-center text-[calc(17px*var(--os-font-scale,1))] font-bold text-[#1c1c1e]">
                编辑消息
              </h3>
            </div>
            <div className="px-5 pb-4">
              {/* Image preview if editing an image message */}
              {(() => {
                const imgMatch = /^\[图片:(data:image\/[^\]]+)\]$/.exec(editBubbleDraft);
                if (imgMatch) {
                  return (
                    <div className="mt-2 overflow-hidden rounded-[14px] border border-[#f0c0cc]">
                      <img src={imgMatch[1]} alt="图片预览" className="block w-full" />
                    </div>
                  );
                }
                return null;
              })()}
              <textarea
                autoFocus
                value={editBubbleDraft}
                onChange={(e) => setEditBubbleDraft(e.target.value)}
                rows={5}
                className="mt-2 w-full resize-none rounded-[14px] border border-[#f0c0cc] bg-[#fefcfd] px-4 py-3 text-[calc(15px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e] placeholder-[#9a9aa0] focus:border-[#e88da0] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = editBubbleDraft.trim();
                  if (trimmed && onEditBubble) {
                    onEditBubble(editBubbleTarget.msgId, editBubbleTarget.oldText, trimmed);
                  }
                  setEditBubbleTarget(null);
                }}
                className="mt-3 w-full rounded-[14px] bg-[#f3f3f4] py-3.5 text-center text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] transition hover:bg-[#e9e9eb] active:scale-[0.98]"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Mind Card Viewing Modal */}
      {viewingMindCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-5 backdrop-blur-[3px] animate-os-fade-in"
          onClick={() => { setViewingMindCard(null); setEditingMindCard(false); }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] overflow-hidden rounded-[22px] bg-[#f5f5f7] shadow-2xl animate-os-fade-in"
          >
            <div className="flex items-center justify-between px-5 pb-3 pt-4">
              <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-bold text-[#1c1c1e]">TA 的心声</h3>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => { if (editingMindCard) { setEditingMindCard(false); } else { setMindCardDraft({...viewingMindCard.data}); setEditingMindCard(true); } }} aria-label={editingMindCard ? '取消编辑' : '编辑心声'} className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-[#8a8a8f] transition hover:bg-black/[0.06] hover:text-[#1c1c1e] active:scale-95"><Pencil className="h-[16px] w-[16px]" strokeWidth={1.9} /></button>
                <button type="button" onClick={() => { setViewingMindCard(null); setEditingMindCard(false); }} aria-label="关闭" className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-[#8a8a8f] transition hover:bg-black/[0.06] hover:text-[#1c1c1e] active:scale-95"><X className="h-[18px] w-[18px]" strokeWidth={2} /></button>
              </div>
            </div>
            <div className="h-[1px] bg-black/[0.06]" />
            <div className="custom-scrollbar max-h-[65vh] space-y-3 overflow-y-auto px-4 py-4">
              {([
                {key: 'attire' as const, emoji: '👗', label: '衣着打扮', ph: '描述此刻穿着...', rows: 2},
                {key: 'action' as const, emoji: '🐾', label: '行为动作', ph: '描述此刻动作...', rows: 2},
                {key: 'thought' as const, emoji: '🫧', label: '真实心声', ph: '描述心里在想的...', rows: 3},
                {key: 'darkSide' as const, emoji: '🌀', label: '内心阴暗面', ph: '描述连自己都不便承认的...', rows: 3},
              ] as const).map((field) => (
                <div key={field.key} className="rounded-[16px] border border-black/[0.06] bg-white px-4 py-3.5 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                  <div className="flex items-center gap-2 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#8a8a8f]">
                    <span>{field.emoji}</span><span>{field.label}</span>
                  </div>
                  {editingMindCard ? (
                    <textarea value={mindCardDraft[field.key]} onChange={(e) => setMindCardDraft((d) => ({...d, [field.key]: e.target.value}))} rows={field.rows} className="mt-2 w-full resize-none rounded-[10px] bg-[#f3f3f4] px-3 py-2 text-[calc(14px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e] placeholder-[#9a9aa0] focus:outline-none" placeholder={field.ph} />
                  ) : (
                    <p className="mt-2 text-[calc(14px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e]">{viewingMindCard.data[field.key] || '—'}</p>
                  )}
                </div>
              ))}
              {editingMindCard && (
                <button type="button" onClick={() => { setViewingMindCard({msgId: viewingMindCard.msgId, data: {...mindCardDraft}}); setEditingMindCard(false); }} className="mt-1 w-full rounded-[14px] bg-[#1c1c1e] py-3 text-center text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-white transition hover:bg-[#2c2c2e] active:scale-[0.98]">保存修改</button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Reroll Modal */}
      {showRerollModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5 backdrop-blur-[2px] animate-os-fade-in" onClick={() => setShowRerollModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[380px] overflow-hidden rounded-[22px] bg-white shadow-2xl animate-os-fade-in">
            <div className="px-5 pt-5 pb-2">
              <h3 className="text-[calc(18px*var(--os-font-scale,1))] font-bold text-[#1c1c1e]">重新生成</h3>
              <p className="mt-2 text-[calc(13px*var(--os-font-scale,1))] leading-relaxed text-[#8a8a8f]">
                可以告诉 AI 上一轮哪里不满意，这次想要怎样的回复。<br/>留空也可以直接重 Roll。
              </p>
            </div>
            <div className="px-5 pb-4">
              <div className="mt-2 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6e73]">常见原因</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {['角色 OOC', '失忆／忘记前文', '搞错事情', '太短', '太长', '重复前文'].map((tag) => (
                  <button key={tag} type="button" onClick={() => setRerollInstruction((p) => p ? `${p}，${tag}` : tag)} className="rounded-full bg-[#f3f3f4] px-3 py-1.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#1c1c1e] transition active:scale-95 hover:bg-[#e9e9eb]">{tag}</button>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between text-[calc(12.5px*var(--os-font-scale,1))]">
                <span className="font-medium text-[#6e6e73]">我的预设</span>
                <button type="button" onClick={() => { const t = rerollInstruction.trim(); if (!t) return; if (rerollPresets.includes(t)) return; const next = [...rerollPresets, t]; setRerollPresets(next); try { window.localStorage.setItem('mini-phone-reroll-presets', JSON.stringify(next)); } catch {} }} className="text-[#007aff] font-medium">+ 存为预设</button>
              </div>
              {rerollPresets.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {rerollPresets.map((p, i) => (
                    <button key={i} type="button" onClick={() => setRerollInstruction(p)} className="rounded-full bg-[#f3f3f4] px-3 py-1.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#1c1c1e] transition active:scale-95 hover:bg-[#e9e9eb]">{p}</button>
                  ))}
                </div>
              ) : (
                <div className="mt-1.5 rounded-[12px] bg-[#f8f8fa] px-3.5 py-2.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">还没有预设。输入内容后按「+ 存为预设」加一个</div>
              )}
              <textarea
                value={rerollInstruction}
                onChange={(e) => setRerollInstruction(e.target.value)}
                rows={3}
                placeholder="例如：上一轮太短了，也搞错了我刚刚说的地点，请重新生成"
                className="mt-3 w-full resize-none rounded-[14px] border-2 border-[#b8d4f0] bg-white px-4 py-3 text-[calc(14px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e] placeholder-[#b0b0b6] focus:border-[#007aff] focus:outline-none"
              />
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setShowRerollModal(false)} className="flex-1 rounded-[14px] border border-[#e5e5ea] bg-white py-3 text-center text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:scale-[0.98]">取消</button>
                <button type="button" onClick={() => { setShowRerollModal(false); onReroll?.(); }} className="flex-1 rounded-[14px] border border-[#e5e5ea] bg-white py-3 text-center text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#f6f6f8] active:scale-[0.98]">直接重 Roll</button>
                <button type="button" disabled={!rerollInstruction.trim()} onClick={() => { setShowRerollModal(false); onReroll?.(rerollInstruction.trim()); }} className="flex-1 rounded-[14px] bg-[#1c1c1e] py-3 text-center text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-white transition hover:bg-[#2c2c2e] active:scale-[0.98] disabled:opacity-40">附说明重 Roll</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Work Mode Settings Modal (工作模式弹窗) */}
      {showWorkModeModal && (() => {
        const workModeOn = settings.workModeEnabled ?? false;
        const archivePermOn = settings.archivePermission ?? false;
        const worldbookPermOn = settings.worldbookPermission ?? false;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5 backdrop-blur-[2px] animate-os-fade-in"
            onClick={() => setShowWorkModeModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] overflow-hidden rounded-[22px] bg-white shadow-2xl animate-os-fade-in"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 pb-2.5 pt-5">
                <div className="flex items-center gap-2.5">
                  <div className={`flex h-[34px] w-[34px] items-center justify-center rounded-full ${workModeOn ? 'bg-[#fff4e6] text-[#e08c1e]' : 'bg-[#f3f3f4] text-[#6e6e73]'}`}>
                    <Wrench className="h-[16px] w-[16px]" strokeWidth={2} />
                  </div>
                  <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-bold text-[#1c1c1e]">工作模式</h3>
                </div>
                <button type="button" onClick={() => setShowWorkModeModal(false)} aria-label="关闭" className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-[#8a8a8f] transition hover:bg-black/[0.06] hover:text-[#1c1c1e] active:scale-95">
                  <X className="h-[18px] w-[18px]" strokeWidth={2} />
                </button>
              </div>
              <p className="px-5 pb-3 text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#8a8a8f]">开启后，小柚可以根据你的指令编辑内容。工作时会查找、读取系统数据。</p>
              <div className="h-[1px] bg-black/[0.06]" />

      {/* Work Mode Switches */}
              <div className="space-y-0 px-1">
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">工作模式</div>
                    <div className="mt-0.5 text-[calc(11.5px*var(--os-font-scale,1))] leading-snug text-[#8a8a8f]">让小柚帮你编辑或新建内容</div>
                  </div>
                  <button type="button" role="switch" aria-checked={workModeOn} aria-label="工作模式开关" onClick={() => onUpdateSettings({workModeEnabled: !workModeOn})} className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${workModeOn ? 'bg-[#e08c1e]' : 'bg-[#e5e5ea]'}`}>
                    <span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${workModeOn ? 'left-[21px]' : 'left-[3px]'}`} />
                  </button>
                </div>
                <div className="mx-4 h-[1px] bg-black/[0.04]" />
                <div className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-opacity ${workModeOn ? '' : 'opacity-40 pointer-events-none'}`}>
                  <div className="min-w-0 flex-1">
                    <div className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">卷宗权限</div>
                    <div className="mt-0.5 text-[calc(11.5px*var(--os-font-scale,1))] leading-snug text-[#8a8a8f]">优化、添加角色卷宗内容</div>
                  </div>
                  <button type="button" role="switch" aria-checked={archivePermOn} aria-label="卷宗权限开关" onClick={() => onUpdateSettings({archivePermission: !archivePermOn})} className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${archivePermOn ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'}`}>
                    <span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${archivePermOn ? 'left-[21px]' : 'left-[3px]'}`} />
                  </button>
                </div>
                <div className="mx-4 h-[1px] bg-black/[0.04]" />
                <div className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-opacity ${workModeOn ? '' : 'opacity-40 pointer-events-none'}`}>
                  <div className="min-w-0 flex-1">
                    <div className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">世界书权限</div>
                    <div className="mt-0.5 text-[calc(11.5px*var(--os-font-scale,1))] leading-snug text-[#8a8a8f]">修改、添加世界书条目</div>
                  </div>
                  <button type="button" role="switch" aria-checked={worldbookPermOn} aria-label="世界书权限开关" onClick={() => onUpdateSettings({worldbookPermission: !worldbookPermOn})} className={`relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200 ${worldbookPermOn ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'}`}>
                    <span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${worldbookPermOn ? 'left-[21px]' : 'left-[3px]'}`} />
                  </button>
                </div>
              </div>

      {/* Work Mode Tip */}
              {workModeOn && (
                <div className="mx-5 mb-4 mt-2 rounded-[14px] bg-[#fefaf3] border border-[#f5ddb0] px-4 py-3">
                  <div className="text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#b07b2a]">⚡ 工作模式已开启</div>
                  <div className="mt-1 text-[calc(11.5px*var(--os-font-scale,1))] leading-relaxed text-[#c49a4c]">
                    {archivePermOn && worldbookPermOn ? '小柚可以读取并编辑角色卷宗和世界书内容。'
                      : archivePermOn ? '小柚可以读取并编辑角色卷宗内容。'
                      : worldbookPermOn ? '小柚可以读取并编辑世界书内容。'
                      : '请至少开启一项权限，小柚才能帮你工作。'}
                  </div>
                </div>
              )}
              {!workModeOn && <div className="h-3" />}
            </div>
          </div>
        );
      })()}

      {/* Hidden file input for camera/image */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file || !onSendImage) return;
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result as string;
            onSendImage(dataUrl);
            setComposerDrawer('none');
          };
          reader.readAsDataURL(file);
          e.target.value = '';
        }}
      />

    </div>
  );
};
