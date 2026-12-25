import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  loadUserProfileAsync,
  loadUserProfileSync,
  loadWorldsAsync,
  loadWorldsSync,
} from '../../utils/archiveStorage';
import {
  createDefaultPromptEntries,
  createDefault2PromptEntries,
  createDefault2ExtraEntries,
  createMemorySummarizeEntries,
  PresetDetailData,
  PresetDetailPage,
} from './PresetDetailPage';

interface PresetAppProps {
  onClose: () => void;
}

type PresetItem = PresetDetailData;

interface PresetStore {
  activePresetId: string;
  presets: PresetItem[];
}

interface StoredArchiveRecord {
  id: string;
  kind: 'character' | 'npc' | 'user';
  name?: string;
  gender?: string;
  age?: string;
  occupation?: string;
  nickname?: string;
  wechatId?: string;
  wechatName?: string;
  phone?: string;
  signature?: string;
  bio?: string;
  customSettings?: string;
  avatar?: string;
  codeId?: string;
  updatedAt?: string;
  tags?: string[];
  timezone?: string;
  photoRatio?: string;
  cardSize?: string;
  personality?: string;
  briefPersona?: string;
}

interface StoredWorld {
  id: string;
  name: string;
  characters: StoredArchiveRecord[];
}

interface FieldMappingItem {
  label: string;
  key: string;
  placeholder: string;
  value?: string;
  isAvatar?: boolean;
}

const STORAGE_KEY = 'mini-phone-preset-v1';

const DEFAULT_PRESETS: PresetItem[] = [
  {
    id: 'preset-default',
    name: '默认预设',
    description: '内置聊天预设，包含线上聊天所需的标准功能条目。',
    temperature: 0.8,
    maxTokens: 1024,
    contextTurns: 16,
    prompt: '',
    entries: createDefaultPromptEntries(),
  },
  {
    id: 'preset-memory-summarize',
    name: '默认记忆总结',
    description: '内置记忆总结预设，用于将聊天记录总结为五层记忆系统的情节记忆。',
    temperature: 0.3,
    maxTokens: 1024,
    contextTurns: 0,
    prompt: '',
    entries: createMemorySummarizeEntries(),
  },
  {
    id: 'preset-default-v2',
    name: '默认2',
    description: '强化格式约束的聊天预设，在聊天历史后追加格式回顾提醒，减少AI丢格式。',
    temperature: 0.8,
    maxTokens: 1024,
    contextTurns: 16,
    prompt: '',
    entries: [...createDefault2PromptEntries(), ...createDefault2ExtraEntries()],
  },
];

const DEFAULT_STORE: PresetStore = {
  activePresetId: 'preset-default',
  presets: DEFAULT_PRESETS,
};

