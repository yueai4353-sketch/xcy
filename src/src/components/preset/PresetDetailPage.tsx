import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Copy,
  Download,
  Eye,
  Filter,
  GripVertical,
  Maximize2,
  Merge,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {buildPresetPromptMessages} from '../../utils/presetPromptBuilder';

export type PromptEntryCategory = 'chat' | 'marker';
export type PromptEntryRole = 'system' | 'user' | 'assistant';
export type PromptAppScope = 'all' | 'wechat' | 'xiaohongshu';
export type PromptModality = 'all' | 'online' | 'offline' | 'video' | 'voice';
export type PromptInjectMode = 'follow_order' | 'fixed_depth';

export interface PromptEntryItem {
  id: string;
  title: string;
  category: PromptEntryCategory;
  categoryLabel: string;
  role: PromptEntryRole;
  injectMode?: PromptInjectMode;
  appScope?: PromptAppScope;
  modality?: PromptModality;
  depth?: number;
  isMarker?: boolean;
  enabled: boolean;
  content: string;
}

export interface PresetDetailData {
  id: string;
  name: string;
  description: string;
  temperature: number;
  maxTokens: number;
  contextTurns: number;
  prompt: string;
  entries?: PromptEntryItem[];
}

export const APP_SCOPE_LABELS: Record<PromptAppScope, string> = {
  all: '全部 App',
  wechat: '微信',
  xiaohongshu: '小红书',
};

export const MODALITY_LABELS: Record<PromptModality, string> = {
  all: '全部',
  online: '线上',
  offline: '线下',
  video: '视频',
  voice: '语音',
};

export const INJECT_MODE_LABELS: Record<PromptInjectMode, string> = {
  follow_order: '跟随排序',
  fixed_depth: '固定深度',
};

export function createDefaultPromptEntries(): PromptEntryItem[] {
  return [
    {
      id: 'entry-chat-output-format',
      title: '聊天输出格式',
      category: 'chat',
      categoryLabel: '聊天 · 文字',
      role: 'system',
      injectMode: 'follow_order',
      appScope: 'wechat',
      modality: 'online',
      depth: 0,
      enabled: true,
      content:
        '【格式】\n可发多条消息，每条消息之间用一个【空行】分隔\n\n## 富媒体指令（可选）\n【逻辑】\n除了纯文本消息外，你可以使用以下方括号标记发送富媒体动作。每个标记必须用空行与其他内容分隔。仅限以下标记，禁止自创任何其他方括号指令。\n\n### 发红包\n【格式】[红包:金额:留言]\n\n### 转账\n【格式】[转账:金额:留言]',
    },
    {
      id: 'entry-wechat-immerse',
      title: '微信体沉浸指令',
      category: 'chat',
      categoryLabel: '聊天 · 文字',
      role: 'system',
      injectMode: 'follow_order',
      appScope: 'wechat',
      modality: 'online',
      depth: 0,
      enabled: true,
      content:
        '以自然真实的微信聊天口吻回复，单句简短克制，贴近日常即时通讯节奏，避免长篇大论。在你的思维链中，必须以{{char}}第一人称思考，做出符合其人设及现实逻辑的反应。请根据以下用户人设、世界设定、你的人设及指令格式，自然地与用户展开微信互动。',
    },
    {
      id: 'entry-user-persona',
      title: '用户人设',
      category: 'marker',
      categoryLabel: 'Marker',
      role: 'system',
      injectMode: 'follow_order',
      appScope: 'all',
      modality: 'all',
      depth: 0,
      isMarker: true,
      enabled: true,
      content:
        '[用户人设]\n姓名：{{user.name}}\n微信昵称：{{user.nickname}}\n性别：{{user.gender}}\n年龄：{{user.age}}\n职业：{{user.occupation}}\n个性签名：{{user.signature}}\n手机号：{{user.phone}}\n微信号：{{user.wechatId}}\n简介：{{user.bio}}\n自定义设定：{{user.customSettings}}',
    },
    {
      id: 'entry-worldbook',
      title: '世界书',
      category: 'marker',
      categoryLabel: 'Marker',
      role: 'system',
      injectMode: 'follow_order',
      appScope: 'all',
      modality: 'all',
      depth: 0,
      isMarker: true,
      enabled: true,
      content: '',
    },
    {
      id: 'entry-char-desc',
      title: '角色描述',
      category: 'marker',
      categoryLabel: 'Marker',
      role: 'system',
      injectMode: 'follow_order',
      appScope: 'all',
      modality: 'all',
      depth: 0,
      isMarker: true,
      enabled: true,
      content:
        '[角色档案]\n姓名：{{char.name}}\n微信名称：{{char.wechatName}}\n微信号：{{char.wechatId}}\n标签：{{char.tags}}\n时区：{{char.timezone}}\n一句话简介：{{char.briefPersona}}\n人设背景：{{char.persona}}\n性格特征：{{char.personality}}\n自定义设定：{{char.customSettings}}',
    },
    {
      id: 'entry-style-guard',
      title: '对话风格约束',
      category: 'chat',
      categoryLabel: '聊天 · 文字',
      role: 'system',
      injectMode: 'follow_order',
      appScope: 'all',
      modality: 'online',
      depth: 1,
      enabled: true,
      content: '保持角色性格连贯与语言习惯一致，避免出戏或重复口头禅。',
    },
    {
      id: 'entry-memory-flow',
      title: '情绪与记忆衔接',
      category: 'chat',
      categoryLabel: '聊天 · 文字',
      role: 'system',
      injectMode: 'follow_order',
      appScope: 'all',
      modality: 'voice',
      depth: 2,
      enabled: true,
      content: '承接上一轮对话的情绪变化与关键信息，让回应自然有温度。',
    },
    {
      id: 'entry-chat-history',
      title: '聊天历史',
      category: 'marker',
      categoryLabel: 'Marker',
      role: 'system',
      injectMode: 'follow_order',
      appScope: 'all',
      modality: 'all',
      depth: 0,
      isMarker: true,
      enabled: true,
      content: '按预设的上下文轮数自动插入近期聊天记录。',
    },
  ];
}

const ROLE_LABELS: Record<PromptEntryRole, string> = {
  system: 'System',
  user: 'User',
  assistant: 'Assistant',
};

