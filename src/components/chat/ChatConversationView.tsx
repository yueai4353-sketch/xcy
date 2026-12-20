import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gift,
  Heart,
  MapPin,
  Mic,
  MicOff,
  MoreHorizontal,
  Package,
  Phone,
  PhoneOff,
  Plus,
  RotateCcw,
  Smile,
  User,
  Users,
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

export interface MagicCardPayload {
  id: string;
  title: string;
  description: string;
  turns: number;
}

export interface ChatBubbleMessage {
  id: string;
  sender: 'them' | 'me';
  text?: string;
  heartColor?: string;
  translation?: string;
  magicCard?: MagicCardPayload;
  time: string;
}

export interface ActiveMagicState {
  id: string;
  title: string;
  description: string;
  remainingTurns: number;
}

interface ChatConversationViewProps {
  contactName: string;
  contactAvatar: string;
  contactStatus: string;
  myAvatar?: string;
  messages: ChatBubbleMessage[];
  settings: ConversationSettings;
  draft: string;
  activeMagic: ActiveMagicState | null;
  onDraftChange: (value: string) => void;
  onSendMessage: (e?: React.FormEvent) => void;
  onSendHeart: () => void;
  onSendMagicCard: (card: MagicCardPayload) => void;
  onDismissMagic: () => void;
  onUpdateSettings: (patch: Partial<ConversationSettings>) => void;
  onBack: () => void;
  onOpenSettings: () => void;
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
  contactName,
  contactAvatar,
  contactStatus,
  myAvatar,
  messages,
  settings,
  draft,
  activeMagic,
  onDraftChange,
  onSendMessage,
  onSendHeart,
  onSendMagicCard,
  onDismissMagic,
  onUpdateSettings,
  onBack,
  onOpenSettings,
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
  const [editLocation, setEditLocation] = useState('');
  const [editHours, setEditHours] = useState('0');
  const [editMinutes, setEditMinutes] = useState('0');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);

  const listRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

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
  };

  const handleToggleOfflineButton = () => {
    if (settings.offlineMode) {
      onUpdateSettings({offlineMode: false});
      setOfflineCardExpanded(false);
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
    if (isInputFocused) {
      if (draft.trim()) {
        onSendMessage();
        setComposerDrawer('none');
      }
      return;
    }
    if (draft.trim()) {
      onSendMessage();
      setComposerDrawer('none');
    } else {
      setComposerDrawer((prev) => (prev === 'magic' ? 'none' : 'magic'));
    }
  };

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f3f3f4] text-[#1c1c1e] px-5 pb-7 pt-11">
      {/* Top Frosted Header (matches IMG_6161) */}
      <header className="relative z-20 flex h-[48px] shrink-0 items-center justify-between gap-2 px-3.5 -mx-5 -mt-11 pt-11 mb-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回消息列表"
            className="glass-surface flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/75 active:scale-95"
          >
            <ChevronLeft className="h-[16px] w-[16px]" strokeWidth={2.2} />
            <span className="hidden sm:inline">返回</span>
          </button>

          <AvatarCircle
            src={contactAvatar}
            alt={contactName}
            sizeClass="h-[36px] w-[36px]"
          />

          <div className="min-w-0 flex-1">
            <div className="truncate text-[calc(15.5px*var(--os-font-scale,1))] font-bold leading-tight text-[#1c1c1e]">
              {contactName}
            </div>
            <div className="mt-0.5 truncate text-[calc(11.5px*var(--os-font-scale,1))] leading-tight text-[#8a8a8f]">
              {contactStatus}
            </div>
          </div>
        </div>

        {/* Right 3 Floating Action Circles */}
        <div className="flex shrink-0 items-center gap-1.5">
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
        {messages.map((msg) => {
          if (msg.sender === 'me' && msg.magicCard) {
            return (
              <div key={msg.id} className="flex items-start justify-end gap-2.5">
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
            );
          }

          if (msg.sender === 'me') {
            return (
              <div key={msg.id} className="flex items-start justify-end gap-2.5">
                <div className="relative max-w-[72%] rounded-[14px] bg-[#1f2023] px-3.5 py-2.5 text-[calc(14.5px*var(--os-font-scale,1))] leading-[1.48] text-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
                  <span
                    aria-hidden="true"
                    className="absolute -right-[5px] top-[12px] h-0 w-0 border-y-[5px] border-l-[6px] border-y-transparent border-l-[#1f2023]"
                  />
                  {msg.heartColor ? (
                    <HeartGlyph color={msg.heartColor} className="h-5 w-5" />
                  ) : (
                    msg.text
                  )}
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

          return (
            <div key={msg.id} className="flex items-start justify-start gap-2.5">
              <AvatarCircle
                src={contactAvatar}
                alt={contactName}
                sizeClass="h-[36px] w-[36px]"
              />

              <div className="flex max-w-[74%] flex-col items-start gap-1.5">
                <div className="relative rounded-[14px] bg-white px-3.5 py-2.5 text-[calc(14.5px*var(--os-font-scale,1))] leading-[1.48] text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[5px] top-[12px] h-0 w-0 border-y-[5px] border-r-[6px] border-y-transparent border-r-white"
                  />
                  {msg.heartColor ? (
                    <HeartGlyph color={msg.heartColor} className="h-5 w-5" />
                  ) : (
                    msg.text
                  )}
                </div>

                {msg.translation && (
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
        })}
      </main>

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
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <RotateCcw className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>重回</span>
            </button>

            <button
              type="button"
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[14px] bg-[#f6f6f8] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#ededf0] active:scale-95"
            >
              <Camera className="h-[17px] w-[17px] text-[#2c2c2e]" strokeWidth={1.8} />
              <span>相机</span>
            </button>

            <button
              type="button"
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
            onSendMessage(e);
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
            placeholder="发消息..."
            aria-label="输入消息"
            className="min-w-0 flex-1 bg-transparent px-1.5 text-[max(16px,calc(16px*var(--os-font-scale,1)))] text-[#1c1c1e] placeholder:text-[calc(14.5px*var(--os-font-scale,1))] placeholder-[#a1a1a6] focus:outline-none"
          />

          <button
            type="button"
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
            aria-label={isInputFocused || draft.trim() ? '发送' : '选择魔法卡'}
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#1f2023] text-white transition hover:bg-[#323338] active:scale-95"
          >
            {isInputFocused ? (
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
                <h2 className="truncate text-[calc(16px*var(--os-font-scale,1))] font-bold leading-tight text-[#1c1c1e]">
                  聊天设置
                </h2>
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
          <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-3.5 py-4">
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
                          onUpdateSettings({offlineMode: false});
                          setOfflineCardExpanded(false);
                        } else {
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
    </div>
  );
};