function loadPresetStore(): PresetStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PresetStore>;
      if (Array.isArray(parsed.presets) && parsed.presets.length > 0) {
        // 补齐/同步“默认预设”中缺失的新内置条目
        const defaultEntries = createDefaultPromptEntries();
        const updatedPresets = parsed.presets.map((p) => {
          if (p.id === 'preset-default') {
            const existingIds = new Set((p.entries || []).map((e) => e.id));
            const dismissed = new Set(p.dismissedEntryIds || []);
            const missingEntries = defaultEntries.filter((e) => !existingIds.has(e.id) && !dismissed.has(e.id));
            if (missingEntries.length > 0) {
              return {
                ...p,
                entries: [...(p.entries || []), ...missingEntries],
              };
            }
          }
          return p;
        });

        // 补齐/同步"默认2"预设中缺失的新内置条目
        const default2Entries = [...createDefault2PromptEntries(), ...createDefault2ExtraEntries()];
        const syncedPresets = updatedPresets.map((p) => {
          if (p.id === 'preset-default-v2') {
            const existingIds = new Set((p.entries || []).map((e) => e.id));
            const dismissed = new Set(p.dismissedEntryIds || []);
            const missingEntries = default2Entries.filter((e) => !existingIds.has(e.id) && !dismissed.has(e.id));
            if (missingEntries.length > 0) {
              return {
                ...p,
                entries: [...(p.entries || []), ...missingEntries],
              };
            }
          }
          return p;
        });

        // Inject built-in "默认记忆总结" preset if not present
        if (!syncedPresets.some((p) => p.id === 'preset-memory-summarize')) {
          syncedPresets.push({
            id: 'preset-memory-summarize',
            name: '默认记忆总结',
            description: '内置记忆总结预设，用于将聊天记录总结为五层记忆系统的情节记忆。',
            temperature: 0.3, maxTokens: 1024, contextTurns: 0, prompt: '',
            entries: createMemorySummarizeEntries(),
          });
        }

        // Inject built-in "默认2" preset if not present
        if (!syncedPresets.some((p) => p.id === 'preset-default-v2')) {
          syncedPresets.push({
            id: 'preset-default-v2',
            name: '默认2',
            description: '强化格式约束的聊天预设，在聊天历史后追加格式回顾提醒，减少AI丢格式。',
            temperature: 0.8, maxTokens: 1024, contextTurns: 16, prompt: '',
            entries: [...createDefault2PromptEntries(), ...createDefault2ExtraEntries()],
          });
        }

        return {
          activePresetId: parsed.activePresetId || parsed.presets[0].id,
          presets: syncedPresets,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_STORE;
}

function extractRecords(
  worlds: StoredWorld[] | null,
  fallbackUser: StoredArchiveRecord | null,
): {
  users: StoredArchiveRecord[];
  chars: StoredArchiveRecord[];
} {
  const users: StoredArchiveRecord[] = [];
  const chars: StoredArchiveRecord[] = [];

  if (Array.isArray(worlds)) {
    for (const w of worlds) {
      if (!Array.isArray(w.characters)) continue;
      for (const c of w.characters) {
        if (!c) continue;
        if (c.kind === 'user') users.push(c);
        else if (c.kind === 'character') chars.push(c);
      }
    }
  }

  if (users.length === 0 && fallbackUser && fallbackUser.name) {
    users.push(fallbackUser);
  }

  return {users, chars};
}

function loadArchiveRecords(): {
  users: StoredArchiveRecord[];
  chars: StoredArchiveRecord[];
} {
  return extractRecords(
    loadWorldsSync<StoredWorld>(),
    loadUserProfileSync<StoredArchiveRecord>(),
  );
}

async function loadArchiveRecordsAsync(): Promise<{
  users: StoredArchiveRecord[];
  chars: StoredArchiveRecord[];
}> {
  const [worlds, fallbackUser] = await Promise.all([
    loadWorldsAsync<StoredWorld>(),
    loadUserProfileAsync<StoredArchiveRecord>(),
  ]);
  return extractRecords(worlds, fallbackUser);
}

function buildUserMappings(
  record: StoredArchiveRecord | null,
): FieldMappingItem[] {
  return [
    {
      label: '名字',
      key: 'name',
      placeholder: '{{user.name}}',
      value: record?.name,
    },
    {
      label: '性别',
      key: 'gender',
      placeholder: '{{user.gender}}',
      value: record?.gender,
    },
    {
      label: '年龄',
      key: 'age',
      placeholder: '{{user.age}}',
      value: record?.age,
    },
    {
      label: '职业',
      key: 'occupation',
      placeholder: '{{user.occupation}}',
      value: record?.occupation,
    },
    {
      label: '微信昵称',
      key: 'nickname',
      placeholder: '{{user.nickname}}',
      value: record?.nickname,
    },
    {
      label: '微信号',
      key: 'wechatId',
      placeholder: '{{user.wechatId}}',
      value: record?.wechatId,
    },
    {
      label: '电话号码',
      key: 'phone',
      placeholder: '{{user.phone}}',
      value: record?.phone,
    },
    {
      label: '个性签名',
      key: 'signature',
      placeholder: '{{user.signature}}',
      value: record?.signature,
    },
    {
      label: '简介',
      key: 'bio',
      placeholder: '{{user.bio}}',
      value:
        record?.bio && record.bio !== '自定义用户身份'
          ? record.bio
          : undefined,
    },
    {
      label: '自定义设定',
      key: 'customSettings',
      placeholder: '{{user.customSettings}}',
      value: record?.customSettings,
    },
    {
      label: '头像',
      key: 'avatar',
      placeholder: '{{user.avatar}}',
      value: record?.avatar,
      isAvatar: true,
    },
  ];
}

function buildCharMappings(
  record: StoredArchiveRecord | null,
): FieldMappingItem[] {
  return [
    {
      label: '角色编号',
      key: 'codeId',
      placeholder: '{{char.codeId}}',
      value: record?.codeId,
    },
    {
      label: '角色姓名',
      key: 'name',
      placeholder: '{{char.name}}',
      value: record?.name,
    },
    {
      label: '微信名称',
      key: 'wechatName',
      placeholder: '{{char.wechatName}}',
      value: record?.wechatName,
    },
    {
      label: '微信号',
      key: 'wechatId',
      placeholder: '{{char.wechatId}}',
      value: record?.wechatId,
    },
    {
      label: '个性签名',
      key: 'signature',
      placeholder: '{{char.signature}}',
      value: record?.signature,
    },
    {
      label: '更新日期',
      key: 'updatedAt',
      placeholder: '{{char.updatedAt}}',
      value: record?.updatedAt,
    },
    {
      label: '标签',
      key: 'tags',
      placeholder: '{{char.tags}}',
      value:
        Array.isArray(record?.tags) && record.tags.length > 0
          ? record.tags.join('、')
          : undefined,
    },
    {
      label: '时区',
      key: 'timezone',
      placeholder: '{{char.timezone}}',
      value: record?.timezone,
    },
    {
      label: '照片墙比例',
      key: 'photoRatio',
      placeholder: '{{char.photoRatio}}',
      value: record?.photoRatio,
    },
    {
      label: '卡片尺寸',
      key: 'cardSize',
      placeholder: '{{char.cardSize}}',
      value: record?.cardSize,
    },
    {
      label: '人设 / 背景',
      key: 'bio',
      placeholder: '{{char.bio}}',
      value:
        record?.bio && record.bio !== '暂未填写人设简介'
          ? record.bio
          : undefined,
    },
    {
      label: '性格特征',
      key: 'personality',
      placeholder: '{{char.personality}}',
      value: record?.personality,
    },
    {
      label: '简量人设',
      key: 'briefPersona',
      placeholder: '{{char.briefPersona}}',
      value: record?.briefPersona,
    },
    {
      label: '头像',
      key: 'avatar',
      placeholder: '{{char.avatar}}',
      value: record?.avatar,
      isAvatar: true,
    },
  ];
}

/** Collapsed card emblem for 包裹: quotation bubble mark */
const QuoteWrapEmblem: React.FC = () => (
  <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px] border border-black/[0.04] bg-[#f2f3f6]">
    <span className="font-serif text-[calc(20px*var(--os-font-scale,1))] font-bold text-[#232326]">
      “ ”
    </span>
  </div>
);
const AssignmentEmblem: React.FC = () => (
  <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px] border border-black/[0.04] bg-[#f2f3f6]">
    <span className="font-mono text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-tight text-[#232326]">
      {'{ }'}
    </span>
  </div>
);

/** Collapsed card emblem for 预设管理: tactile stacked dossier cards */
const PresetManageEmblem: React.FC = () => (
  <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px] border border-black/[0.04] bg-[#f2f3f6]">
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className="h-[23px] w-[23px]"
      aria-hidden="true"
    >
      <rect x="5" y="4.5" width="18" height="5.5" rx="2.2" fill="#D2D4DA" />
      <rect x="4" y="9.5" width="20" height="6" rx="2.4" fill="#A9ACB4" />
      <rect x="3" y="15" width="22" height="8.5" rx="2.8" fill="#232326" />
      <rect x="7" y="18.2" width="9" height="2" rx="1" fill="#FFFFFF" />
    </svg>
  </div>
);

export const PresetApp: React.FC<PresetAppProps> = ({onClose}) => {
  const [store, setStore] = useState<PresetStore>(() => loadPresetStore());
  const [records, setRecords] = useState(() => loadArchiveRecords());

  // Collapsible cards default collapsed
  const [assignOpen, setAssignOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [quoteWrapOpen, setQuoteWrapOpen] = useState(false);
  const [quoteBubbleSubOpen, setQuoteBubbleSubOpen] = useState(false);
  const [quoteSystemSubOpen, setQuoteSystemSubOpen] = useState(false);
  const [quoteRedPacketSubOpen, setQuoteRedPacketSubOpen] = useState(false);
  const [quoteNarrationSubOpen, setQuoteNarrationSubOpen] = useState(false);

  // Opened preset detail view (matches IMG_6162)
  const [openedPresetId, setOpenedPresetId] = useState<string | null>(null);

  // Mapping inspection modal ('user' | 'char' | null)
  const [mappingModal, setMappingModal] = useState<'user' | 'char' | null>(
    null,
  );
  const [selectedUserIdx, setSelectedUserIdx] = useState(0);
  const [selectedCharIdx, setSelectedCharIdx] = useState(0);

  // Create / edit preset modal state
  const [showPresetModal, setShowPresetModal] = useState(false);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftTemp, setDraftTemp] = useState(0.8);
  const [draftTokens, setDraftTokens] = useState(1024);
  const [draftTurns, setDraftTurns] = useState(16);
  const [draftPrompt, setDraftPrompt] = useState('');

  // Confirm delete modal
  const [deleteTarget, setDeleteTarget] = useState<PresetItem | null>(null);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage errors
    }
  }, [store]);

  useEffect(() => {
    let cancelled = false;
    void loadArchiveRecordsAsync().then((loaded) => {
      if (!cancelled) setRecords(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (assignOpen || mappingModal) {
      setRecords(loadArchiveRecords());
      let cancelled = false;
      void loadArchiveRecordsAsync().then((loaded) => {
        if (!cancelled) setRecords(loaded);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [assignOpen, mappingModal]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2000);
  };

  const activePreset =
    store.presets.find((p) => p.id === store.activePresetId) ??
    store.presets[0];

  const activeUserRecord =
    records.users[Math.min(selectedUserIdx, Math.max(0, records.users.length - 1))] ??
    null;
  const activeCharRecord =
    records.chars[Math.min(selectedCharIdx, Math.max(0, records.chars.length - 1))] ??
    null;

  const currentMappings = useMemo(() => {
    if (mappingModal === 'user') return buildUserMappings(activeUserRecord);
    if (mappingModal === 'char') return buildCharMappings(activeCharRecord);
    return [];
  }, [mappingModal, activeUserRecord, activeCharRecord]);

  const handleCopyPlaceholder = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已复制 ${text}`);
    } catch {
      showToast(`变量名：${text}`);
    }
  };

  const handleApplyPreset = (preset: PresetItem) => {
    setStore((prev) => ({
      ...prev,
      activePresetId: preset.id,
    }));
    showToast(`已切换：${preset.name}`);
  };

  const handleOpenCreateModal = () => {
    setEditingPresetId(null);
    setDraftName('');
    setDraftDesc('');
    setDraftTemp(activePreset?.temperature ?? 0.8);
    setDraftTokens(activePreset?.maxTokens ?? 1024);
    setDraftTurns(activePreset?.contextTurns ?? 16);
    setDraftPrompt(activePreset?.prompt ?? '');
    setShowPresetModal(true);
  };

  const handleOpenEditModal = (preset: PresetItem) => {
    setEditingPresetId(preset.id);
    setDraftName(preset.name);
    setDraftDesc(preset.description);
    setDraftTemp(preset.temperature);
    setDraftTokens(preset.maxTokens);
    setDraftTurns(preset.contextTurns);
    setDraftPrompt(preset.prompt);
    setShowPresetModal(true);
  };

  const handleImportPreset = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
        
        const nextId = `preset-${Date.now()}`;
        let entries: any[] = [];

        // Helper: flatten a nuojiji-style block (with children/group/groupEnd) into a flat list
        const flattenBlock = (b: any): any[] => {
          const out: any[] = [];
          const bt = b.type || 'custom';
          if (bt === 'group') {
            out.push({ id: b.id || `g-${Date.now()}-${Math.random().toString(36).slice(2,6)}`, title: b.name || '分组', category: 'chat', categoryLabel: '聊天 · 文字', role: b.role || 'system', injectMode: 'follow_order', appScope: 'all', modality: 'all', depth: 0, isMarker: false, enabled: b.enabled !== false, content: b.content || '', entryType: 'group', note: b.note || '' });
            if (Array.isArray(b.children)) for (const c of b.children) out.push(...flattenBlock(c));
            const hasEnd = Array.isArray(b.children) && b.children.some((c: any) => c.type === 'groupEnd');
            if (!hasEnd) out.push({ id: `${b.id || 'g'}-end`, title: '', category: 'chat', categoryLabel: '', role: '', injectMode: 'follow_order', appScope: 'all', modality: 'all', depth: 0, isMarker: false, enabled: b.enabled !== false, content: '', entryType: 'groupEnd' });
            return out;
          }
          if (bt === 'groupEnd') {
            out.push({ id: b.id || `ge-${Date.now()}`, title: b.name || '', category: 'chat', categoryLabel: '', role: '', injectMode: 'follow_order', appScope: 'all', modality: 'all', depth: 0, isMarker: false, enabled: b.enabled !== false, content: '', entryType: 'groupEnd' });
            return out;
          }
          const isMk = bt === 'marker';
          out.push({ id: b.id || `e-${Date.now()}-${Math.random().toString(36).slice(2,6)}`, title: b.name || '导入的条目', category: isMk ? 'marker' : 'chat', categoryLabel: isMk ? 'Marker' : '聊天 · 文字', role: b.role || 'system', injectMode: 'follow_order', appScope: 'all', modality: 'all', depth: b.injection?.depth ?? 0, isMarker: isMk, enabled: b.enabled !== false, content: b.content || '', entryType: 'custom', note: b.note || '' });
          return out;
        };

        if (Array.isArray(parsed.entries) && parsed.entries.length > 0) {
          entries = parsed.entries;
        } else if (parsed._raw?.__nuojijiChatPreset && Array.isArray(parsed._raw?.blocks)) {
          for (const block of parsed._raw.blocks) entries.push(...flattenBlock(block));
        } else if (Array.isArray(parsed.blocks)) {
          for (const block of parsed.blocks) entries.push(...flattenBlock(block));
        } else if (Array.isArray(parsed.prompts)) {
          // Compatibility with the provided JSON format
          entries = parsed.prompts.map((p: any) => ({
            id: p.identifier || `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: p.name || '导入的条目',
            category: p.marker || p.name?.includes('Marker') || p.name?.includes('◇') ? 'marker' : 'chat',
            categoryLabel: p.marker || p.name?.includes('Marker') || p.name?.includes('◇') ? 'Marker' : '聊天 · 文字',
            role: p.role || 'system',
            injectMode: 'follow_order',
            appScope: 'all',
            modality: 'all',
            depth: p.injection_depth ?? 0,
            isMarker: !!p.marker || !!p.name?.includes('Marker') || !!p.name?.includes('◇'),
            enabled: !!p.enabled,
            content: p.content || '',
          }));
        }

        // Extract name from various formats
        let presetName = '导入的预设';
        if (typeof parsed.name === 'string' && parsed.name.trim()) presetName = parsed.name.trim();
        else if (parsed._raw && typeof parsed._raw.name === 'string' && parsed._raw.name.trim()) presetName = parsed._raw.name.trim();

        const newPreset: PresetItem = {
          id: nextId,
          name: presetName,
          description: typeof parsed.description === 'string' ? parsed.description : '',
          temperature: typeof parsed.temperature === 'number' ? parsed.temperature : 0.85,
          maxTokens: typeof parsed.openai_max_tokens === 'number' ? parsed.openai_max_tokens : 1500,
          contextTurns: 8,
          prompt: '',
          entries,
        };

        setStore((prev) => ({
          ...prev,
          presets: [newPreset, ...prev.presets],
        }));
        showToast('已成功导入预设');
      } catch (err) {
        showToast('导入失败：不是有效的预设文件');
      }
    };
    reader.readAsText(file);
  };

  const handleSubmitPresetModal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = draftName.trim();
    if (!trimmedName) return;

    if (editingPresetId) {
      setStore((prev) => ({
        ...prev,
        presets: prev.presets.map((p) =>
          p.id === editingPresetId
            ? {
                ...p,
                name: trimmedName,
                description: draftDesc.trim() || '自定义参数预设',
                temperature: draftTemp,
                maxTokens: draftTokens,
                contextTurns: draftTurns,
                prompt: draftPrompt.trim(),
              }
            : p,
        ),
      }));
      showToast('已更新预设');
    } else {
      const next: PresetItem = {
        id: `preset-${Date.now()}`,
        name: trimmedName,
        description: draftDesc.trim() || '自定义参数预设',
        temperature: draftTemp,
        maxTokens: draftTokens,
        contextTurns: draftTurns,
        prompt: draftPrompt.trim(),
      };
      setStore((prev) => ({
        ...prev,
        presets: [next, ...prev.presets],
      }));
      showToast('已新增预设');
    }
    setShowPresetModal(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (store.presets.length <= 1) {
      setDeleteTarget(null);
      showToast('至少保留一个预设');
      return;
    }

    setStore((prev) => {
      const remaining = prev.presets.filter((p) => p.id !== deleteTarget.id);
      const nextActive =
        prev.activePresetId === deleteTarget.id
          ? remaining[0].id
          : prev.activePresetId;
      return {
        ...prev,
        presets: remaining,
        activePresetId: nextActive,
      };
    });
    setDeleteTarget(null);
    showToast('删除成功');
  };

  const handleUpdatePresetDetail = (nextPreset: PresetDetailData) => {
    setStore((prev) => ({
      ...prev,
      presets: prev.presets.map((p) =>
        p.id === nextPreset.id ? nextPreset : p,
      ),
    }));
  };

  const handleDuplicatePreset = (source: PresetDetailData) => {
    const copy: PresetItem = {
      ...source,
      id: `preset-${Date.now()}`,
      name: `${source.name} 副本`,
      entries: (source.entries ?? createDefaultPromptEntries()).map((e) => ({
        ...e,
      })),
    };
    setStore((prev) => ({
      ...prev,
      presets: [copy, ...prev.presets],
    }));
    setOpenedPresetId(copy.id);
    showToast('已复制预设');
  };

  const handleResetPresetDefault = (id: string) => {
    setStore((prev) => ({
      ...prev,
      presets: prev.presets.map((p) =>
        p.id === id
          ? {
              ...p,
              name: id === 'preset-default' ? '默认预设' : p.name,
              description: '内置聊天预设，包含线上聊天所需的标准功能条目。',
              temperature: 0.8,
              maxTokens: 1024,
              contextTurns: 16,
              prompt: '',
              entries: createDefaultPromptEntries(),
              dismissedEntryIds: [],
            }
          : p,
      ),
    }));
    showToast('已重置为默认');
  };

  const openedPreset = openedPresetId
    ? store.presets.find((p) => p.id === openedPresetId) ?? null
    : null;

  if (openedPreset) {
    return (
      <div className="relative h-full w-full overflow-hidden">
        <PresetDetailPage
          preset={openedPreset}
          allPresets={store.presets}
          onBack={() => setOpenedPresetId(null)}
          onUpdate={handleUpdatePresetDetail}
          onDuplicate={handleDuplicatePreset}
          onResetDefault={handleResetPresetDefault}
          onShowToast={showToast}
        />
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="animate-os-fade-in pointer-events-none absolute left-1/2 top-[72px] z-50 -translate-x-1/2"
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1f2024]/90 px-4 py-2 text-[calc(13px*var(--os-font-scale,1))] font-medium text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] backdrop-blur-md">
              <Check
                className="h-[14px] w-[14px] text-[#4ade80]"
                strokeWidth={2.5}
              />
              <span>{toastMsg}</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  const userCount = records.users.length;
  const charCount = records.chars.length;

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f5f5f7] text-[#1d1d1f]">
      {/* Sticky Frosted Header */}
      <header className="flex h-[56px] shrink-0 items-center justify-between border-b border-black/[0.04] bg-white/88 px-3 pt-1 backdrop-blur-md">
        <button
          type="button"
          onClick={onClose}
          aria-label="返回主屏幕"
          className="flex h-[40px] w-[40px] items-center justify-center rounded-full text-[#3a3a3c] transition hover:bg-black/[0.04] active:scale-95"
        >
          <ChevronLeft className="h-[22px] w-[22px]" strokeWidth={2.2} />
        </button>
        <h1 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold tracking-tight text-[#1d1d1f]">
          预设
        </h1>
        <div className="w-[40px]" aria-hidden="true" />
      </header>

      {/* Scrollable Body */}
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-4 pb-10 pt-4">
        {/* Card 1: 赋值 (user档案 & char档案变量映射) */}
        <section className="shrink-0 overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.025)]">
          <button
            type="button"
            aria-expanded={assignOpen}
            onClick={() => setAssignOpen((v) => !v)}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f4f4f6]"
          >
            <AssignmentEmblem />
            <div className="min-w-0 flex-1">
              <div className="text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-tight text-[#1d1d1f]">
                赋值
              </div>
              <p className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                user档案（{userCount}）· char档案（{charCount}）
              </p>
            </div>
            <ChevronDown
              className={`h-[19px] w-[19px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                assignOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>

          {assignOpen && (
            <div className="flex flex-col gap-2.5 border-t border-black/[0.04] px-3.5 pb-4 pt-3.5">
              {/* user档案 Entry */}
              <button
                type="button"
                onClick={() => {
                  setRecords(loadArchiveRecords());
                  setSelectedUserIdx(0);
                  setMappingModal('user');
                }}
                className="flex w-full items-center justify-between gap-3 rounded-[16px] border border-[#f5cbd9]/80 bg-[#fdf3f6] px-4 py-3.5 text-left transition hover:bg-[#fbe9ef] active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-[4px] bg-[#d47492] px-1.5 py-[2px] font-mono text-[calc(10px*var(--os-font-scale,1))] font-bold tracking-[0.04em] text-white">
                      USER
                    </span>
                    <span className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#3f2530]">
                      user档案
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a6070]">
                    {userCount > 0
                      ? `已绑定 ${records.users[0]?.name || '用户'} · 11 项对应字段`
                      : '查看用户信息全部 11 项变量字段'}
                  </p>
                </div>
                <ChevronRight
                  className="h-[18px] w-[18px] shrink-0 text-[#b47a8e]"
                  strokeWidth={2.2}
                />
              </button>

              {/* char档案 Entry */}
              <button
                type="button"
                onClick={() => {
                  setRecords(loadArchiveRecords());
                  setSelectedCharIdx(0);
                  setMappingModal('char');
                }}
                className="flex w-full items-center justify-between gap-3 rounded-[16px] border border-black/[0.06] bg-[#fafafa] px-4 py-3.5 text-left transition hover:bg-[#f2f3f6] active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-[4px] bg-[#242934] px-1.5 py-[2px] font-mono text-[calc(10px*var(--os-font-scale,1))] font-bold tracking-[0.04em] text-white">
                      CHAR
                    </span>
                    <span className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                      char档案
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    {charCount > 0
                      ? `已读取 ${records.chars[0]?.name || '角色'} 等 ${charCount} 份 · 13 项对应字段`
                      : '查看角色档案全部 13 项变量字段'}
                  </p>
                </div>
                <ChevronRight
                  className="h-[18px] w-[18px] shrink-0 text-[#9a9aa0]"
                  strokeWidth={2.2}
                />
              </button>

              {/* settings 赋值 Entry */}
              <div className="rounded-[16px] border border-black/[0.06] bg-[#f5f7fa] px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-[4px] bg-[#6e6e73] px-1.5 py-[2px] font-mono text-[calc(10px*var(--os-font-scale,1))] font-bold tracking-[0.04em] text-white">
                    SET
                  </span>
                  <span className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    settings 赋值
                  </span>
                </div>
                <p className="mt-1 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                  来自聊天设置侧边栏 · 4 项线下变量
                </p>
                <div className="mt-3 flex flex-col gap-1.5">
                  {([
                    {placeholder: '{{settings.offlineWriteMode}}', desc: '续写模式（仅写 Char / 双方续写）'},
                    {placeholder: '{{settings.charPov}}', desc: '叙述中 Char 人称（第一/二/三人称）'},
                    {placeholder: '{{settings.userPov}}', desc: '叙述中 User 人称（第一/二/三人称）'},
                    {placeholder: '{{settings.minWordCount}}', desc: '最低字数（留空 = 自由发挥）'},
                  ] as const).map((item) => (
                    <div key={item.placeholder} className="flex items-center gap-2 rounded-[10px] bg-white px-3 py-2">
                      <code className="shrink-0 rounded-[4px] bg-[#f2f3f6] px-1.5 py-0.5 font-mono text-[calc(10.5px*var(--os-font-scale,1))] text-[#525256]">
                        {item.placeholder}
                      </code>
                      <span className="min-w-0 truncate text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                        {item.desc}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Card 2: 预设管理 (Default Collapsed) */}
        <section className="shrink-0 overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.025)]">
          <button
            type="button"
            aria-expanded={manageOpen}
            onClick={() => setManageOpen((v) => !v)}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f4f4f6]"
          >
            <PresetManageEmblem />
            <div className="min-w-0 flex-1">
              <div className="text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-tight text-[#1d1d1f]">
                预设管理
              </div>
              <p className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                {store.presets.length} 个预设 · 当前：
                {activePreset?.name ?? '默认预设'}
              </p>
            </div>
            <ChevronDown
              className={`h-[19px] w-[19px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                manageOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>

          {manageOpen && (
            <div className="flex flex-col gap-3 border-t border-black/[0.04] px-3.5 pb-4 pt-3.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                  预设列表（{store.presets.length}）
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="file"
                    accept=".json"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleImportPreset}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-[28px] w-[28px] items-center justify-center rounded-full bg-[#f4f4f5] text-[#1d1d1f] transition hover:bg-[#e4e4e7] active:scale-95"
                    aria-label="导入预设"
                    title="导入预设"
                  >
                    <Upload className="h-[14px] w-[14px]" strokeWidth={2.4} />
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="flex items-center gap-1 rounded-full bg-[#1d1d1f] px-3.5 py-1.5 text-[calc(12px*var(--os-font-scale,1))] font-semibold text-white transition hover:bg-[#2c2c2f] active:scale-95"
                  >
                    <Plus className="h-[13px] w-[13px]" strokeWidth={2.4} />
                    <span>新建预设</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {store.presets.map((preset) => {
                  const isActive = preset.id === store.activePresetId;
                  return (
                    <div
                      key={preset.id}
                      className={`rounded-[16px] border px-3.5 py-3 transition ${
                        isActive
                          ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                          : 'border-black/[0.06] bg-[#fafafa] text-[#1d1d1f]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isActive) {
                              handleApplyPreset(preset);
                            }
                            setOpenedPresetId(preset.id);
                          }}
                          className="min-w-0 flex-1 text-left focus-visible:outline-none"
                        >
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[calc(14.5px*var(--os-font-scale,1))] font-semibold">
                              {preset.name}
                            </span>
                            {isActive && (
                              <span className="shrink-0 rounded-full bg-white/18 px-2 py-[2px] text-[calc(10.5px*var(--os-font-scale,1))] font-medium text-white">
                                使用中
                              </span>
                            )}
                          </div>
                          <p
                            className={`mt-1 truncate text-[calc(12px*var(--os-font-scale,1))] ${
                              isActive ? 'text-white/75' : 'text-[#8a8a8f]'
                            }`}
                          >
                            {preset.description}
                          </p>
                          <div
                            className={`mt-1.5 text-[calc(11px*var(--os-font-scale,1))] tabular-nums ${
                              isActive ? 'text-white/65' : 'text-[#9a9aa0]'
                            }`}
                          >
                            温度 {preset.temperature.toFixed(1)} · 长度{' '}
                            {preset.maxTokens} · {preset.contextTurns} 轮
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(preset)}
                            aria-label={`编辑预设 ${preset.name}`}
                            className={`flex h-[30px] w-[30px] items-center justify-center rounded-full transition ${
                              isActive
                                ? 'bg-white/12 text-white hover:bg-white/22'
                                : 'bg-white text-[#55575d] hover:bg-[#ececef]'
                            }`}
                          >
                            <Pencil className="h-[13px] w-[13px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(preset)}
                            aria-label={`删除预设 ${preset.name}`}
                            className={`flex h-[30px] w-[30px] items-center justify-center rounded-full transition ${
                              isActive
                                ? 'bg-white/12 text-white/85 hover:bg-[#e04f44] hover:text-white'
                                : 'bg-white text-[#8a8a8f] hover:bg-[#fee2e2] hover:text-[#dc2626]'
                            }`}
                          >
                            <Trash2 className="h-[13px] w-[13px]" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
        {/* Card 3: 包裹 (独占气泡渲染规则与规则展示) */}
        <section className="shrink-0 overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.025)]">
          <button
            type="button"
            aria-expanded={quoteWrapOpen}
            onClick={() => setQuoteWrapOpen((v) => !v)}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f4f4f6]"
          >
            <QuoteWrapEmblem />
            <div className="min-w-0 flex-1">
              <div className="text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-tight text-[#1d1d1f]">
                包裹
              </div>
              <p className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                独占气泡渲染 — “...” 「...」 包裹赋值规则
              </p>
            </div>
            <ChevronDown
              className={`h-[19px] w-[19px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                quoteWrapOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>

          {quoteWrapOpen && (
            <div className="flex flex-col gap-2.5 border-t border-black/[0.04] px-3.5 pb-4 pt-3.5">
              {/* Sub-item 1: 气泡 —— “” (默认折叠) */}
              <div className="overflow-hidden rounded-[16px] border border-black/[0.05] bg-[#fafafa]">
                <button
                  type="button"
                  aria-expanded={quoteBubbleSubOpen}
                  onClick={() => setQuoteBubbleSubOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#f2f3f6]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-[6px] bg-[#1d1d1f] px-2 py-0.5 font-mono text-[calc(11px*var(--os-font-scale,1))] font-bold text-white">
                      “ ”
                    </span>
                    <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                      气泡 —— “”
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-[17px] w-[17px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                      quoteBubbleSubOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={2}
                  />
                </button>

                {quoteBubbleSubOpen && (
                  <div className="flex flex-col gap-3 border-t border-black/[0.04] bg-white px-3.5 pb-3.5 pt-3 text-[calc(13px*var(--os-font-scale,1))] text-[#3a3a3c]">
                    <div className="rounded-[14px] bg-[#f7f7f9] p-3 border border-black/[0.04]">
                      <div className="font-semibold text-[#1d1d1f] mb-1">
                        渲染原理说明
                      </div>
                      <p className="text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#6e6e73]">
                        文本中被双引号（中文“...” 或 英文 "..."）包裹的内容，会被前端解析引擎自动抽离并独立渲染为消息气泡。无引号或括号内文本则显示为心理动作或叙述。
                      </p>
                    </div>

                    <div className="rounded-[14px] bg-[#f4f5f8] p-3 border border-black/[0.05]">
                      <div className="text-[calc(12px*var(--os-font-scale,1))] font-bold text-[#8a8a8f] mb-2">
                        效果实时展示示例
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="text-[calc(11.5px*var(--os-font-scale,1))] font-mono text-[#8a8a8f] bg-white/80 p-2 rounded-[10px]">
                          输入：(揉了揉眼睛) “睡了嘛” “在干嘛”
                        </div>
                        <div className="flex flex-col gap-1.5 pt-1">
                          <span className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                            (揉了揉眼睛)
                          </span>
                          <div className="self-end rounded-[14px] bg-[#ececef] px-3.5 py-2 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e]">
                            睡了嘛
                          </div>
                          <div className="self-end rounded-[14px] bg-[#ececef] px-3.5 py-2 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e]">
                            在干嘛
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Sub-item 2: 系统提示 —— ** (默认折叠) */}
              <div className="overflow-hidden rounded-[16px] border border-black/[0.05] bg-[#fafafa]">
                <button
                  type="button"
                  aria-expanded={quoteSystemSubOpen}
                  onClick={() => setQuoteSystemSubOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#f2f3f6]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-[6px] bg-[#6e6e73] px-2 py-0.5 font-mono text-[calc(11px*var(--os-font-scale,1))] font-bold text-white">
                      * *
                    </span>
                    <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                      系统提示 —— **
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-[17px] w-[17px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                      quoteSystemSubOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={2}
                  />
                </button>

                {quoteSystemSubOpen && (
                  <div className="flex flex-col gap-3 border-t border-black/[0.04] bg-white px-3.5 pb-3.5 pt-3 text-[calc(13px*var(--os-font-scale,1))] text-[#3a3a3c]">
                    <div className="rounded-[14px] bg-[#f7f7f9] p-3 border border-black/[0.04]">
                      <div className="font-semibold text-[#1d1d1f] mb-1">
                        渲染原理说明
                      </div>
                      <p className="text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#6e6e73]">
                        被星号 *...* 包裹的内容是系统状态提示（非时间戳）。触发线下模式时会自动出现 *见面中*，退出线下模式时出现 *结束见面*。该提示居中显示，同样支持长按删除。
                      </p>
                    </div>

                    <div className="rounded-[14px] bg-[#f4f5f8] p-3 border border-black/[0.05]">
                      <div className="text-[calc(12px*var(--os-font-scale,1))] font-bold text-[#8a8a8f] mb-2">
                        效果实时展示示例
                      </div>
                      <div className="flex flex-col items-center gap-2 py-1">
                        <span className="rounded-full bg-black/[0.05] px-3 py-1 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                          *见面中*
                        </span>
                        <span className="rounded-full bg-black/[0.05] px-3 py-1 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                          *结束见面*
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              {/* Sub-item 3: 红包 —— [红包:金额:留言] (默认折叠) */}
              <div className="overflow-hidden rounded-[16px] border border-black/[0.05] bg-[#fafafa]">
                <button
                  type="button"
                  aria-expanded={quoteRedPacketSubOpen}
                  onClick={() => setQuoteRedPacketSubOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#f2f3f6]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-[6px] bg-[#eb7728] px-2 py-0.5 font-mono text-[calc(11px*var(--os-font-scale,1))] font-bold text-white">
                      红包
                    </span>
                    <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                      红包 —— [红包:金额:留言]
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-[17px] w-[17px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                      quoteRedPacketSubOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={2}
                  />
                </button>

                {quoteRedPacketSubOpen && (
                  <div className="flex flex-col gap-3 border-t border-black/[0.04] bg-white px-3.5 pb-3.5 pt-3 text-[calc(13px*var(--os-font-scale,1))] text-[#3a3a3c]">
                    <div className="rounded-[14px] bg-[#f7f7f9] p-3 border border-black/[0.04]">
                      <div className="font-semibold text-[#1d1d1f] mb-1">
                        渲染原理说明
                      </div>
                      <p className="text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#6e6e73]">
                        文本被 [红包:金额:留言] 或 [红包:金额:留言:已被接受] 格式包裹时，解析引擎会将其自动渲染为微信红包样式卡片。未领取时显示为鲜艳橙红色并带有大「接受」按钮；被接受后气泡变浅并出现「已被接受」说明。
                      </p>
                    </div>

                    <div className="rounded-[14px] bg-[#f4f5f8] p-3 border border-black/[0.05]">
                      <div className="text-[calc(12px*var(--os-font-scale,1))] font-bold text-[#8a8a8f] mb-2">
                        效果实时展示示例
                      </div>
                      <div className="flex justify-center py-1">
                        <div className="w-[210px] overflow-hidden rounded-[14px] shadow-[0_2px_8px_rgba(230,115,40,0.16)] select-none">
                          <div className="flex items-center gap-3 bg-gradient-to-br from-[#f29538] to-[#eb7728] px-3 py-3 text-white">
                            <div className="flex h-[34px] w-[26px] shrink-0 items-center justify-center rounded-[5px] bg-[#d92b28] shadow-xs relative overflow-hidden">
                              <div className="absolute top-0 inset-x-0 h-[10px] rounded-b-full bg-[#e63e3b]/80" />
                              <span className="relative z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#f5cc69] text-[9px] font-bold text-[#c42420]">
                                福
                              </span>
                            </div>
                            <span className="truncate text-[calc(14px*var(--os-font-scale,1))] font-medium">
                              嘿嘿
                            </span>
                          </div>
                          <div className="bg-[#fdf6ea] px-3 py-1.5 text-[calc(11px*var(--os-font-scale,1))] text-[#a67638]">
                            微信红包
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              {/* Sub-item 4: 旁白 —— 「」 (线下模式, 默认折叠) */}
              <div className="overflow-hidden rounded-[16px] border border-black/[0.05] bg-[#fafafa]">
                <button
                  type="button"
                  aria-expanded={quoteNarrationSubOpen}
                  onClick={() => setQuoteNarrationSubOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#f2f3f6]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-[6px] bg-[#8a8a8f] px-2 py-0.5 font-mono text-[calc(11px*var(--os-font-scale,1))] font-bold text-white">
                      「 」
                    </span>
                    <span className="text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                      旁白 —— 「」
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-[17px] w-[17px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                      quoteNarrationSubOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={2}
                  />
                </button>

                {quoteNarrationSubOpen && (
                  <div className="flex flex-col gap-3 border-t border-black/[0.04] bg-white px-3.5 pb-3.5 pt-3 text-[calc(13px*var(--os-font-scale,1))] text-[#3a3a3c]">
                    <div className="rounded-[14px] bg-[#f7f7f9] p-3 border border-black/[0.04]">
                      <div className="font-semibold text-[#1d1d1f] mb-1">渲染原理说明</div>
                      <p className="text-[calc(12.5px*var(--os-font-scale,1))] leading-relaxed text-[#6e6e73]">
                        线下模式中，被「...」包裹的内容会被解析为旁白叙述，居中显示为斜体灰字，用于环境描写、动作描写、心理活动等。与 "..." 对话气泡搭配使用，营造小说阅读的沉浸感。
                      </p>
                    </div>
                    <div className="rounded-[14px] bg-[#f4f5f8] p-3 border border-black/[0.05]">
                      <div className="text-[calc(12px*var(--os-font-scale,1))] font-bold text-[#8a8a8f] mb-2">效果实时展示示例</div>
                      <div className="flex flex-col gap-2">
                        <div className="text-[calc(11.5px*var(--os-font-scale,1))] font-mono text-[#8a8a8f] bg-white/80 p-2 rounded-[10px]">
                          输入：\u201c你趴这儿倒是挺沉。\u201d 「嘴角却带了弧度。」
                        </div>
                        <div className="flex flex-col gap-2 pt-1">
                          <div className="self-start rounded-[14px] bg-white px-3.5 py-2 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                            你趴这儿倒是挺沉。
                          </div>
                          <p className="text-center text-[calc(12.5px*var(--os-font-scale,1))] italic leading-relaxed text-[#8a8a8f] px-3">
                            嘴角却带了弧度。
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Variable Mapping Modal for user档案 / char档案 */}
      {mappingModal && (
        <div
          className="absolute inset-0 z-40 flex items-end bg-black/38"
          onClick={() => setMappingModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex max-h-[85%] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-black/[0.05] px-4 py-3.5">
              <button
                type="button"
                onClick={() => setMappingModal(null)}
                aria-label="关闭"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#8a8a8f] transition hover:bg-[#f4f4f6] hover:text-[#1d1d1f]"
              >
                <X className="h-[20px] w-[20px]" strokeWidth={1.8} />
              </button>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-[4px] px-1.5 py-[2px] font-mono text-[calc(10px*var(--os-font-scale,1))] font-bold tracking-[0.04em] text-white ${
                    mappingModal === 'user' ? 'bg-[#d47492]' : 'bg-[#242934]'
                  }`}
                >
                  {mappingModal === 'user' ? 'USER' : 'CHAR'}
                </span>
                <h3 className="text-[calc(16.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                  {mappingModal === 'user' ? 'user档案变量赋值' : 'char档案变量赋值'}
                </h3>
              </div>
              <div className="w-[34px]" aria-hidden="true" />
            </div>

            {/* Record Switcher if multiple archives exist */}
            {mappingModal === 'user' && records.users.length > 1 && (
              <div className="no-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto border-b border-black/[0.04] px-4 py-2.5">
                {records.users.map((u, idx) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedUserIdx(idx)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[calc(12px*var(--os-font-scale,1))] font-medium transition ${
                      selectedUserIdx === idx
                        ? 'bg-[#d47492] text-white'
                        : 'bg-[#f4f4f6] text-[#55575d]'
                    }`}
                  >
                    {u.name || `用户 ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}

            {mappingModal === 'char' && records.chars.length > 1 && (
              <div className="no-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto border-b border-black/[0.04] px-4 py-2.5">
                {records.chars.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCharIdx(idx)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[calc(12px*var(--os-font-scale,1))] font-medium transition ${
                      selectedCharIdx === idx
                        ? 'bg-[#242934] text-white'
                        : 'bg-[#f4f4f6] text-[#55575d]'
                    }`}
                  >
                    {c.name || `角色 ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}

            {/* One-to-One Field Mapping Rows */}
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-3.5">
              <p className="mb-3 px-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                点击右侧变量名即可复制占位符，输入的内容会自动填入对应字段中供调用。
              </p>

              <div className="flex flex-col gap-2.5">
                {currentMappings.map((field) => {
                  const hasValue =
                    typeof field.value === 'string' &&
                    field.value.trim().length > 0;
                  const isDataImage =
                    field.isAvatar &&
                    hasValue &&
                    field.value!.startsWith('data:image');

                  return (
                    <div
                      key={field.key}
                      className="rounded-[16px] border border-black/[0.06] bg-[#fafafa] px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                            {field.label}
                          </span>
                          <span className="truncate font-mono text-[calc(11.5px*var(--os-font-scale,1))] text-[#7c7f87]">
                            {field.key}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopyPlaceholder(field.placeholder)
                          }
                          className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 font-mono text-[calc(11px*var(--os-font-scale,1))] font-medium text-[#3a3a3c] shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition hover:bg-[#ededf0] active:scale-95"
                        >
                          <span>{field.placeholder}</span>
                          <Copy className="h-[10.5px] w-[10.5px] text-[#8a8a8f]" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center gap-2.5 border-t border-black/[0.04] pt-2">
                        {field.isAvatar && hasValue ? (
                          <>
                            <img
                              src={field.value}
                              alt={field.label}
                              referrerPolicy="no-referrer"
                              className="h-[34px] w-[34px] shrink-0 rounded-full object-cover"
                            />
                            <span className="min-w-0 truncate text-[calc(12.5px*var(--os-font-scale,1))] text-[#55575d]">
                              {isDataImage ? '已绑定本地上传头像' : field.value}
                            </span>
                          </>
                        ) : (
                          <span
                            className={`text-[calc(13px*var(--os-font-scale,1))] leading-relaxed ${
                              hasValue
                                ? 'break-all text-[#2d2f34]'
                                : 'text-[#a1a1a6]'
                            }`}
                          >
                            {hasValue ? field.value : '暂未填写'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Preset Modal */}
      {showPresetModal && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-5 backdrop-blur-[2px]"
          onClick={() => setShowPresetModal(false)}
        >
          <form
            onSubmit={handleSubmitPresetModal}
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex max-h-[82%] w-full max-w-[310px] flex-col overflow-hidden rounded-[24px] bg-white p-5 shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                {editingPresetId ? '编辑预设' : '新建预设'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPresetModal(false)}
                aria-label="关闭"
                className="text-[#8a8a8f] hover:text-[#1d1d1f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="no-scrollbar mt-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain">
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="预设名称"
                className="h-[42px] w-full shrink-0 rounded-[14px] bg-[#f4f4f6] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
              />
              <input
                type="text"
                value={draftDesc}
                onChange={(e) => setDraftDesc(e.target.value)}
                placeholder="简短备注（可选）"
                className="h-[42px] w-full shrink-0 rounded-[14px] bg-[#f4f4f6] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
              />

              <div className="grid shrink-0 grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    温度
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="2"
                    value={draftTemp}
                    onChange={(e) => setDraftTemp(Number(e.target.value))}
                    className="h-[38px] w-full rounded-[12px] bg-[#f4f4f6] px-2.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1d1d1f] tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    长度
                  </label>
                  <input
                    type="number"
                    step="128"
                    min="256"
                    max="4096"
                    value={draftTokens}
                    onChange={(e) => setDraftTokens(Number(e.target.value))}
                    className="h-[38px] w-full rounded-[12px] bg-[#f4f4f6] px-2.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1d1d1f] tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[calc(11px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    轮数
                  </label>
                  <input
                    type="number"
                    step="2"
                    min="4"
                    max="40"
                    value={draftTurns}
                    onChange={(e) => setDraftTurns(Number(e.target.value))}
                    className="h-[38px] w-full rounded-[12px] bg-[#f4f4f6] px-2.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1d1d1f] tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <textarea
                rows={3}
                value={draftPrompt}
                onChange={(e) => setDraftPrompt(e.target.value)}
                placeholder="附加提示词（可选）"
                className="w-full shrink-0 resize-none rounded-[14px] bg-[#f4f4f6] px-3.5 py-2.5 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
              />
            </div>

            <div className="mt-4 flex shrink-0 gap-2.5">
              <button
                type="button"
                onClick={() => setShowPresetModal(false)}
                className="flex-1 rounded-[14px] bg-[#f4f4f6] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!draftName.trim()}
                className="flex-1 rounded-[14px] bg-[#1d1d1f] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white disabled:opacity-40"
              >
                保存
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-[2px]"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[280px] rounded-[22px] bg-white px-5 pb-4 pt-5 text-center shadow-2xl"
          >
            <h3 className="text-[calc(16.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
              确认删除
            </h3>
            <p className="mt-2 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#6b6d74]">
              确定要删除「{deleteTarget.name}」吗？删除后无法恢复。
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 rounded-[12px] bg-[#f2f2f5] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 rounded-[12px] bg-[#e04f44] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="animate-os-fade-in pointer-events-none absolute left-1/2 top-[72px] z-50 -translate-x-1/2"
        >
          <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1f2024]/90 px-4 py-2 text-[calc(13px*var(--os-font-scale,1))] font-medium text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] backdrop-blur-md">
            <Check className="h-[14px] w-[14px] text-[#4ade80]" strokeWidth={2.5} />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}
    </div>
  );
};