const GreenSwitch: React.FC<{
  checked: boolean;
  label: string;
  onToggle: (e: React.MouseEvent) => void;
}> = ({checked, label, onToggle}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onToggle}
    className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-200 ${
      checked ? 'bg-[#16c656]' : 'bg-[#e5e5ea]'
    }`}
  >
    <span
      className={`absolute top-[2px] h-[26px] w-[26px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${
        checked ? 'left-[22px]' : 'left-[2px]'
      }`}
    />
  </button>
);

interface PresetDetailPageProps {
  preset: PresetDetailData;
  allPresets: PresetDetailData[];
  onBack: () => void;
  onUpdate: (next: PresetDetailData) => void;
  onDuplicate: (source: PresetDetailData) => void;
  onResetDefault: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export const PresetDetailPage: React.FC<PresetDetailPageProps> = ({
  preset,
  allPresets,
  onBack,
  onUpdate,
  onDuplicate,
  onResetDefault,
  onShowToast,
}) => {
  const entries = useMemo(
    () =>
      Array.isArray(preset.entries) && preset.entries.length > 0
        ? preset.entries
        : createDefaultPromptEntries(),
    [preset.entries],
  );

  const [paramsOpen, setParamsOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<
    'all' | 'wechat' | 'xiaohongshu' | 'marker'
  >('all');
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [fullscreenEntryId, setFullscreenEntryId] = useState<string | null>(
    null,
  );

  // Long-press drag-to-reorder state
  const [draggingEntryId, setDraggingEntryId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dragSessionRef = useRef<{
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    lastY: number;
    active: boolean;
    moved: boolean;
    timerId: number | null;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const presetRef = useRef(preset);
  presetRef.current = preset;
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  const [showMergeModal, setShowMergeModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showAddEntryModal, setShowAddEntryModal] = useState(false);
  const [showOrderPreviewModal, setShowOrderPreviewModal] = useState(false);
  const [previewApp, setPreviewApp] = useState<'wechat' | 'xiaohongshu'>(
    'wechat',
  );
  const [previewModality, setPreviewModality] = useState<
    'online' | 'offline' | 'video' | 'voice'
  >('online');

  // Add entry form draft (mirrors IMG_6164 fields)
  const [newEntryTitle, setNewEntryTitle] = useState('');
  const [newEntryCategory, setNewEntryCategory] =
    useState<PromptEntryCategory>('chat');
  const [newEntryInjectMode, setNewEntryInjectMode] =
    useState<PromptInjectMode>('follow_order');
  const [newEntryRole, setNewEntryRole] = useState<PromptEntryRole>('system');
  const [newEntryAppScope, setNewEntryAppScope] =
    useState<PromptAppScope>('wechat');
  const [newEntryModality, setNewEntryModality] =
    useState<PromptModality>('online');
  const [newEntryDepth, setNewEntryDepth] = useState(0);
  const [newEntryContent, setNewEntryContent] = useState('');

  const otherPresets = useMemo(
    () => allPresets.filter((p) => p.id !== preset.id),
    [allPresets, preset.id],
  );

  const filteredEntries = useMemo(() => {
    if (activeFilter === 'all') return entries;
    if (activeFilter === 'marker') {
      return entries.filter((item) => item.category === 'marker');
    }
    return entries.filter(
      (item) => (item.appScope ?? 'all') === activeFilter || (item.appScope ?? 'all') === 'all',
    );
  }, [entries, activeFilter]);

  const fullscreenEntry = fullscreenEntryId
    ? entries.find((item) => item.id === fullscreenEntryId) ?? null
    : null;

  const previewMessages = useMemo(
    () =>
      buildPresetPromptMessages({
        preset: {...preset, entries},
        app: previewApp,
        modality: previewModality,
        chatHistory: [
          {role: 'user', content: '（当前对话历史示例消息）'},
        ],
      }),
    [preset, entries, previewApp, previewModality],
  );

  const updateEntries = (nextEntries: PromptEntryItem[]) => {
    onUpdate({
      ...preset,
      entries: nextEntries,
    });
  };

  const handleToggleEntry = (id: string) => {
    updateEntries(
      entries.map((item) =>
        item.id === id ? {...item, enabled: !item.enabled} : item,
      ),
    );
  };

  const handleUpdateEntryField = (
    id: string,
    patch: Partial<PromptEntryItem>,
  ) => {
    updateEntries(
      entries.map((item) => (item.id === id ? {...item, ...patch} : item)),
    );
  };

  const handleMoveEntry = (id: string, direction: -1 | 1) => {
    const idx = entries.findIndex((e) => e.id === id);
    if (idx < 0) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= entries.length) return;
    const next = [...entries];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    updateEntries(next);
  };

  const handleDeleteEntry = (id: string) => {
    updateEntries(entries.filter((item) => item.id !== id));
    if (expandedEntryId === id) setExpandedEntryId(null);
    if (fullscreenEntryId === id) setFullscreenEntryId(null);
    onShowToast('已删除条目');
  };

  const savedScrollTopRef = useRef<number | null>(null);

  const lockScrollContainer = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    savedScrollTopRef.current = el.scrollTop;
    el.style.overflowY = 'hidden';
    el.style.touchAction = 'none';
    el.style.setProperty('-webkit-overflow-scrolling', 'auto');
    el.scrollTop = savedScrollTopRef.current;
  };

  const unlockScrollContainer = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.style.overflowY = '';
    el.style.touchAction = '';
    el.style.removeProperty('-webkit-overflow-scrolling');
    if (savedScrollTopRef.current !== null) {
      el.scrollTop = savedScrollTopRef.current;
      savedScrollTopRef.current = null;
    }
  };

  useEffect(() => {
    const reorderByPointer = (dragId: string, clientY: number) => {
      const currentList = entriesRef.current;
      const fromIdx = currentList.findIndex((item) => item.id === dragId);
      if (fromIdx < 0) return false;

      let targetIdx = fromIdx;
      for (let i = 0; i < currentList.length; i++) {
        if (i === fromIdx) continue;
        const item = currentList[i];
        const el = cardRefs.current.get(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        if (i < fromIdx && clientY < midY) {
          targetIdx = i;
          break;
        }
        if (i > fromIdx && clientY > midY) {
          targetIdx = i;
        }
      }

      if (targetIdx === fromIdx) return false;

      const nextList = [...currentList];
      const [moved] = nextList.splice(fromIdx, 1);
      nextList.splice(targetIdx, 0, moved);
      entriesRef.current = nextList;
      onUpdateRef.current({
        ...presetRef.current,
        entries: nextList,
      });
      return true;
    };

    const updateActiveDragPosition = (
      session: NonNullable<typeof dragSessionRef.current>,
      clientY: number,
    ) => {
      const swapped = reorderByPointer(session.id, clientY);
      if (swapped) {
        session.moved = true;
        session.lastY = clientY;
        setDragOffsetY(0);
      } else {
        setDragOffsetY(clientY - session.lastY);
      }
    };

    const cancelPendingTimer = (
      session: NonNullable<typeof dragSessionRef.current>,
    ) => {
      if (session.timerId !== null) {
        window.clearTimeout(session.timerId);
        session.timerId = null;
      }
      dragSessionRef.current = null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      if (!session.active) {
        const dist = Math.hypot(
          e.clientX - session.startX,
          e.clientY - session.startY,
        );
        if (dist > 8) {
          cancelPendingTimer(session);
        }
        return;
      }

      e.preventDefault();
      updateActiveDragPosition(session, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;

      const touch = e.touches[0];
      if (!session.active) {
        if (touch) {
          const dist = Math.hypot(
            touch.clientX - session.startX,
            touch.clientY - session.startY,
          );
          if (dist > 8) {
            cancelPendingTimer(session);
          }
        }
        return;
      }

      if (e.cancelable) {
        e.preventDefault();
      }
      if (touch) {
        updateActiveDragPosition(session, touch.clientY);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (dragSessionRef.current?.active && e.cancelable) {
        e.preventDefault();
      }
    };

    const finishActiveDrag = () => {
      const session = dragSessionRef.current;
      if (!session) return;
      if (session.timerId !== null) {
        window.clearTimeout(session.timerId);
      }
      if (session.active) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);
        unlockScrollContainer();
        setDraggingEntryId(null);
        setDragOffsetY(0);
      }
      dragSessionRef.current = null;
    };

    const endDrag = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      finishActiveDrag();
    };

    const handleTouchEnd = () => {
      const session = dragSessionRef.current;
      if (!session) return;
      finishActiveDrag();
    };

    window.addEventListener('pointermove', handlePointerMove, {passive: false});
    window.addEventListener('touchmove', handleTouchMove, {passive: false});
    window.addEventListener('wheel', handleWheel, {passive: false});
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('touchcancel', handleTouchEnd);
    window.addEventListener('blur', finishActiveDrag);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('blur', finishActiveDrag);
      unlockScrollContainer();
      const session = dragSessionRef.current;
      if (session?.timerId !== null && session?.timerId !== undefined) {
        window.clearTimeout(session.timerId);
      }
    };
  }, []);

  const handleEntryPointerDown = (
    e: React.PointerEvent,
    entryId: string,
    immediate = false,
  ) => {
    if (multiSelectMode || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest(
        '[role="switch"], input, textarea, select, [data-no-drag="true"]',
      )
    ) {
      return;
    }

    if (dragSessionRef.current?.timerId !== null && dragSessionRef.current) {
      window.clearTimeout(dragSessionRef.current.timerId);
    }

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;

    const activateDrag = () => {
      const session = dragSessionRef.current;
      if (!session || session.id !== entryId || session.pointerId !== pointerId) {
        return;
      }
      session.active = true;
      session.timerId = null;
      session.lastY = startY;
      lockScrollContainer();
      setDraggingEntryId(entryId);
      setDragOffsetY(0);
    };

    const timerId = immediate
      ? null
      : window.setTimeout(activateDrag, 220);

    dragSessionRef.current = {
      id: entryId,
      pointerId,
      startX,
      startY,
      lastY: startY,
      active: immediate,
      moved: false,
      timerId,
    };

    if (immediate) {
      lockScrollContainer();
      setDraggingEntryId(entryId);
      setDragOffsetY(0);
    }
  };

  const handleToggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleBatchToggle = (enabled: boolean) => {
    if (selectedIds.length === 0) return;
    const set = new Set(selectedIds);
    updateEntries(
      entries.map((item) => (set.has(item.id) ? {...item, enabled} : item)),
    );
    onShowToast(enabled ? '已开启所选条目' : '已关闭所选条目');
  };

  const handleExportPreset = () => {
    const payload = {
      ...preset,
      entries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${preset.name || 'preset'}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast('已导出预设 JSON');
  };

  const handleMergeFrom = (source: PresetDetailData) => {
    const sourceEntries =
      Array.isArray(source.entries) && source.entries.length > 0
        ? source.entries
        : createDefaultPromptEntries();
    const existingTitles = new Set(entries.map((e) => e.title));
    const toAppend = sourceEntries
      .filter((e) => !existingTitles.has(e.title))
      .map((e, idx) => ({
        ...e,
        id: `merged-${Date.now()}-${idx}`,
      }));

    if (toAppend.length === 0) {
      setShowMergeModal(false);
      onShowToast('没有新的可缝合条目');
      return;
    }

    updateEntries([...entries, ...toAppend]);
    setShowMergeModal(false);
    onShowToast(`已缝合 ${toAppend.length} 条条目`);
  };

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newEntryTitle.trim();
    if (!title) return;

    const item: PromptEntryItem = {
      id: `entry-${Date.now()}`,
      title,
      category: newEntryCategory,
      categoryLabel: newEntryCategory === 'marker' ? 'Marker' : '聊天 · 文字',
      role: newEntryRole,
      injectMode: newEntryInjectMode,
      appScope: newEntryAppScope,
      modality: newEntryModality,
      depth: newEntryDepth,
      isMarker: newEntryCategory === 'marker',
      enabled: true,
      content: newEntryContent.trim() || '自定义条目指令内容',
    };

    updateEntries([...entries, item]);
    setNewEntryTitle('');
    setNewEntryContent('');
    setNewEntryDepth(0);
    setNewEntryInjectMode('follow_order');
    setNewEntryAppScope('wechat');
    setNewEntryModality('online');
    setShowAddEntryModal(false);
    setExpandedEntryId(item.id);
    onShowToast('已新增条目');
  };

  const isDefaultDisplay =
    preset.id === 'preset-default' && !preset.name.includes('内置')
      ? `${preset.name}（内置）`
      : preset.name;

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f5f5f7] text-[#1c1c1e]">
      {/* Sticky Frosted Header */}
      <header className="flex h-[56px] shrink-0 items-center justify-between border-b border-black/[0.04] bg-white/88 px-3 pt-1 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回预设列表"
          className="flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#4e5056] transition hover:bg-black/[0.04] active:scale-95"
        >
          <ChevronLeft className="h-[22px] w-[22px]" strokeWidth={2.2} />
        </button>

        <h1 className="max-w-[220px] truncate text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#6e6f75]">
          {isDefaultDisplay}
        </h1>

        <button
          type="button"
          onClick={() => setShowOrderPreviewModal(true)}
          aria-label="预览发送顺序"
          className="flex h-[38px] w-[38px] items-center justify-center rounded-full text-[#4e5056] transition hover:bg-black/[0.04] active:scale-95"
        >
          <Eye className="h-[19px] w-[19px]" strokeWidth={2} />
        </button>
      </header>

      {/* Scrollable Body */}
      <div
        ref={scrollContainerRef}
        className={`no-scrollbar min-h-0 flex-1 overscroll-contain px-4 pt-4 ${
          draggingEntryId ? 'overflow-y-hidden touch-none' : 'overflow-y-auto'
        } ${multiSelectMode ? 'pb-24' : 'pb-10'}`}
      >
        {/* Action Pills Grid */}
        <div className="flex flex-col items-center gap-2.5">
          <div className="flex w-full items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowMergeModal(true)}
              className="flex h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#7a7b80] shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition hover:bg-[#fafafa] active:scale-95"
            >
              <Merge className="h-[15px] w-[15px] shrink-0" strokeWidth={1.9} />
              <span>缝合预设</span>
            </button>

            <button
              type="button"
              onClick={() => onDuplicate(preset)}
              className="flex h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition hover:bg-[#fafafa] active:scale-95"
            >
              <Copy className="h-[15px] w-[15px] shrink-0" strokeWidth={1.9} />
              <span>复制预设</span>
            </button>

            <button
              type="button"
              onClick={handleExportPreset}
              className="flex h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#09090b] px-3 text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-white shadow-[0_4px_14px_rgba(0,0,0,0.14)] transition hover:bg-[#1f1f23] active:scale-95"
            >
              <Download
                className="h-[15px] w-[15px] shrink-0"
                strokeWidth={2}
              />
              <span>导出预设</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowResetModal(true)}
            className="flex h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white px-5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition hover:bg-[#fafafa] active:scale-95"
          >
            <RotateCcw className="h-[15px] w-[15px]" strokeWidth={1.9} />
            <span>重置默认</span>
          </button>
        </div>

        {/* Preset Info Section */}
        <section className="mt-6">
          <h2 className="px-1 text-[calc(20px*var(--os-font-scale,1))] font-bold tracking-tight text-[#0c0c0e]">
            Preset Info
          </h2>

          <div className="mt-3 rounded-[24px] bg-white p-4 shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
            <label
              htmlFor="preset-detail-name"
              className="block px-0.5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#4a4b50]"
            >
              预设名称
            </label>
            <input
              id="preset-detail-name"
              type="text"
              value={preset.name}
              onChange={(e) => onUpdate({...preset, name: e.target.value})}
              placeholder="输入预设名称"
              className="mt-2 h-[46px] w-full rounded-[14px] bg-[#f2f2f4] px-3.5 text-[calc(15px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#9a9aa0] focus:outline-none"
            />

            <label
              htmlFor="preset-detail-desc"
              className="mt-4 block px-0.5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#4a4b50]"
            >
              简介描述
            </label>
            <textarea
              id="preset-detail-desc"
              rows={2}
              value={preset.description}
              onChange={(e) =>
                onUpdate({...preset, description: e.target.value})
              }
              placeholder="输入预设简介..."
              className="mt-2 w-full resize-none rounded-[14px] bg-[#f2f2f4] px-3.5 py-3 text-[calc(14.5px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e] placeholder-[#9a9aa0] focus:outline-none"
            />

            {/* Collapsible 生成参数 Drawer */}
            <div className="mt-3.5 overflow-hidden rounded-[16px] border border-black/[0.04] bg-[#fbfbfc]">
              <button
                type="button"
                aria-expanded={paramsOpen}
                onClick={() => setParamsOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[#f5f5f7]"
              >
                <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                  生成参数
                </span>
                <div className="flex items-center gap-2 text-[#8a8a8f]">
                  <MoreHorizontal className="h-[17px] w-[17px]" />
                  <ChevronDown
                    className={`h-[17px] w-[17px] transition-transform duration-200 ${
                      paramsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {paramsOpen && (
                <div className="flex flex-col gap-4 border-t border-black/[0.04] px-4 pb-4 pt-3.5">
                  <div>
                    <div className="flex items-center justify-between text-[calc(13px*var(--os-font-scale,1))]">
                      <span className="text-[#4a4b50]">温度</span>
                      <span className="font-mono font-semibold text-[#1c1c1e] tabular-nums">
                        {preset.temperature.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.1"
                      value={preset.temperature}
                      onChange={(e) =>
                        onUpdate({
                          ...preset,
                          temperature: Number(e.target.value),
                        })
                      }
                      className="theme-slider mt-2 w-full"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[calc(13px*var(--os-font-scale,1))]">
                      <span className="text-[#4a4b50]">回复长度</span>
                      <span className="font-mono font-semibold text-[#1c1c1e] tabular-nums">
                        {preset.maxTokens}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="256"
                      max="4096"
                      step="128"
                      value={preset.maxTokens}
                      onChange={(e) =>
                        onUpdate({
                          ...preset,
                          maxTokens: Number(e.target.value),
                        })
                      }
                      className="theme-slider mt-2 w-full"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[calc(13px*var(--os-font-scale,1))]">
                      <span className="text-[#4a4b50]">上下文轮数</span>
                      <span className="font-mono font-semibold text-[#1c1c1e] tabular-nums">
                        {preset.contextTurns} 轮
                      </span>
                    </div>
                    <input
                      type="range"
                      min="4"
                      max="40"
                      step="2"
                      value={preset.contextTurns}
                      onChange={(e) =>
                        onUpdate({
                          ...preset,
                          contextTurns: Number(e.target.value),
                        })
                      }
                      className="theme-slider mt-2 w-full"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Prompt Entries Section */}
        <section className="mt-6">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="truncate text-[calc(18.5px*var(--os-font-scale,1))] font-bold tracking-tight text-[#0c0c0e] tabular-nums">
              Prompt Entries ({entries.length})
            </h2>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setFilterOpen((v) => !v)}
                className={`flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[calc(12.5px*var(--os-font-scale,1))] font-medium shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition active:scale-95 ${
                  activeFilter !== 'all' || filterOpen
                    ? 'bg-[#1c1c1e] text-white'
                    : 'bg-white text-[#1c1c1e]'
                }`}
              >
                <Filter className="h-[13px] w-[13px]" strokeWidth={2} />
                <span>按 App</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMultiSelectMode((v) => !v);
                  setSelectedIds([]);
                }}
                className={`flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[calc(12.5px*var(--os-font-scale,1))] font-medium shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition active:scale-95 ${
                  multiSelectMode
                    ? 'bg-[#1c1c1e] text-white'
                    : 'bg-white text-[#1c1c1e]'
                }`}
              >
                <CheckSquare className="h-[13px] w-[13px]" strokeWidth={2} />
                <span>多选</span>
              </button>
            </div>
          </div>

          {/* Interactive App Filter Row */}
          {filterOpen && (
            <div className="animate-os-fade-in mt-3 flex flex-wrap items-center gap-2">
              {(
                [
                  {id: 'all', label: '全部'},
                  {id: 'wechat', label: '微信'},
                  {id: 'xiaohongshu', label: '小红书'},
                  {id: 'marker', label: 'Marker'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActiveFilter(opt.id)}
                  className={`rounded-full px-3.5 py-1.5 text-[calc(12.5px*var(--os-font-scale,1))] font-medium transition ${
                    activeFilter === opt.id
                      ? 'bg-[#1c1c1e] text-white'
                      : 'bg-white text-[#55575d] shadow-[0_1px_5px_rgba(0,0,0,0.03)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Prompt Entry Cards (long-press any row or grip to drag & reorder) */}
          <div className="mt-3.5 flex flex-col gap-2.5">
            {filteredEntries.map((entry) => {
              const isExpanded = expandedEntryId === entry.id;
              const isSelected = selectedIds.includes(entry.id);
              const isDragging = draggingEntryId === entry.id;
              const injectMode = entry.injectMode ?? 'follow_order';
              const appScope = entry.appScope ?? 'all';
              const modality = entry.modality ?? 'all';
              const entryIndex = entries.findIndex((e) => e.id === entry.id);

              return (
                <div
                  key={entry.id}
                  ref={(el) => {
                    if (el) {
                      cardRefs.current.set(entry.id, el);
                    } else {
                      cardRefs.current.delete(entry.id);
                    }
                  }}
                  style={
                    isDragging
                      ? {
                          transform: `translate3d(0, ${dragOffsetY}px, 0) scale(1.02)`,
                        }
                      : undefined
                  }
                  className={`overflow-hidden rounded-[22px] bg-white ${
                    isDragging
                      ? 'relative z-20 touch-none shadow-[0_14px_32px_rgba(0,0,0,0.14)] ring-1 ring-black/10 select-none'
                      : 'shadow-[0_2px_10px_rgba(0,0,0,0.025)] transition'
                  } ${isSelected ? 'ring-2 ring-[#1c1c1e]' : ''}`}
                >
                  {/* Collapsed Header Row */}
                  <div
                    onPointerDown={(e) => handleEntryPointerDown(e, entry.id)}
                    onContextMenu={(e) => {
                      if (!multiSelectMode) e.preventDefault();
                    }}
                    className={`flex items-center gap-2.5 px-3.5 py-3.5 ${
                      !multiSelectMode
                        ? 'select-none [-webkit-touch-callout:none]'
                        : ''
                    }`}
                  >
                    {multiSelectMode ? (
                      <button
                        type="button"
                        onClick={() => handleToggleSelectId(entry.id)}
                        aria-label={`选择 ${entry.title}`}
                        className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border transition ${
                          isSelected
                            ? 'border-[#1c1c1e] bg-[#1c1c1e] text-white'
                            : 'border-[#c7c7cc] bg-white'
                        }`}
                      >
                        {isSelected && (
                          <Check className="h-[13px] w-[13px]" strokeWidth={2.6} />
                        )}
                      </button>
                    ) : (
                      <MessageSquare
                        className="h-[18px] w-[18px] shrink-0 text-[#6e6f75]"
                        strokeWidth={1.8}
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (suppressNextClickRef.current) return;
                        if (multiSelectMode) {
                          handleToggleSelectId(entry.id);
                        } else {
                          setExpandedEntryId((prev) =>
                            prev === entry.id ? null : entry.id,
                          );
                        }
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        {!multiSelectMode && (
                          <span
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              handleEntryPointerDown(e, entry.id, true);
                            }}
                            aria-label="拖动排序"
                            className="flex shrink-0 touch-none cursor-grab items-center py-0.5 active:cursor-grabbing"
                          >
                            <GripVertical
                              className="h-[14px] w-[14px] text-[#c7c7cc]"
                              strokeWidth={2}
                            />
                          </span>
                        )}
                        {entry.isMarker ? (
                          <span
                            aria-hidden="true"
                            className="shrink-0 text-[calc(12px*var(--os-font-scale,1))] text-[#55575d]"
                          >
                            ◇
                          </span>
                        ) : (
                          <ChevronRight
                            className={`h-[13px] w-[13px] shrink-0 text-[#55575d] transition-transform duration-150 ${
                              isExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        )}
                        <span className="truncate text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                          {entry.title}
                        </span>
                      </div>

                      {!isExpanded && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-[18px]">
                          <span
                            className={`rounded-[6px] px-2 py-[2px] text-[calc(11px*var(--os-font-scale,1))] font-medium ${
                              entry.category === 'marker'
                                ? 'bg-[#fff1dc] text-[#d98218]'
                                : 'bg-[#e3f9eb] text-[#17a34a]'
                            }`}
                          >
                            {entry.categoryLabel}
                          </span>
                          <span className="rounded-[6px] bg-[#f1f2f4] px-2 py-[2px] text-[calc(11px*var(--os-font-scale,1))] font-medium text-[#7c7f87]">
                            {APP_SCOPE_LABELS[appScope]} ·{' '}
                            {MODALITY_LABELS[modality]}
                          </span>
                          <span className="rounded-[6px] bg-[#f1f2f4] px-2 py-[2px] text-[calc(11px*var(--os-font-scale,1))] font-medium text-[#7c7f87]">
                            {INJECT_MODE_LABELS[injectMode]}
                          </span>
                        </div>
                      )}
                    </button>

                    <GreenSwitch
                      checked={entry.enabled}
                      label={`${entry.title} 开关`}
                      onToggle={(e) => {
                        e.stopPropagation();
                        handleToggleEntry(entry.id);
                      }}
                    />
                  </div>

                  {/* Expanded Body (faithfully matching IMG_6164_cbd03306.jpeg) */}
                  {!multiSelectMode && isExpanded && (
                    <div className="px-4 pb-4">
                      {/* Dashed Horizontal Divider */}
                      <div className="border-t border-dashed border-black/[0.08]" />

                      {/* Sub-Header Row */}
                      <div className="mt-3.5 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">▸</span>
                          <input
                            type="text"
                            value={entry.title}
                            onChange={(e) =>
                              handleUpdateEntryField(entry.id, {
                                title: e.target.value,
                              })
                            }
                            aria-label="条目标题"
                            className="min-w-0 flex-1 bg-transparent text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#6d6e74] focus:text-[#1c1c1e] focus:outline-none"
                          />
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={entryIndex <= 0}
                            onClick={() => handleMoveEntry(entry.id, -1)}
                            aria-label="上移顺序"
                            className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#f4f4f6] text-[#6d6e74] transition hover:bg-[#e8e8ec] disabled:opacity-35"
                          >
                            <ArrowUp className="h-[13px] w-[13px]" />
                          </button>
                          <button
                            type="button"
                            disabled={entryIndex >= entries.length - 1}
                            onClick={() => handleMoveEntry(entry.id, 1)}
                            aria-label="下移顺序"
                            className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#f4f4f6] text-[#6d6e74] transition hover:bg-[#e8e8ec] disabled:opacity-35"
                          >
                            <ArrowDown className="h-[13px] w-[13px]" />
                          </button>
                        </div>
                      </div>

                      {/* Content Textarea Box with Top-Right Expand Icon */}
                      <div className="relative mt-3 rounded-[16px] bg-[#f4f4f6] p-3.5 pr-9">
                        <button
                          type="button"
                          onClick={() => setFullscreenEntryId(entry.id)}
                          aria-label="放大编辑指令内容"
                          className="absolute right-2.5 top-2.5 flex h-[26px] w-[26px] items-center justify-center rounded-full text-[#8e8e93] transition hover:bg-black/[0.06] hover:text-[#1c1c1e]"
                        >
                          <Maximize2 className="h-[14px] w-[14px]" />
                        </button>
                        <textarea
                          rows={6}
                          value={entry.content}
                          onChange={(e) =>
                            handleUpdateEntryField(entry.id, {
                              content: e.target.value,
                            })
                          }
                          placeholder="输入提示词指令内容..."
                          className="no-scrollbar w-full resize-none bg-transparent text-[calc(14px*var(--os-font-scale,1))] leading-[1.6] text-[#2c2c2e] placeholder-[#9a9aa0] focus:outline-none"
                        />
                      </div>

                      {/* 2x2 Settings Box matching IMG_6164 */}
                      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 rounded-[16px] bg-[#f4f4f6] p-4">
                        {/* Top-Left: 注入方式 */}
                        <div className="min-w-0">
                          <div className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                            注入方式
                          </div>
                          <div className="relative mt-1.5 flex items-center">
                            <select
                              aria-label="注入方式"
                              value={injectMode}
                              onChange={(e) =>
                                handleUpdateEntryField(entry.id, {
                                  injectMode: e.target.value as PromptInjectMode,
                                })
                              }
                              className="w-full appearance-none bg-transparent pr-5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                            >
                              <option value="follow_order">跟随排序</option>
                              <option value="fixed_depth">固定深度</option>
                            </select>
                            <ChevronsUpDown
                              className="pointer-events-none absolute right-0 h-[14px] w-[14px] text-[#1c1c1e]"
                              strokeWidth={2}
                            />
                          </div>
                        </div>

                        {/* Top-Right: Inject Depth */}
                        <div className="min-w-0">
                          <div className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                            Inject Depth
                          </div>
                          <input
                            type="number"
                            aria-label="Inject Depth"
                            min="0"
                            max="20"
                            value={entry.depth ?? 0}
                            onChange={(e) =>
                              handleUpdateEntryField(entry.id, {
                                depth: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="mt-1.5 w-full bg-transparent text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] tabular-nums focus:outline-none"
                          />
                        </div>

                        {/* Bottom-Left: Role */}
                        <div className="min-w-0">
                          <div className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">Role</div>
                          <div className="relative mt-1.5 flex items-center">
                            <select
                              aria-label="Role"
                              value={entry.role}
                              onChange={(e) =>
                                handleUpdateEntryField(entry.id, {
                                  role: e.target.value as PromptEntryRole,
                                })
                              }
                              className="w-full appearance-none bg-transparent pr-5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                            >
                              <option value="system">System</option>
                              <option value="user">User</option>
                              <option value="assistant">Assistant</option>
                            </select>
                            <ChevronsUpDown
                              className="pointer-events-none absolute right-0 h-[14px] w-[14px] text-[#1c1c1e]"
                              strokeWidth={2}
                            />
                          </div>
                        </div>

                        {/* Bottom-Right: 适用范围 (App + 线上/线下/视频/语音) */}
                        <div className="min-w-0">
                          <div className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                            适用范围
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="relative flex min-w-0 flex-1 items-center">
                              <select
                                aria-label="适用 App"
                                value={appScope}
                                onChange={(e) =>
                                  handleUpdateEntryField(entry.id, {
                                    appScope: e.target.value as PromptAppScope,
                                  })
                                }
                                className="w-full appearance-none truncate bg-transparent pr-4 text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                              >
                                <option value="all">全部</option>
                                <option value="wechat">微信</option>
                                <option value="xiaohongshu">小红书</option>
                              </select>
                              <ChevronsUpDown
                                className="pointer-events-none absolute right-0 h-[13px] w-[13px] text-[#1c1c1e]"
                                strokeWidth={2}
                              />
                            </div>

                            <div className="relative flex min-w-0 flex-1 items-center">
                              <select
                                aria-label="适用场景"
                                value={modality}
                                onChange={(e) =>
                                  handleUpdateEntryField(entry.id, {
                                    modality: e.target.value as PromptModality,
                                  })
                                }
                                className="w-full appearance-none truncate bg-transparent pr-4 text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                              >
                                <option value="all">全部</option>
                                <option value="online">线上</option>
                                <option value="offline">线下</option>
                                <option value="video">视频</option>
                                <option value="voice">语音</option>
                              </select>
                              <ChevronsUpDown
                                className="pointer-events-none absolute right-0 h-[13px] w-[13px] text-[#1c1c1e]"
                                strokeWidth={2}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between px-0.5">
                        <span className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                          {injectMode === 'follow_order'
                            ? `按列表第 ${entryIndex + 1} 顺位注入`
                            : `倒数第 ${entry.depth ?? 0} 轮深度注入`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#e04f44] transition hover:bg-[#fee2e2]"
                        >
                          <Trash2 className="h-[13px] w-[13px]" />
                          <span>删除</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => setShowAddEntryModal(true)}
              className="mt-1 flex h-[46px] w-full items-center justify-center gap-1.5 rounded-[20px] border border-dashed border-black/15 bg-white/70 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#55575d] transition hover:bg-white active:scale-[0.99]"
            >
              <Plus className="h-[15px] w-[15px]" strokeWidth={2.2} />
              <span>新增条目</span>
            </button>
          </div>
        </section>
      </div>

      {/* Multi-Select Bottom Action Bar */}
      {multiSelectMode && (
        <div className="absolute bottom-[18px] left-4 right-4 z-30 flex items-center justify-between gap-2 rounded-full bg-[#1c1c1e]/95 px-3 py-2 text-white shadow-[0_10px_28px_rgba(0,0,0,0.22)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              if (selectedIds.length === filteredEntries.length) {
                setSelectedIds([]);
              } else {
                setSelectedIds(filteredEntries.map((e) => e.id));
              }
            }}
            className="whitespace-nowrap rounded-full px-3 py-1.5 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-white/90 hover:bg-white/10"
          >
            {selectedIds.length === filteredEntries.length &&
            filteredEntries.length > 0
              ? '取消全选'
              : '全选'}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => handleBatchToggle(true)}
              className="whitespace-nowrap rounded-full bg-[#16c656] px-3 py-1.5 text-[calc(12px*var(--os-font-scale,1))] font-semibold text-white disabled:opacity-40"
            >
              开启
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => handleBatchToggle(false)}
              className="whitespace-nowrap rounded-full bg-white/15 px-3 py-1.5 text-[calc(12px*var(--os-font-scale,1))] font-semibold text-white disabled:opacity-40"
            >
              关闭
            </button>
            <button
              type="button"
              onClick={() => {
                setMultiSelectMode(false);
                setSelectedIds([]);
              }}
              className="whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-[calc(12px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]"
            >
              完成
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen Text Editor Modal for a Prompt Entry */}
      {fullscreenEntry && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
          onClick={() => setFullscreenEntryId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex h-[78%] w-full flex-col overflow-hidden rounded-[24px] bg-white p-4 shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between pb-3">
              <span className="truncate text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                {fullscreenEntry.title}
              </span>
              <button
                type="button"
                onClick={() => setFullscreenEntryId(null)}
                aria-label="收起编辑器"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f4f6] text-[#55575d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              autoFocus
              value={fullscreenEntry.content}
              onChange={(e) =>
                handleUpdateEntryField(fullscreenEntry.id, {
                  content: e.target.value,
                })
              }
              className="no-scrollbar min-h-0 flex-1 resize-none rounded-[16px] bg-[#f4f4f6] p-3.5 text-[calc(14.5px*var(--os-font-scale,1))] leading-[1.65] text-[#1c1c1e] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Add Prompt Entry Modal (mirrors IMG_6164 layout) */}
      {showAddEntryModal && (
        <div
          className="absolute inset-0 z-40 flex items-end bg-black/35"
          onClick={() => setShowAddEntryModal(false)}
        >
          <form
            onSubmit={handleCreateEntry}
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex max-h-[88%] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-black/[0.04] px-4 py-3.5">
              <button
                type="button"
                onClick={() => setShowAddEntryModal(false)}
                aria-label="取消"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#8a8a8f] hover:bg-[#f4f4f6]"
              >
                <X className="h-[20px] w-[20px]" strokeWidth={1.8} />
              </button>
              <h3 className="text-[calc(16.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                新建条目
              </h3>
              <button
                type="submit"
                disabled={!newEntryTitle.trim()}
                aria-label="保存条目"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#1c1c1e] hover:bg-[#f4f4f6] disabled:opacity-35"
              >
                <Check className="h-[20px] w-[20px]" strokeWidth={2.2} />
              </button>
            </div>

            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-4">
              {/* Sub-header Title Input */}
              <div className="flex items-center gap-1.5 px-1">
                <span className="text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">▸</span>
                <input
                  type="text"
                  autoFocus
                  value={newEntryTitle}
                  onChange={(e) => setNewEntryTitle(e.target.value)}
                  placeholder="输入条目名称（例如：微信体沉浸指令）"
                  className="w-full bg-transparent text-[calc(15.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] placeholder-[#9a9aa0] focus:outline-none"
                />
              </div>

              {/* Prompt Content Box */}
              <div className="mt-3 rounded-[16px] bg-[#f4f4f6] p-3.5">
                <textarea
                  rows={5}
                  value={newEntryContent}
                  onChange={(e) => setNewEntryContent(e.target.value)}
                  placeholder="填写指令内容，可使用 {{user.name}}、{{char.name}} 等变量..."
                  className="no-scrollbar w-full resize-none bg-transparent text-[calc(14px*var(--os-font-scale,1))] leading-[1.6] text-[#1c1c1e] placeholder-[#9a9aa0] focus:outline-none"
                />
              </div>

              {/* 2x2 Settings Box matching IMG_6164 */}
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 rounded-[16px] bg-[#f4f4f6] p-4">
                <div className="min-w-0">
                  <div className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">注入方式</div>
                  <div className="relative mt-1.5 flex items-center">
                    <select
                      aria-label="注入方式"
                      value={newEntryInjectMode}
                      onChange={(e) =>
                        setNewEntryInjectMode(
                          e.target.value as PromptInjectMode,
                        )
                      }
                      className="w-full appearance-none bg-transparent pr-5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                    >
                      <option value="follow_order">跟随排序</option>
                      <option value="fixed_depth">固定深度</option>
                    </select>
                    <ChevronsUpDown
                      className="pointer-events-none absolute right-0 h-[14px] w-[14px] text-[#1c1c1e]"
                      strokeWidth={2}
                    />
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">Inject Depth</div>
                  <input
                    type="number"
                    aria-label="Inject Depth"
                    min="0"
                    max="20"
                    value={newEntryDepth}
                    onChange={(e) =>
                      setNewEntryDepth(Math.max(0, Number(e.target.value)))
                    }
                    className="mt-1.5 w-full bg-transparent text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] tabular-nums focus:outline-none"
                  />
                </div>

                <div className="min-w-0">
                  <div className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">Role</div>
                  <div className="relative mt-1.5 flex items-center">
                    <select
                      aria-label="Role"
                      value={newEntryRole}
                      onChange={(e) =>
                        setNewEntryRole(e.target.value as PromptEntryRole)
                      }
                      className="w-full appearance-none bg-transparent pr-5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                    >
                      <option value="system">System</option>
                      <option value="user">User</option>
                      <option value="assistant">Assistant</option>
                    </select>
                    <ChevronsUpDown
                      className="pointer-events-none absolute right-0 h-[14px] w-[14px] text-[#1c1c1e]"
                      strokeWidth={2}
                    />
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">适用范围</div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="relative flex min-w-0 flex-1 items-center">
                      <select
                        aria-label="适用 App"
                        value={newEntryAppScope}
                        onChange={(e) =>
                          setNewEntryAppScope(e.target.value as PromptAppScope)
                        }
                        className="w-full appearance-none truncate bg-transparent pr-4 text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                      >
                        <option value="all">全部</option>
                        <option value="wechat">微信</option>
                        <option value="xiaohongshu">小红书</option>
                      </select>
                      <ChevronsUpDown
                        className="pointer-events-none absolute right-0 h-[13px] w-[13px] text-[#1c1c1e]"
                        strokeWidth={2}
                      />
                    </div>

                    <div className="relative flex min-w-0 flex-1 items-center">
                      <select
                        aria-label="适用场景"
                        value={newEntryModality}
                        onChange={(e) =>
                          setNewEntryModality(e.target.value as PromptModality)
                        }
                        className="w-full appearance-none truncate bg-transparent pr-4 text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                      >
                        <option value="all">全部</option>
                        <option value="online">线上</option>
                        <option value="offline">线下</option>
                        <option value="video">视频</option>
                        <option value="voice">语音</option>
                      </select>
                      <ChevronsUpDown
                        className="pointer-events-none absolute right-0 h-[13px] w-[13px] text-[#1c1c1e]"
                        strokeWidth={2}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Entry Type Toggle Row */}
              <div className="mt-3 flex items-center justify-between rounded-[16px] bg-[#f4f4f6] px-4 py-3">
                <span className="text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#55575d]">
                  条目类型
                </span>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      {id: 'chat', label: '聊天 · 文字'},
                      {id: 'marker', label: 'Marker'},
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewEntryCategory(opt.id)}
                      className={`rounded-full px-3 py-1 text-[calc(12px*var(--os-font-scale,1))] font-medium transition ${
                        newEntryCategory === opt.id
                          ? 'bg-[#1c1c1e] text-white'
                          : 'bg-white text-[#55575d]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Prompt Send Order Preview Modal */}
      {showOrderPreviewModal && (
        <div
          className="absolute inset-0 z-40 flex items-end bg-black/35"
          onClick={() => setShowOrderPreviewModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex max-h-[84%] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-black/[0.04] px-4 py-3.5">
              <button
                type="button"
                onClick={() => setShowOrderPreviewModal(false)}
                aria-label="关闭"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#8a8a8f] hover:bg-[#f4f4f6]"
              >
                <X className="h-[20px] w-[20px]" strokeWidth={1.8} />
              </button>
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                AI 注入顺序预览
              </h3>
              <div className="w-[34px]" aria-hidden="true" />
            </div>

            <div className="flex shrink-0 items-center gap-2 border-b border-black/[0.04] px-4 py-2.5">
              <select
                aria-label="预览 App"
                value={previewApp}
                onChange={(e) =>
                  setPreviewApp(e.target.value as 'wechat' | 'xiaohongshu')
                }
                className="h-[34px] flex-1 rounded-[10px] bg-[#f4f4f6] px-2.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
              >
                <option value="wechat">微信</option>
                <option value="xiaohongshu">小红书</option>
              </select>
              <select
                aria-label="预览场景"
                value={previewModality}
                onChange={(e) =>
                  setPreviewModality(
                    e.target.value as 'online' | 'offline' | 'video' | 'voice',
                  )
                }
                className="h-[34px] flex-1 rounded-[10px] bg-[#f4f4f6] px-2.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
              >
                <option value="online">线上</option>
                <option value="offline">线下</option>
                <option value="video">视频</option>
                <option value="voice">语音</option>
              </select>
            </div>

            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-3.5">
              <div className="flex flex-col gap-2.5">
                {previewMessages.map((msg, idx) => (
                  <div
                    key={`${msg.id}-${idx}`}
                    className="rounded-[16px] bg-[#f4f4f6] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] tabular-nums">
                        {idx + 1}. {msg.title}
                      </span>
                      <span className="text-[calc(11px*var(--os-font-scale,1))] font-medium text-[#6e6f75]">
                        {ROLE_LABELS[msg.role]} ·{' '}
                        {msg.source === 'fixed_depth'
                          ? `深度 ${msg.depth}`
                          : msg.source === 'history'
                            ? '聊天记录'
                            : '跟随排序'}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-3 text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#55575d]">
                      {msg.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Merge Preset Modal */}
      {showMergeModal && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-5 backdrop-blur-[2px]"
          onClick={() => setShowMergeModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[300px] rounded-[24px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                缝合预设
              </h3>
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                aria-label="关闭"
                className="text-[#8a8a8f] hover:text-[#1c1c1e]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#8a8a8f]">
              选择另一份预设，将其不重复的 Prompt 条目合并到当前预设中。
            </p>
            <div className="mt-3.5 flex max-h-[200px] flex-col gap-2 overflow-y-auto">
              {otherPresets.length === 0 ? (
                <div className="rounded-[14px] bg-[#f5f5f7] px-3 py-5 text-center text-[calc(13px*var(--os-font-scale,1))] text-[#8a8a8f]">
                  暂无其他预设可缝合，请先复制或新建预设
                </div>
              ) : (
                otherPresets.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleMergeFrom(item)}
                    className="flex items-center justify-between rounded-[14px] bg-[#f5f5f7] px-3.5 py-3 text-left transition hover:bg-[#ebebf0]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[calc(14px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                        {item.name}
                      </div>
                      <div className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                        {item.description}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#8a8a8f]" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset Modal */}
      {showResetModal && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-[2px]"
          onClick={() => setShowResetModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[280px] rounded-[22px] bg-white px-5 pb-4 pt-5 text-center shadow-2xl"
          >
            <h3 className="text-[calc(16.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
              重置默认
            </h3>
            <p className="mt-2 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#6b6d74]">
              确定要将当前预设恢复为默认名称、参数与标准条目吗？
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="flex-1 rounded-[12px] bg-[#f2f2f5] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetModal(false);
                  onResetDefault(preset.id);
                }}
                className="flex-1 rounded-[12px] bg-[#1c1c1e] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                确定重置
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
