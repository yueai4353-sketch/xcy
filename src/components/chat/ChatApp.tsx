import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BellOff,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleUser,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Search,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  loadActiveUserProfile,
  loadActiveUserProfileAsync,
  StoredUserProfile,
  UserProfilePage,
} from './UserProfilePage';
import {
  formatCurrency,
  loadWalletState,
  WalletPage,
  WalletState,
} from './WalletPage';
import {
  loadWorldsAsync,
  loadWorldsSync,
  saveWorldsStorage,
  loadFriendsSync,
  loadFriendsAsync,
  saveFriendsStorage,
  loadConvMessagesSync,
  loadConvMessagesAsync,
  saveConvMessages,
  removeConvMessages,
} from '../../utils/archiveStorage';
import {
  callChatCompletion,
  loadApiConfigAsync,
  loadApiConfigSync,
  saveApiConfigStore,
  type ApiConfigStore,
  type ChatCompletionMessage,
  type ChatMessageContentPart,
} from '../../utils/apiConfigStorage';
import {removeBubbleFromMessage, parseMindCard, parseLocationChange} from '../../utils/bubbleParser';
import {appendPromptViewerLog} from '../../utils/promptViewerStorage';
import {
  loadWorldbookStoreAsync,
  saveWorldbookStore,
  type WorldbookItem,
  type WorldbookEntry,
} from '../../utils/worldbookStorage';
import {
  buildPresetPromptMessages,
  loadFullPresetById,
  resolveConversationPresetConfig,
} from '../../utils/presetPromptBuilder';

const POV_LABELS: Record<string, string> = {
  first: '第一人称',
  second: '第二人称',
  third: '第三人称',
};

function buildSettingsVars(s: ConversationSettings, charTimezone?: string): Record<string, string> {
  // Compute the AI-perceived time based on timezone settings
  let aiTimeStr = '';
  if (!s.disableTimePerception) {
    const tz = s.aiTimezone ?? 'follow_user';
    let now: Date;
    if (s.customTimeEnabled && s.customTimeValue) {
      now = new Date(s.customTimeValue + (Date.now() - s.customTimeValue));
    } else {
      now = new Date();
    }
    if (tz === 'follow_user') {
      aiTimeStr = now.toLocaleString('zh-CN', {hour12: false});
    } else if (tz === 'follow_char') {
      const ctz = charTimezone || '系统';
      const offset = ctz.startsWith('UTC') ? ctz : undefined;
      if (offset) {
        const m = /^UTC([+-]\d+(?::\d+)?)$/.exec(offset);
        if (m) {
          const hrs = parseFloat(m[1].replace(':', '.'));
          const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
          const local = new Date(utcMs + hrs * 3600000);
          aiTimeStr = local.toLocaleString('zh-CN', {hour12: false});
        } else {
          aiTimeStr = now.toLocaleString('zh-CN', {hour12: false});
        }
      } else {
        aiTimeStr = now.toLocaleString('zh-CN', {hour12: false});
      }
    } else if (tz === 'auto') {
      aiTimeStr = '请根据上下文自行判断角色所在时区并推算当地时间';
    } else if (tz.startsWith('UTC')) {
      const m = /^UTC([+-]\d+(?::\d+)?)$/.exec(tz);
      if (m) {
        const hrs = parseFloat(m[1].replace(':', '.'));
        const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
        const local = new Date(utcMs + hrs * 3600000);
        aiTimeStr = `${local.toLocaleString('zh-CN', {hour12: false})} (${tz})`;
      }
    }
  }
  return {
    offlineWriteMode: s.offlineWriteMode === 'char_only' ? '仅写 Char' : '双方续写',
    charPov: POV_LABELS[s.charPov ?? 'third'] || '第三人称',
    userPov: POV_LABELS[s.userPov ?? 'second'] || '第二人称',
    minWordCount: s.minWordCount != null ? String(s.minWordCount) : '自由发挥',
    currentTime: aiTimeStr,
    disableTimePerception: s.disableTimePerception ? '是' : '否',
    aiTimezone: s.aiTimezone ?? 'follow_user',
    offlineLocation: s.offlineLocation?.trim() || '公寓客厅',
  };
}
import {
  CharacterEditor,
  CharacterEditorData,
  formatTodayDate,
  generateWechatNumber,
} from '../archives/CharacterEditor';
import {
  ChatSettingsPage,
  ConversationSettings,
  loadAllChatSettings,
  saveAllChatSettings,
} from './ChatSettingsPage';
import {
  ActiveMagicState,
  ChatBubbleMessage,
  ChatConversationView,
  MagicCardPayload,
} from './ChatConversationView';

interface ChatAppProps {
  onClose: () => void;
}

type ChatTab = 'messages' | 'contacts' | 'moments' | 'profile';

type ChatMessage = ChatBubbleMessage;

interface Conversation {
  id: string;
  name: string;
  avatar: string;
  time: string;
  previewHeartColor?: string;
  previewText?: string;
  messages: ChatMessage[];
  linkedCharId?: string;
  wechatId?: string;
  signature?: string;
  activeMagic?: ActiveMagicState | null;
}

interface StoredArchiveChar {
  id: string;
  kind: 'character' | 'npc' | 'user';
  name?: string;
  wechatName?: string;
  wechatId?: string;
  avatar?: string;
  bio?: string;
  signature?: string;
  tags?: string[];
  timezone?: string;
  personality?: string;
  persona?: string;
  briefPersona?: string;
  customSettings?: string;
  // Fields required for archive canvas rendering
  role?: string;
  createdAt?: number;
  codeId?: string;
  updatedAt?: string;
  photoRatio?: string;
  cardSize?: string;
  posX?: number;
  posY?: number;
  rotation?: number;
}

interface StoredArchiveWorld {
  id: string;
  name: string;
  description?: string;
  characters: StoredArchiveChar[];
}

const XIAOYOU_ARCHIVE_KEY = 'mini-phone-xiaoyou-archive-v1';

let _friendsMutated = false;

/** Load friends list (metadata only) + hydrate messages from per-conv storage */
function loadSavedAddedFriends(): Conversation[] {
  const list = loadFriendsSync<Conversation>() ?? [];
  // Hydrate messages from individual per-conversation storage
  return list.map((c) => {
    const stored = loadConvMessagesSync<ChatMessage>(c.id);
    // If the loaded friend entry already has messages (legacy format), prefer those
    // but also migrate them into the per-conv key for future loads.
    if (c.messages && c.messages.length > 0 && stored.length === 0) {
      void saveConvMessages(c.id, c.messages);
      return {...c, messages: migrateImageMessages(c.messages)};
    }
    const msgs = stored.length > 0 ? stored : c.messages ?? [];
    return {...c, messages: migrateImageMessages(msgs)};
  });
}

/** Migrate legacy [图片:base64...] text into imageUrl + short text */
function migrateImageMessages(msgs: ChatMessage[]): ChatMessage[] {
  let dirty = false;
  const migrated = msgs.map((m) => {
    if (!m.text) return m;
    const imgMatch = /^\[图片:(data:image\/[^\]]+)\]$/.exec(m.text);
    if (imgMatch) {
      dirty = true;
      return {...m, text: '[图片]', imageUrl: m.imageUrl || imgMatch[1]};
    }
    return m;
  });
  return dirty ? migrated : msgs;
}

/** Save friends metadata (without messages) + save each conv's messages separately */
function saveAddedFriends(conversations: Conversation[]): void {
  _friendsMutated = true;
  // Strip messages from the friend list to keep it small
  const metaOnly = conversations.map((c) => ({
    ...c,
    messages: [] as ChatMessage[],
  }));
  void saveFriendsStorage(metaOnly);
}

/** Save only a single conversation's messages */
function saveConvMessagesForId(convId: string, messages: ChatMessage[]): void {
  _friendsMutated = true;
  void saveConvMessages(convId, messages);
}

function createDefaultXiaoyouArchive(): CharacterEditorData {
  return {
    id: 'xiaoyou',
    codeId: 'XY-0001',
    name: '小柚',
    wechatName: '小柚',
    avatar: '/assets/avatars/xiaoyou.svg',
    wechatId: generateWechatNumber(),
    updatedAt: formatTodayDate(),
    tags: ['助理', '陪伴'],
    timezone: '系统',
    photoRatio: '1:1',
    cardSize: '中',
    signature: '',
    persona: '',
    personality: '',
    briefPersona: '您的助理',
  };
}

function loadXiaoyouArchive(): CharacterEditorData {
  try {
    const raw = window.localStorage.getItem(XIAOYOU_ARCHIVE_KEY);
    if (!raw) return createDefaultXiaoyouArchive();
    const parsed = JSON.parse(raw) as Partial<CharacterEditorData>;
    return {
      ...createDefaultXiaoyouArchive(),
      ...parsed,
    };
  } catch {
    return createDefaultXiaoyouArchive();
  }
}

function saveXiaoyouArchive(data: CharacterEditorData): void {
  try {
    window.localStorage.setItem(XIAOYOU_ARCHIVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

function extractCharsFromWorlds(
  worlds: StoredArchiveWorld[] | null,
): StoredArchiveChar[] {
  if (!Array.isArray(worlds)) return [];
  const result: StoredArchiveChar[] = [];
  for (const world of worlds) {
    if (!Array.isArray(world.characters)) continue;
    for (const c of world.characters) {
      if (c && c.kind === 'character') {
        result.push(c);
      }
    }
  }
  return result;
}

const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'qishangzhi',
    name: '戚商止',
    avatar: '/assets/avatars/qishangzhi.jpg',
    time: '刚刚',
    previewHeartColor: '#1f1f1f',
    messages: [
      {
        id: 'm1',
        sender: 'them',
        heartColor: '#1f1f1f',
        time: '刚刚',
      },
    ],
  },
  {
    id: 'lujingnian',
    name: '陆景年',
    avatar: '/assets/avatars/lujingnian.jpg',
    time: '1 分钟前',
    previewHeartColor: '#d4d4d8',
    messages: [
      {
        id: 'm2',
        sender: 'them',
        heartColor: '#d4d4d8',
        time: '1 分钟前',
      },
    ],
  },
  {
    id: 'xiaoyou',
    name: '小柚',
    avatar: '/assets/avatars/xiaoyou.svg',
    time: '',
    signature: '您的助理',
    messages: [],
  },
];

const HeartIcon: React.FC<{color: string; className?: string}> = ({
  color,
  className = 'h-[15px] w-[15px]',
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

export const ChatApp: React.FC<ChatAppProps> = ({onClose}) => {
  const [tab, setTab] = useState<ChatTab>('messages');
  const [query, setQuery] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const savedAdded = loadSavedAddedFriends();
    if (savedAdded.length === 0) return INITIAL_CONVERSATIONS;
    const existingIds = new Set(savedAdded.map((c) => c.id));
    return [
      ...savedAdded,
      ...INITIAL_CONVERSATIONS.filter((c) => !existingIds.has(c.id)),
    ];
  });
  const [archiveChars, setArchiveChars] = useState<StoredArchiveChar[]>(() =>
    extractCharsFromWorlds(loadWorldsSync<StoredArchiveWorld>()),
  );
  const [archiveWorlds, setArchiveWorlds] = useState<StoredArchiveWorld[]>(
    () => loadWorldsSync<StoredArchiveWorld>() ?? [],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showChatSettings, setShowChatSettings] = useState(false);
  const [chatSettingsMap, setChatSettingsMap] = useState<
    Record<string, ConversationSettings>
  >(() => loadAllChatSettings());
  const [draft, setDraft] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [friendSearchId, setFriendSearchId] = useState('');
  const [friendConfirmTarget, setFriendConfirmTarget] =
    useState<StoredArchiveChar | null>(null);
  const [userProfile, setUserProfile] = useState<StoredUserProfile | null>(
    () => loadActiveUserProfile(),
  );
  const [showUserProfilePage, setShowUserProfilePage] = useState(false);
  const [wallet, setWallet] = useState<WalletState>(() => loadWalletState());
  const [showWalletPage, setShowWalletPage] = useState(false);
  const [xiaoyouArchive, setXiaoyouArchive] = useState<CharacterEditorData>(() =>
    loadXiaoyouArchive(),
  );
  const [showXiaoyouEditor, setShowXiaoyouEditor] = useState(false);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [chatApiStore, setChatApiStore] = useState<ApiConfigStore>(() => loadApiConfigSync());
  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Reset the mutation guard so that the IDB async hydration below can run.
    // Without this, a previous session's mutations would permanently block IDB
    // recovery – e.g. image messages whose base64 data was stripped from
    // localStorage would never be restored from IndexedDB.
    _friendsMutated = false;
    void loadActiveUserProfileAsync().then((loaded) => {
      if (!cancelled && loaded) {
        setUserProfile(loaded);
      }
    });
    void loadApiConfigAsync().then((loaded) => {
      if (!cancelled) setChatApiStore(loaded);
    });
    void loadWorldsAsync<StoredArchiveWorld>().then((worlds) => {
      if (!cancelled) {
        setArchiveChars(extractCharsFromWorlds(worlds));
        setArchiveWorlds(worlds ?? []);
      }
    });
    // Hydrate friends / conversations from IndexedDB (may have richer data than localStorage mirror)
    void loadFriendsAsync<Conversation>().then(async (idbFriends) => {
      if (cancelled || _friendsMutated) return;
      if (idbFriends && idbFriends.length > 0) {
        // Load per-conv messages from IDB for each friend
        const hydrated = await Promise.all(
          idbFriends.map(async (c) => {
            const msgs = await loadConvMessagesAsync<ChatMessage>(c.id);
            if (msgs.length > 0) return {...c, messages: migrateImageMessages(msgs)};
            // Legacy: if the friend entry still has embedded messages, migrate them
            if (c.messages && c.messages.length > 0) {
              void saveConvMessages(c.id, c.messages);
              return {...c, messages: migrateImageMessages(c.messages)};
            }
            return {...c, messages: []};
          }),
        );
        if (cancelled || _friendsMutated) return;
        const existingIds = new Set(hydrated.map((c) => c.id));
        setConversations([
          ...hydrated,
          ...INITIAL_CONVERSATIONS.filter((c) => !existingIds.has(c.id)),
        ]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (showNewModal || tab === 'contacts' || tab === 'messages') {
      let cancelled = false;
      void loadWorldsAsync<StoredArchiveWorld>().then((worlds) => {
        if (!cancelled) {
          setArchiveChars(extractCharsFromWorlds(worlds));
          setArchiveWorlds(worlds ?? []);
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [showNewModal, tab]);

  useEffect(() => {
    if (tab === 'profile') {
      setUserProfile((prev) => loadActiveUserProfile() ?? prev);
      setWallet(loadWalletState());
      let cancelled = false;
      void loadActiveUserProfileAsync().then((loaded) => {
        if (!cancelled && loaded) setUserProfile(loaded);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [tab]);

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

  // Resolve linked friends dynamically so editing a char's 微信名称 or 头像
  // in 角色卷宗 updates 微信 contacts/messages immediately.
  const archiveCharById = useMemo(() => {
    const map = new Map<string, StoredArchiveChar>();
    for (const c of archiveChars) {
      map.set(c.id, c);
    }
    return map;
  }, [archiveChars]);

  // 根据角色 ID 查找其所属世界的 description
  const charWorldDescMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const world of archiveWorlds) {
      if (!world.description?.trim()) continue;
      for (const c of world.characters) {
        if (c && c.id) {
          map.set(c.id, world.description.trim());
        }
      }
    }
    return map;
  }, [archiveWorlds]);

  const resolvedConversations = useMemo(
    () =>
      conversations.map((conv) => {
        const meta = chatSettingsMap[conv.id];
        const linked = conv.linkedCharId
          ? archiveCharById.get(conv.linkedCharId)
          : undefined;
        if (conv.id === 'xiaoyou') {
          const xyName =
            xiaoyouArchive.wechatName?.trim() ||
            xiaoyouArchive.name?.trim() ||
            conv.name;
          const xyAvatar = xiaoyouArchive.avatar || conv.avatar;
          const xySig =
            xiaoyouArchive.briefPersona?.trim() ||
            conv.signature ||
            '您的助理';
          return {
            ...conv,
            name: xyName,
            displayName: meta?.remark || xyName,
            avatar: xyAvatar,
            wechatId: xiaoyouArchive.wechatId || conv.wechatId,
            signature: xySig,
            statusText: xySig,
            pinned: Boolean(meta?.pinned),
            muted: Boolean(meta?.muted),
          };
        }
        const baseName = linked
          ? linked.wechatName?.trim() || linked.name?.trim() || conv.name
          : conv.name;
        const boundAvatar = linked ? linked.avatar ?? conv.avatar : conv.avatar;
        const resolvedSignature =
          linked?.signature?.trim() ||
          conv.signature ||
          undefined;
        return {
          ...conv,
          name: baseName,
          displayName: meta?.remark || baseName,
          avatar: boundAvatar,
          wechatId: linked?.wechatId || conv.wechatId,
          signature: resolvedSignature,
          statusText: resolvedSignature
            ? resolvedSignature
            : linked?.wechatId
              ? `微信号：${linked.wechatId}`
              : '在线',
          pinned: Boolean(meta?.pinned),
          muted: Boolean(meta?.muted),
        };
      }),
    [conversations, archiveCharById, chatSettingsMap],
  );

  const filteredConversations = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? resolvedConversations
      : resolvedConversations.filter(
          (c) =>
            c.displayName.toLowerCase().includes(q) ||
            c.name.toLowerCase().includes(q) ||
            (c.previewText && c.previewText.toLowerCase().includes(q)),
        );
    return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [resolvedConversations, query]);

  const selectedConversation = useMemo(
    () => resolvedConversations.find((c) => c.id === selectedId) ?? null,
    [resolvedConversations, selectedId],
  );

  // 实时计算当前会话的 prompt preview blocks（供 Prompt 预览弹窗使用）
  const promptPreviewBlocks = useMemo(() => {
    if (!selectedConversation) return undefined;
    const conv = selectedConversation;
    const activeSettings = chatSettingsMap[conv.id] || {};
    const {modality, presetId} = resolveConversationPresetConfig(activeSettings);
    const activePreset = loadFullPresetById(presetId);
    if (!activePreset) return undefined;

    const contextTurns = activeSettings.memoryMessageCount ?? 300;
    const recentMsgs = conv.messages
      .filter((m) => (m.text && m.text.trim().length > 0) || (m.imageUrl && m.imageUrl !== '__idb_image__'))
      .slice(-contextTurns)
      .map((m) => ({
        role: (m.sender === 'me' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: (m.imageUrl && m.imageUrl !== '__idb_image__') ? '[图片]' : m.text!.trim(),
        timestamp: m.timestamp,
      }));

    const linked = conv.linkedCharId
      ? archiveCharById.get(conv.linkedCharId)
      : undefined;

    const charVars: Record<string, string> = {
      name: linked?.name?.trim() || conv.name,
      wechatName: linked?.wechatName?.trim() || conv.name,
      wechatId: linked?.wechatId || conv.wechatId || '',
      signature: linked?.signature?.trim() || conv.signature || '',
      tags: linked?.tags?.length ? linked.tags.join('、') : '',
      timezone: linked?.timezone || '',
      bio:
        conv.id === 'xiaoyou'
          ? xiaoyouArchive.persona
          : linked?.bio && linked.bio !== '暂未填写人设简介'
            ? linked.bio
            : linked?.persona || conv.signature || '',
      persona:
        conv.id === 'xiaoyou'
          ? xiaoyouArchive.persona
          : linked?.persona || conv.signature || '',
      personality:
        conv.id === 'xiaoyou'
          ? xiaoyouArchive.personality
          : linked?.personality || '',
      briefPersona:
        conv.id === 'xiaoyou'
          ? xiaoyouArchive.briefPersona
          : linked?.briefPersona || '',
      customSettings: linked?.customSettings || '',
    };

    const userVarsPreview: Record<string, string> = {
      name: userProfile?.name || '我',
      nickname: userProfile?.nickname || userProfile?.name || '我',
      gender: userProfile?.gender || '',
      age: userProfile?.age || '',
      occupation: userProfile?.occupation || '',
      signature: userProfile?.signature || '',
      phone: userProfile?.phone || '',
      wechatId: userProfile?.wechatId || '',
      bio: userProfile?.bio || '',
      customSettings: userProfile?.customSettings || '',
    };

    return buildPresetPromptMessages({
      preset: activePreset,
      app: 'wechat',
      modality,
      userVars: userVarsPreview,
      charVars,
      settingsVars: buildSettingsVars(activeSettings, linked?.timezone),
      worldDescription: conv.linkedCharId ? charWorldDescMap.get(conv.linkedCharId) : undefined,
      boundWorldbookIds: activeSettings.worldbookIds,
      contactId: conv.linkedCharId || conv.id,
      memoryInjectionCount: activeSettings.memoryInjectionCount,
      chatHistory: recentMsgs,
    });
  }, [selectedConversation, chatSettingsMap, archiveCharById, charWorldDescMap, userProfile, xiaoyouArchive]);

  const friendSearchResults = useMemo(() => {
    const q = friendSearchId.trim().toLowerCase();
    if (!q) return [];
    return archiveChars.filter((c) => {
      const wid = (c.wechatId || '').trim().toLowerCase();
      return wid.length > 0 && wid.includes(q);
    });
  }, [archiveChars, friendSearchId]);

  const isFriendAlreadyAdded = (charId: string) =>
    conversations.some((c) => c.linkedCharId === charId);

  const handleSendMessage = (textOverride?: string | React.FormEvent) => {
    let text = typeof textOverride === 'string' ? textOverride.trim() : draft.trim();
    if (textOverride && typeof textOverride === 'object' && 'preventDefault' in textOverride) {
      textOverride.preventDefault();
      text = draft.trim();
    }
    if (!text || !selectedId) return;

    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        const nextMagic = c.activeMagic
          ? c.activeMagic.remainingTurns > 1
            ? {
                ...c.activeMagic,
                remainingTurns: c.activeMagic.remainingTurns - 1,
              }
            : null
          : null;
        const nextMsgs = [
          ...c.messages,
          {
            id: `m-${Date.now()}`,
            sender: 'me' as const,
            text,
            time: '刚刚',
            timestamp: Date.now(),
          },
        ];
        saveConvMessagesForId(c.id, nextMsgs);
        return {
          ...c,
          time: '刚刚',
          previewText: text,
          previewHeartColor: undefined,
          activeMagic: nextMagic,
          messages: nextMsgs,
        };
      });
      saveAddedFriends(next);
      return next;
    });
    setDraft('');
  };

  const handleSendImage = (dataUrl: string) => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        const nextMsgs = [
          ...c.messages,
          {
            id: `m-${Date.now()}`,
            sender: 'me' as const,
            text: '[图片]',
            imageUrl: dataUrl,
            time: '刚刚',
            timestamp: Date.now(),
          },
        ];
        saveConvMessagesForId(c.id, nextMsgs);
        return {
          ...c,
          time: '刚刚',
          previewText: '[图片]',
          previewHeartColor: undefined,
          messages: nextMsgs,
        };
      });
      saveAddedFriends(next);
      return next;
    });
  };

  const handleReroll = (instruction?: string) => {
    if (!selectedId || isAiGenerating) return;
    // Delete the last AI message from this conversation
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        // Find and remove the last 'them' message
        const msgs = [...c.messages];
        for (let i = msgs.length - 1; i >= 0; i--) {
          if (msgs[i].sender === 'them') {
            msgs.splice(i, 1);
            break;
          }
        }
        // If there's an instruction, inject it as a temporary user message
        if (instruction) {
          msgs.push({
            id: `m-reroll-${Date.now()}`,
            sender: 'me' as const,
            text: `[重新生成要求] ${instruction}`,
            time: '刚刚',
            timestamp: Date.now(),
          });
        }
        const lastMsg = msgs[msgs.length - 1];
        saveConvMessagesForId(c.id, msgs);
        return {
          ...c,
          messages: msgs,
          previewText: lastMsg?.text ?? '',
          previewHeartColor: lastMsg?.heartColor,
          time: lastMsg?.time ?? '',
        };
      });
      saveAddedFriends(next);
      return next;
    });
    // Trigger AI reply after a short delay to let state update
    setTimeout(() => {
      handleTriggerAiReply();
    }, 100);
  };

  const handleTriggerAiReply = async () => {
    if (!selectedId || isAiGenerating) return;
    // Read from ref to get the absolute latest conversations (avoids stale closure on mobile Safari)
    const latestConvs = conversationsRef.current;
    const rawConv = latestConvs.find((c) => c.id === selectedId);
    if (!rawConv) return;

    // Work Mode intercept: check the last user message for work-mode commands
    const lastUserMsg = [...rawConv.messages].reverse().find((m) => m.sender === 'me');
    if (lastUserMsg?.text) {
      const intercepted = await handleWorkModeIntercept(lastUserMsg.text, selectedId);
      if (intercepted) return;
    }

    // Also get resolved metadata (name, avatar etc.)
    const conv = resolvedConversations.find((c) => c.id === selectedId) ?? rawConv;
    const convDisplayName = (conv as {displayName?: string}).displayName || conv.name;
    // Use the latest messages from raw state, not the potentially stale resolved version
    const latestMessages = rawConv.messages;

    setIsAiGenerating(true);
    try {
      const apiStore = await loadApiConfigAsync().catch(() => loadApiConfigSync());
      const scheme =
        apiStore.schemes.find((s) => s.id === apiStore.activeSchemeId) ||
        apiStore.schemes[0];

      if (!scheme || !scheme.apiKey.trim()) {
        showToast('请先在设置中配置 API Key');
        return;
      }

      const activeSettings = chatSettingsMap[conv.id] || {};
      const contextTurns = activeSettings.memoryMessageCount ?? 300;

      // 解析当前聊天绑定的预设（根据线上/线下模式，解析 onlinePresetId 或 offlinePresetId，缺省跟随全局默认预设）
      const {modality, presetId} = resolveConversationPresetConfig(activeSettings);
      const activePreset = loadFullPresetById(presetId);

      const filteredMessages = latestMessages
        .filter((m) => (m.text && m.text.trim().length > 0) || (m.imageUrl && m.imageUrl !== '__idb_image__'))
        .slice(-contextTurns);

      const recentMsgs: ChatCompletionMessage[] = filteredMessages
        .map((m) => {
          const role = (m.sender === 'me' ? 'user' : 'assistant') as 'user' | 'assistant';
          if (m.imageUrl && m.imageUrl !== '__idb_image__') {
            const parts: ChatMessageContentPart[] = [{type: 'image_url', image_url: {url: m.imageUrl}}];
            const plainText = (m.text || '').replace(/^\[图片(?::[^\]]*)?\]$/, '').trim();
            if (plainText) parts.unshift({type: 'text', text: plainText});
            else parts.unshift({type: 'text', text: '(用户发送了一张图片)'});
            return {role, content: parts};
          }
          return {role, content: m.text!.trim()};
        });

      let apiMessages: ChatCompletionMessage[] = [];

      if (activePreset) {
        // 从档案中取完整的角色数据用于占位符替换
        const linked = conv.linkedCharId
          ? archiveCharById.get(conv.linkedCharId)
          : undefined;

        // 构建人设与用户变量（例如 {{char.name}}, {{user.name}} 等酒馆占位符）
        const charVars: Record<string, string> = {
          name: linked?.name?.trim() || conv.name,
          wechatName: linked?.wechatName?.trim() || conv.name,
          wechatId: linked?.wechatId || conv.wechatId || '',
          signature: linked?.signature?.trim() || conv.signature || '',
          tags: linked?.tags?.length ? linked.tags.join('、') : '',
          timezone: linked?.timezone || '',
          bio:
            conv.id === 'xiaoyou'
              ? xiaoyouArchive.persona
              : linked?.bio && linked.bio !== '暂未填写人设简介'
                ? linked.bio
                : linked?.persona || conv.signature || '',
          persona:
            conv.id === 'xiaoyou'
              ? xiaoyouArchive.persona
              : linked?.persona || conv.signature || '',
          personality:
            conv.id === 'xiaoyou'
              ? xiaoyouArchive.personality
              : linked?.personality || '',
          briefPersona:
            conv.id === 'xiaoyou'
              ? xiaoyouArchive.briefPersona
              : linked?.briefPersona || '',
          customSettings: linked?.customSettings || '',
        };

        const userVars: Record<string, string> = {
          name: userProfile?.name || '我',
          nickname: userProfile?.nickname || userProfile?.name || '我',
          gender: userProfile?.gender || '',
          age: userProfile?.age || '',
          occupation: userProfile?.occupation || '',
          signature: userProfile?.signature || '',
          phone: userProfile?.phone || '',
          wechatId: userProfile?.wechatId || '',
          bio: userProfile?.bio || '',
          customSettings: userProfile?.customSettings || '',
        };

        // 使用酒馆组装逻辑构建提示词（包含预设中的 system、user 规则条目、固定深度注入、历史对话等）
        const promptBlocks = buildPresetPromptMessages({
          preset: activePreset,
          app: 'wechat',
          modality,
          userVars,
          charVars,
          settingsVars: buildSettingsVars(activeSettings, linked?.timezone),
          worldDescription: conv.linkedCharId ? charWorldDescMap.get(conv.linkedCharId) : undefined,
          boundWorldbookIds: activeSettings.worldbookIds,
          contactId: conv.linkedCharId || conv.id,
          memoryInjectionCount: activeSettings.memoryInjectionCount,
          chatHistory: filteredMessages.map((m, i) => ({
            role: (m.sender === 'me' ? 'user' : 'assistant') as 'user' | 'assistant',
            content: typeof recentMsgs[i].content === 'string' ? recentMsgs[i].content as string : (recentMsgs[i].content as ChatMessageContentPart[]).filter((p) => p.type === 'text').map((p) => (p as {text: string}).text).join('\n') || '[图片]',
            timestamp: m.timestamp,
          })),
        });

        apiMessages = promptBlocks
          .filter((b) => {
            // Filter out mind card entry when innerVoice is disabled
            if (b.id === 'entry-mind-card' && !(activeSettings.innerVoiceEnabled !== false)) {
              return false;
            }
            return true;
          })
          .map((b) => ({
          role: b.role === 'system' ? 'system' : b.role === 'user' ? 'user' : 'assistant',
          content: b.content,
        } as ChatCompletionMessage));

        // Restore multimodal content for image messages that were flattened to text
        // chatHistory entries in promptBlocks have source='history'; match them back to recentMsgs
        const imageMap = new Map<string, ChatCompletionMessage>();
        for (const rm of recentMsgs) {
          if (typeof rm.content !== 'string') {
            const textPart = rm.content.find((p) => p.type === 'text');
            const txt = textPart ? (textPart as {text: string}).text : '';
            imageMap.set(txt, rm);
          }
        }
        if (imageMap.size > 0) {
          apiMessages = apiMessages.map((m) => {
            if (m.role !== 'user' || typeof m.content !== 'string') return m;
            const found = imageMap.get(m.content);
            if (found) return {...m, content: found.content};
            // Also match '(用户发送了一张图片)' placeholder
            if (m.content === '(用户发送了一张图片)' || m.content === '[图片]') {
              for (const [, rm] of imageMap) {
                const txtParts = (rm.content as ChatMessageContentPart[]).filter((p) => p.type === 'text');
                const txt = txtParts.map((p) => (p as {text: string}).text).join('\n');
                if (txt === m.content || txt === '(用户发送了一张图片)') return {...m, content: rm.content};
              }
            }
            return m;
          });
        }
      } else {
        // 保底逻辑
        const systemParts: string[] = [];
        systemParts.push(`你是「${conv.name}」。`);
        if (conv.signature) {
          systemParts.push(`个人签名/设定：${conv.signature}`);
        }
        if (userProfile?.name || userProfile?.nickname) {
          systemParts.push(
            `与你对话的用户是「${userProfile.nickname || userProfile.name}」。`,
          );
        }
        systemParts.push('请以自然、贴近角色人设的语气回复对方，像日常微信聊天一样。');

        apiMessages = [
          {role: 'system' as const, content: systemParts.join('\n')},
          ...(recentMsgs.length > 0
            ? recentMsgs
            : [{role: 'user' as const, content: '你好'}]),
        ];
      }

      // Ensure at least one user message exists (API requires it)
      const hasUserMsg = apiMessages.some((m) => m.role === 'user');
      if (!hasUserMsg) {
        apiMessages.push({role: 'user', content: '你好'});
      }

      const promptSummary = apiMessages
        .map((m) => `[${m.role.toUpperCase()}]\n${typeof m.content === 'string' ? m.content : m.content.map((p) => p.type === 'text' ? p.text : '[图片]').join(' ')}`)
        .join('\n\n');

      const result = await callChatCompletion(scheme, apiMessages, {
        temperature: activeSettings.temperature,
        maxTokens: activeSettings.maxTokens,
      });

      if (!result.ok) {
        showToast(result.error);
        appendPromptViewerLog({
          title: `${convDisplayName} (失败)`,
          prompt: promptSummary,
          response: `请求出错：${result.error}`,
        });
        return;
      }

      appendPromptViewerLog({
        title: `${convDisplayName}`,
        prompt: promptSummary,
        response: result.text,
      });

      // Parse AI response BEFORE state update so we can persist immediately
      const innerVoiceActive = activeSettings.innerVoiceEnabled !== false;
      const {mindCard, cleanText} = innerVoiceActive
        ? parseMindCard(result.text)
        : {mindCard: null, cleanText: result.text};
      const {newLocation, cleanText: afterLocation} = parseLocationChange(cleanText || result.text);
      const displayText = afterLocation || cleanText || result.text;

      // Auto-update offline location if AI indicated a change
      if (newLocation && activeSettings.offlineMode) {
        const nextSettings = {...chatSettingsMap};
        nextSettings[conv.id] = {...(nextSettings[conv.id] || {}), offlineLocation: newLocation};
        setChatSettingsMap(nextSettings);
        saveAllChatSettings(nextSettings);
      }

      const aiMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        sender: 'them' as const,
        text: displayText,
        time: '刚刚',
        timestamp: Date.now(),
        ...(mindCard ? {mindCard} : {}),
      };

      // *** Persist to storage FIRST (survives component unmount) ***
      const latestMsgs = conversationsRef.current.find((c) => c.id === conv.id)?.messages ?? [];
      const persistedMsgs = [...latestMsgs, aiMsg];
      saveConvMessagesForId(conv.id, persistedMsgs);
      // Also update friends metadata
      const persistedFriends = conversationsRef.current.map((c) =>
        c.id !== conv.id ? c : {...c, time: '刚刚', previewText: displayText, previewHeartColor: undefined, messages: persistedMsgs},
      );
      saveAddedFriends(persistedFriends);

      // Then update React state (may be skipped if component unmounted)
      setConversations(persistedFriends);
    } finally {
      setIsAiGenerating(false);
    }
  };

  // ---- Work Mode: Archive & Worldbook AI helper ----

  const pushSystemMsg = (cId: string, text: string) => {
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== cId) return c;
        const nextMsgs = [...c.messages, {id: `m-sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, sender: 'system' as const, text, time: '刚刚', timestamp: Date.now()}];
        saveConvMessagesForId(c.id, nextMsgs);
        return {...c, time: '刚刚', previewText: text, previewHeartColor: undefined, messages: nextMsgs};
      });
      saveAddedFriends(next);
      return next;
    });
  };

  const pushAiMsg = (cId: string, text: string) => {
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== cId) return c;
        const nextMsgs = [...c.messages, {id: `m-${Date.now()}`, sender: 'them' as const, text, time: '刚刚', timestamp: Date.now(), skipBubbleParse: true}];
        saveConvMessagesForId(c.id, nextMsgs);
        return {...c, time: '刚刚', previewText: text, previewHeartColor: undefined, messages: nextMsgs};
      });
      saveAddedFriends(next);
      return next;
    });
  };

  const handleWorkModeIntercept = async (userText: string, convId: string): Promise<boolean> => {
    const settings = chatSettingsMap[convId] || {};
    if (!settings.workModeEnabled) return false;
    const isArchiveCmd = settings.archivePermission && /新建.{0,2}角色|创建.{0,2}角色|添加.{0,2}角色|优化.{0,2}角色|修改.{0,2}角色|编辑.{0,2}角色|角色.{0,4}(人设|设定|档案)/i.test(userText);
    const isWorldbookCmd = settings.worldbookPermission && /新建.{0,2}世界书|添加.{0,2}世界书|创建.{0,2}世界书|修改.{0,2}世界书|编辑.{0,2}世界书|世界书.{0,4}(条目|词条|添加|修改)/i.test(userText);
    if (!isArchiveCmd && !isWorldbookCmd) return false;
    setIsAiGenerating(true);
    try {
      const apiStore = await loadApiConfigAsync().catch(() => loadApiConfigSync());
      const scheme = apiStore.schemes.find((s) => s.id === apiStore.activeSchemeId) || apiStore.schemes[0];
      if (!scheme || !scheme.apiKey.trim()) { showToast('请先在设置中配置 API Key'); return true; }
      if (isArchiveCmd) await handleWorkModeArchive(userText, convId, scheme);
      else if (isWorldbookCmd) await handleWorkModeWorldbook(userText, convId, scheme);
    } catch (err) { pushAiMsg(convId, `⚠️ 工作模式出错：${(err as Error).message}`); } finally { setIsAiGenerating(false); }
    return true;
  };

  const handleWorkModeArchive = async (userText: string, convId: string, scheme: import('../../utils/apiConfigStorage').ApiSchemeItem) => {
    pushSystemMsg(convId, '*🔍 正在读取卷宗角色库...*');
    await new Promise((r) => setTimeout(r, 600));
    const latestWorlds = await loadWorldsAsync<StoredArchiveWorld>() ?? [];
    const allChars: Array<{worldName: string; name: string; role: string; bio: string; persona?: string; id: string}> = [];
    for (const world of latestWorlds) {
      for (const c of world.characters) {
        if (c.kind === 'character' || c.kind === 'npc') {
          allChars.push({worldName: world.name, name: c.name || '未命名', role: (c as unknown as {role?: string}).role || '角色', bio: c.bio || '', persona: c.persona || '', id: c.id});
        }
      }
    }
    pushSystemMsg(convId, `*📂 已读取 ${allChars.length} 个角色档案*`);
    await new Promise((r) => setTimeout(r, 400));
    const isEdit = /优化|修改|编辑/.test(userText);
    pushSystemMsg(convId, isEdit ? '*✏️ 正在分析编辑要求...*' : '*✨ 正在生成新角色档案...*');
    const charSummary = allChars.length > 0
      ? allChars.map((c) => `【${c.name}】(${c.worldName}) 定位:${c.role}${c.persona ? ` 人设:${c.persona.slice(0, 200)}` : c.bio && c.bio !== '暂未填写人设简介' ? ` 简介:${c.bio.slice(0, 120)}` : ''} id=${c.id}`).join('\n')
      : '（卷宗中暂无角色）';
    const targetWorldName = latestWorlds.length > 0 ? latestWorlds[0].name : '默认世界';
    const sysContent = isEdit
      ? `你是角色设定助手。用户要求修改/优化已有角色。\n当前卷宗角色：\n${charSummary}\n\n请找到目标角色并输出修改后的完整数据。纯JSON回复，无markdown代码块：\n{"action":"edit","targetCharId":"角色ID","data":{"name":"","wechatName":"","signature":"","tags":[],"persona":"详细人设(至少200字)","personality":"","briefPersona":""},"summary":"修改说明"}`
      : `你是角色设定助手。用户要求新建角色。\n当前卷宗角色（新角色可能与他们有关联）：\n${charSummary}\n\n请创建完整新角色。如提到与已有角色关系，请参考保持一致。纯JSON回复，无markdown代码块：\n{"action":"create","worldName":"${targetWorldName}","data":{"name":"","wechatName":"","signature":"","tags":[],"persona":"详细人设(至少200字，含性格、背景、外貌、关系、习惯)","personality":"","briefPersona":""},"summary":"创建说明"}`;
    const apiMsgs: ChatCompletionMessage[] = [{role: 'system', content: sysContent}, {role: 'user', content: userText}];
    const result = await callChatCompletion(scheme, apiMsgs, {temperature: 0.7, maxTokens: 2048});
    if (!result.ok) { pushAiMsg(convId, `⚠️ AI 请求失败：${result.error}`); return; }
    let parsed: {action: string; targetCharId?: string; worldName?: string; data: {name: string; wechatName?: string; signature?: string; tags?: string[]; persona?: string; personality?: string; briefPersona?: string}; summary: string};
    try { const jt = result.text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim(); parsed = JSON.parse(jt); } catch {
      const jm = result.text.match(/\{[\s\S]*\}/);
      if (jm) { try { parsed = JSON.parse(jm[0]); } catch { pushAiMsg(convId, `格式有误，请再试一次～\n原始回复：${result.text.slice(0, 400)}`); return; } }
      else { pushAiMsg(convId, `格式有误，请再试一次～\n原始回复：${result.text.slice(0, 400)}`); return; }
    }
    if (!parsed.data?.name) { pushAiMsg(convId, '⚠️ AI 返回的角色数据不完整，请重新描述需求。'); return; }
    pushSystemMsg(convId, '*💾 正在写入卷宗...*');
    await new Promise((r) => setTimeout(r, 400));
    if (parsed.action === 'edit' && parsed.targetCharId) {
      const rw = await loadWorldsAsync<StoredArchiveWorld>() ?? latestWorlds;
      const uw = rw.map((w) => ({...w, characters: w.characters.map((c) => c.id !== parsed.targetCharId ? c : {...c, name: parsed.data.name || c.name, wechatName: parsed.data.wechatName || (c as StoredArchiveChar).wechatName, signature: parsed.data.signature || (c as StoredArchiveChar).signature, tags: parsed.data.tags || (c as StoredArchiveChar).tags, persona: parsed.data.persona || (c as StoredArchiveChar).persona, personality: parsed.data.personality || (c as StoredArchiveChar).personality, briefPersona: parsed.data.briefPersona || (c as StoredArchiveChar).briefPersona, bio: parsed.data.persona || parsed.data.briefPersona || c.bio})}));
      await saveWorldsStorage(uw); setArchiveWorlds(uw); setArchiveChars(extractCharsFromWorlds(uw));
      pushAiMsg(convId, `✅ 已更新角色「${parsed.data.name}」的档案！\n\n${parsed.summary || ''}\n\n📋 人设摘要：${(parsed.data.persona || '').slice(0, 300)}${(parsed.data.persona || '').length > 300 ? '...' : ''}`);
    } else {
      const rw = await loadWorldsAsync<StoredArchiveWorld>() ?? latestWorlds;
      const codeNum = Math.floor(100 + Math.random() * 900);
      const now = new Date();
      const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
      const nc: StoredArchiveChar = {
        id: `char-${Date.now()}`,
        kind: 'character',
        name: parsed.data.name,
        wechatName: parsed.data.wechatName || parsed.data.name,
        wechatId: `wx_${Date.now().toString(36)}`,
        signature: parsed.data.signature || '',
        tags: parsed.data.tags || [],
        persona: parsed.data.persona || '',
        personality: parsed.data.personality || '',
        briefPersona: parsed.data.briefPersona || '',
        bio: parsed.data.persona || parsed.data.briefPersona || '暂未填写人设简介',
        role: (parsed.data.tags && parsed.data.tags[0]) || '主要角色',
        createdAt: Date.now(),
        codeId: `CHAR_${codeNum}`,
        updatedAt: dateStr,
        photoRatio: '1:1',
        cardSize: '中',
        posX: 25 + Math.random() * 50,
        posY: 25 + Math.random() * 40,
        rotation: Math.round((Math.random() * 8 - 4) * 10) / 10,
      };
      const tw = parsed.worldName || targetWorldName;
      let placed = false;
      const uw = rw.map((w) => { if (w.name === tw && !placed) { placed = true; return {...w, characters: [nc, ...w.characters]}; } return w; });
      if (!placed && uw.length > 0) uw[0] = {...uw[0], characters: [nc, ...uw[0].characters]};
      await saveWorldsStorage(uw); setArchiveWorlds(uw); setArchiveChars(extractCharsFromWorlds(uw));
      pushAiMsg(convId, `✅ 新角色「${parsed.data.name}」已添加到「${tw}」！\n\n${parsed.summary || ''}\n\n📋 人设摘要：${(parsed.data.persona || '').slice(0, 300)}${(parsed.data.persona || '').length > 300 ? '...' : ''}\n\n💡 可在「角色卷宗」中查看和编辑完整档案。`);
    }
  };

  const handleWorkModeWorldbook = async (userText: string, convId: string, scheme: import('../../utils/apiConfigStorage').ApiSchemeItem) => {
    pushSystemMsg(convId, '*🔍 正在读取世界书库...*');
    await new Promise((r) => setTimeout(r, 600));
    const wbStore = await loadWorldbookStoreAsync();
    const wbSummary = wbStore.worldbooks.length > 0
      ? wbStore.worldbooks.map((wb) => `【${wb.name}】${wb.description ? `(${wb.description.slice(0, 60)})` : ''} ${wb.entries.length}个条目：${wb.entries.slice(0, 5).map((e) => e.title).join('、')}${wb.entries.length > 5 ? '...' : ''}`).join('\n')
      : '（世界书库为空）';
    pushSystemMsg(convId, `*📚 已读取 ${wbStore.worldbooks.length} 本世界书*`);
    await new Promise((r) => setTimeout(r, 400));
    pushSystemMsg(convId, '*✨ 正在生成世界书内容...*');
    const isEdit = /修改|编辑|优化/.test(userText);
    const sysContent = `你是世界观设定助手。用户要求${isEdit ? '修改' : '添加'}世界书内容。\n当前世界书库：\n${wbSummary}\n\n纯JSON回复，无markdown代码块：\n{"action":"${isEdit ? 'edit' : 'create'}","targetWorldbookName":"世界书名称","entries":[{"title":"条目标题","keys":["关键词1","关键词2"],"content":"条目内容(100字以上)","triggerMode":"keyword"}],"summary":"说明"}\ntriggerMode可选keyword或constant。`;
    const apiMsgs: ChatCompletionMessage[] = [{role: 'system', content: sysContent}, {role: 'user', content: userText}];
    const result = await callChatCompletion(scheme, apiMsgs, {temperature: 0.7, maxTokens: 2048});
    if (!result.ok) { pushAiMsg(convId, `⚠️ AI 请求失败：${result.error}`); return; }
    let parsed: {action: string; targetWorldbookName: string; entries: Array<{title: string; keys: string[]; content: string; triggerMode?: string}>; summary: string};
    try { const jt = result.text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim(); parsed = JSON.parse(jt); } catch {
      const jm = result.text.match(/\{[\s\S]*\}/);
      if (jm) { try { parsed = JSON.parse(jm[0]); } catch { pushAiMsg(convId, '格式有误，请再试一次～'); return; } }
      else { pushAiMsg(convId, '格式有误，请再试一次～'); return; }
    }
    if (!parsed.entries || parsed.entries.length === 0) { pushAiMsg(convId, '⚠️ AI 返回的世界书条目为空，请重新描述需求。'); return; }
    pushSystemMsg(convId, '*💾 正在写入世界书...*');
    await new Promise((r) => setTimeout(r, 400));
    const rs = await loadWorldbookStoreAsync();
    const tName = parsed.targetWorldbookName || '新世界书';
    const existWb = rs.worldbooks.find((wb) => wb.name === tName);
    const newEntries: WorldbookEntry[] = parsed.entries.map((e, idx) => ({id: `wbe-${Date.now()}-${idx}`, title: e.title || `条目${idx + 1}`, keys: e.keys || [], content: e.content || '', enabled: true, triggerMode: (e.triggerMode === 'constant' ? 'constant' : 'keyword') as 'keyword' | 'constant', appScope: 'all' as const, order: idx, position: 'after_char' as const}));
    if (existWb) {
      await saveWorldbookStore({...rs, worldbooks: rs.worldbooks.map((wb) => wb.id === existWb.id ? {...wb, entries: [...wb.entries, ...newEntries], updatedAt: Date.now()} : wb)});
    } else {
      const nwb: WorldbookItem = {id: `wb-${Date.now()}`, name: tName, description: parsed.summary || '', groupId: null, enabled: true, entries: newEntries, updatedAt: Date.now()};
      await saveWorldbookStore({...rs, worldbooks: [...rs.worldbooks, nwb]});
    }
    const eTitles = parsed.entries.map((e) => `「${e.title}」`).join('、');
    pushAiMsg(convId, `✅ 世界书${existWb ? '已更新' : '已创建'}！\n\n📖 ${existWb ? `更新了「${tName}」` : `新建世界书「${tName}」`}\n📝 ${parsed.entries.length} 个条目：${eTitles}\n\n${parsed.summary || ''}\n\n💡 可在「世界书」应用中查看和编辑完整内容。`);
  };

  const handleAcceptRedPacket = (messageId: string, rawText: string) => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        const updatedMsgs = c.messages.map((m) => {
          if (m.id !== messageId || !m.text) return m;
          const nextText = m.text.replace(rawText, (match) => {
            if (match.endsWith(':]') || match.endsWith(':已被接受]')) return match;
            return match.slice(0, -1) + ':已被接受]';
          });
          return {...m, text: nextText};
        });
        saveConvMessagesForId(c.id, updatedMsgs);
        return {
          ...c,
          messages: updatedMsgs,
        };
      });
      saveAddedFriends(next);
      return next;
    });
    showToast('已领取红包');
  };

  const handleAddSystemTip = (tipText: string) => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        const nextMsgs = [
          ...c.messages,
          {
            id: `m-${Date.now()}`,
            sender: 'system' as const,
            text: tipText,
            time: '刚刚',
            timestamp: Date.now(),
          },
        ];
        saveConvMessagesForId(c.id, nextMsgs);
        return {
          ...c,
          time: '刚刚',
          previewText: tipText,
          previewHeartColor: undefined,
          messages: nextMsgs,
        };
      });
      saveAddedFriends(next);
      return next;
    });
  };

  const handleHideTimestamp = (messageId: string) => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        const nextMsgs = c.messages.map((m) =>
          m.id === messageId ? {...m, hideTimestamp: true} : m,
        );
        saveConvMessagesForId(c.id, nextMsgs);
        return {
          ...c,
          messages: nextMsgs,
        };
      });
      saveAddedFriends(next);
      return next;
    });
    showToast('已删除时间戳');
  };

  const handleDeleteMessage = (messageId: string, bubbleText?: string) => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        let remaining: ChatMessage[];
        if (bubbleText) {
          // If specific bubble was targeted, remove only that quoted part
          remaining = c.messages
            .map((m) => {
              if (m.id !== messageId || !m.text) return m;
              const nextText = removeBubbleFromMessage(m.text, bubbleText);
              return nextText ? {...m, text: nextText} : null;
            })
            .filter((m): m is ChatMessage => m !== null);
        } else {
          remaining = c.messages.filter((m) => m.id !== messageId);
        }
        const lastMsg = remaining[remaining.length - 1];
        saveConvMessagesForId(c.id, remaining);
        return {
          ...c,
          messages: remaining,
          previewText: lastMsg?.text ?? (lastMsg?.magicCard ? `[魔法卡] ${lastMsg.magicCard.title}` : ''),
          previewHeartColor: lastMsg?.heartColor,
          time: lastMsg?.time ?? '',
        };
      });
      saveAddedFriends(next);
      return next;
    });
    showToast('已删除');
  };

  const handleBatchDeleteMessages = (items: Array<{msgId: string; text?: string}>) => {
    if (!selectedId || items.length === 0) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        let remaining = [...c.messages];
        for (const item of items) {
          if (item.text) {
            remaining = remaining
              .map((m) => {
                if (m.id !== item.msgId || !m.text) return m;
                const nextText = removeBubbleFromMessage(m.text, item.text!);
                return nextText ? {...m, text: nextText} : null;
              })
              .filter((m): m is ChatMessage => m !== null);
          } else {
            remaining = remaining.filter((m) => m.id !== item.msgId);
          }
        }
        const lastMsg = remaining[remaining.length - 1];
        saveConvMessagesForId(c.id, remaining);
        return {
          ...c,
          messages: remaining,
          previewText: lastMsg?.text ?? (lastMsg?.magicCard ? `[魔法卡] ${lastMsg.magicCard.title}` : ''),
          previewHeartColor: lastMsg?.heartColor,
          time: lastMsg?.time ?? '',
        };
      });
      saveAddedFriends(next);
      return next;
    });
    showToast(`已删除 ${items.length} 条`);
  };

  const handleEditBubble = (messageId: string, oldText: string, newText: string) => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        const nextMsgs = c.messages.map((m) => {
          if (m.id !== messageId || !m.text) return m;
          let updated = m.text;
          const escaped = oldText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const wrapRegex = new RegExp(
            `(\u201c)${escaped}(\u201d)|("${escaped}")|\u300c${escaped}\u300d`,
          );
          if (wrapRegex.test(updated)) {
            updated = updated.replace(wrapRegex, (match, lq, rq) => {
              if (lq && rq) return `${lq}${newText}${rq}`;
              if (match.startsWith('"')) return `"${newText}"`;
              return `\u300c${newText}\u300d`;
            });
          } else {
            updated = updated.replace(oldText, newText);
          }
          return {...m, text: updated};
        });
        saveConvMessagesForId(c.id, nextMsgs);
        return {...c, messages: nextMsgs};
      });
      saveAddedFriends(next);
      return next;
    });
    showToast('已编辑');
  };

  const handleSendHeart = () => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        const nextMsgs = [
          ...c.messages,
          {
            id: `m-${Date.now()}`,
            sender: 'me' as const,
            heartColor: '#e56862',
            time: '刚刚',
            timestamp: Date.now(),
          },
        ];
        saveConvMessagesForId(c.id, nextMsgs);
        return {
          ...c,
          time: '刚刚',
          previewText: undefined,
          previewHeartColor: '#e56862',
          messages: nextMsgs,
        };
      });
      saveAddedFriends(next);
      return next;
    });
  };

  const handleSendMagicCard = (card: MagicCardPayload) => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) => {
        if (c.id !== selectedId) return c;
        const nextMsgs = [
          ...c.messages,
          {
            id: `m-${Date.now()}`,
            sender: 'me' as const,
            magicCard: card,
            time: '刚刚',
          },
        ];
        saveConvMessagesForId(c.id, nextMsgs);
        return {
          ...c,
          time: '刚刚',
          previewText: `[魔法卡] ${card.title}`,
          previewHeartColor: undefined,
          activeMagic: {
            id: card.id,
            title: card.title,
            description: card.description,
            remainingTurns: card.turns,
          },
          messages: nextMsgs,
        };
      });
      saveAddedFriends(next);
      return next;
    });
    showToast(`已施加「${card.title}」`);
  };

  const handleDismissMagic = () => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) =>
        c.id === selectedId ? {...c, activeMagic: null} : c,
      );
      saveAddedFriends(next);
      return next;
    });
    showToast('已解除魔法');
  };

  const handleConfirmAddFriend = (char: StoredArchiveChar) => {
    if (isFriendAlreadyAdded(char.id)) {
      setFriendConfirmTarget(null);
      setShowNewModal(false);
      setFriendSearchId('');
      setTab('contacts');
      showToast('该好友已在联系人中');
      return;
    }

    const displayName =
      char.wechatName?.trim() || char.name?.trim() || '未命名好友';
    const newItem: Conversation = {
      id: `friend-${char.id}`,
      linkedCharId: char.id,
      wechatId: char.wechatId,
      name: displayName,
      avatar: char.avatar || '',
      time: '刚刚',
      previewText: '以上是打招呼的内容',
      messages: [
        {
          id: `m-${Date.now()}`,
          sender: 'them',
          text: '我们已经是好友了，现在可以开始聊天了。',
          time: '刚刚',
        },
      ],
    };

    setConversations((prev) => {
      const next = [newItem, ...prev];
      saveConvMessagesForId(newItem.id, newItem.messages);
      saveAddedFriends(next);
      return next;
    });
    setFriendConfirmTarget(null);
    setFriendSearchId('');
    setShowNewModal(false);
    setTab('contacts');
    showToast(`已添加「${displayName}」`);
  };

  const renderAvatar = (avatar: string, name: string, sizeClass: string) =>
    avatar ? (
      <img
        src={avatar}
        alt={name}
        className={`${sizeClass} shrink-0 rounded-full bg-[#f2f2f4] object-cover`}
        referrerPolicy="no-referrer"
      />
    ) : (
      <div
        className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-[#ececef] text-[#6e6e73]`}
      >
        <User className="h-[46%] w-[46%]" strokeWidth={1.8} />
      </div>
    );

  // Wallet / 余额管理 page
  if (showWalletPage) {
    return (
      <WalletPage
        wallet={wallet}
        onUpdateWallet={setWallet}
        onBack={() => setShowWalletPage(false)}
      />
    );
  }

  // User profile detail / edit page
  if (showUserProfilePage) {
    return (
      <UserProfilePage
        initialProfile={userProfile}
        onBack={() => setShowUserProfilePage(false)}
        onSaved={(saved) => {
          setUserProfile(saved);
          setShowUserProfilePage(false);
          showToast('已保存');
        }}
      />
    );
  }

  // Xiaoyou standalone archive editor
  if (showXiaoyouEditor) {
    return (
      <CharacterEditor
        initialData={xiaoyouArchive}
        onCancel={() => setShowXiaoyouEditor(false)}
        onSave={(saved) => {
          const nextData: CharacterEditorData = {
            ...saved,
            id: 'xiaoyou',
            updatedAt: formatTodayDate(),
          };
          setXiaoyouArchive(nextData);
          saveXiaoyouArchive(nextData);
          setShowXiaoyouEditor(false);
          showToast('已保存小柚档案');
        }}
      />
    );
  }

  // Chat settings sub-page (opened from top-right three-dot button)
  if (selectedConversation && showChatSettings) {
    const activeSettings = chatSettingsMap[selectedConversation.id] || {};
    return (
      <ChatSettingsPage
        contactName={selectedConversation.name}
        contactAvatar={selectedConversation.avatar}
        wechatId={selectedConversation.wechatId}
        signature={selectedConversation.signature}
        settings={activeSettings}
        onBack={() => setShowChatSettings(false)}
        onUpdateSettings={(patch) => {
          setChatSettingsMap((prev) => {
            const next = {
              ...prev,
              [selectedConversation.id]: {
                ...prev[selectedConversation.id],
                ...patch,
              },
            };
            saveAllChatSettings(next);
            return next;
          });
        }}
        onClearMessages={() => {
          setConversations((prev) => {
            const next = prev.map((c) =>
              c.id === selectedConversation.id
                ? {
                    ...c,
                    previewText: '',
                    previewHeartColor: undefined,
                    messages: [],
                  }
                : c,
            );
            saveConvMessagesForId(selectedConversation.id, []);
            saveAddedFriends(next);
            return next;
          });
          setShowChatSettings(false);
          showToast('已清空聊天记录');
        }}
        onDeleteFriend={
          selectedConversation.linkedCharId
            ? () => {
                const targetId = selectedConversation.id;
                setConversations((prev) => {
                  const next = prev.filter((c) => c.id !== targetId);
                  saveAddedFriends(next);
                  return next;
                });
                void removeConvMessages(targetId);
                setChatSettingsMap((prev) => {
                  const next = {...prev};
                  delete next[targetId];
                  saveAllChatSettings(next);
                  return next;
                });
                setShowChatSettings(false);
                setSelectedId(null);
                showToast('删除成功');
              }
            : undefined
        }
      />
    );
  }

  // Detail conversation view (styled after IMG_6161)
  if (selectedConversation) {
    const activeSettings = chatSettingsMap[selectedConversation.id] || {};
    return (
      <>
        <ChatConversationView
          contactId={selectedConversation.id}
          contactName={selectedConversation.displayName}
          contactAvatar={selectedConversation.avatar}
          contactStatus={selectedConversation.statusText}
          myAvatar={userProfile?.avatar}
          messages={selectedConversation.messages}
          settings={activeSettings}
          draft={draft}
          activeMagic={selectedConversation.activeMagic ?? null}
          promptPreviewBlocks={promptPreviewBlocks}
          apiStore={chatApiStore}
          onApiStoreChange={(next) => { setChatApiStore(next); void saveApiConfigStore(next); }}
          onDraftChange={setDraft}
          onSendMessage={handleSendMessage}
          onSendImage={handleSendImage}
          onDeleteMessage={handleDeleteMessage}
          onBatchDeleteMessages={handleBatchDeleteMessages}
          onEditBubble={handleEditBubble}
          onHideTimestamp={handleHideTimestamp}
          onAddSystemTip={handleAddSystemTip}
          onAcceptRedPacket={handleAcceptRedPacket}
          onTriggerAi={handleTriggerAiReply}
          onReroll={handleReroll}
          isAiGenerating={isAiGenerating}
          onSendHeart={handleSendHeart}
          onSendMagicCard={handleSendMagicCard}
          onDismissMagic={handleDismissMagic}
          onUpdateSettings={(patch) => {
            setChatSettingsMap((prev) => {
              const next = {
                ...prev,
                [selectedConversation.id]: {
                  ...prev[selectedConversation.id],
                  ...patch,
                },
              };
              saveAllChatSettings(next);
              return next;
            });
          }}
          onBack={() => {
            setShowChatSettings(false);
            setSelectedId(null);
          }}
          onOpenSettings={() => setShowChatSettings(true)}
          onAvatarClick={
            selectedConversation.id === 'xiaoyou'
              ? () => setShowXiaoyouEditor(true)
              : undefined
          }
        />
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="animate-os-fade-in pointer-events-none absolute left-1/2 top-[76px] z-50 -translate-x-1/2"
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1f2024]/90 px-4 py-2 text-[calc(13px*var(--os-font-scale,1))] font-medium text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] backdrop-blur-md">
              <Check className="h-[14px] w-[14px] text-[#4ade80]" strokeWidth={2.5} />
              <span>{toastMsg}</span>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col bg-[#f3f3f4] text-[#1c1c1e]">
      {/* Top Bar Buttons */}
      <div className="flex items-center justify-between px-4 pt-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="返回主屏幕"
          className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition hover:bg-[#fafafa] active:scale-95"
        >
          <ChevronLeft className="h-[21px] w-[21px]" strokeWidth={2.2} />
        </button>

        <button
          type="button"
          onClick={() => {
            setFriendSearchId('');
            setFriendConfirmTarget(null);
            setShowNewModal(true);
          }}
          aria-label="添加好友"
          className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition hover:bg-[#fafafa] active:scale-95"
        >
          <Plus className="h-[20px] w-[20px]" strokeWidth={2.2} />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-28 pt-4">
        {tab === 'messages' && (
          <>
            <h1 className="px-0.5 text-[calc(32px*var(--os-font-scale,1))] font-bold leading-[1.15] tracking-tight text-[#1a1a1a]">
              消息
            </h1>
            <p className="mt-1 px-0.5 text-[calc(13.5px*var(--os-font-scale,1))] font-normal text-[#8a8a8f]">
              暂无未读
            </p>

            {/* Search Bar */}
            <div className="mt-4 flex h-[44px] items-center gap-2.5 rounded-full bg-white px-4 shadow-[0_1px_5px_rgba(0,0,0,0.03)]">
              <Search
                className="h-[17px] w-[17px] shrink-0 text-[#8a8a8f]"
                strokeWidth={2}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索聊天记录"
                aria-label="搜索聊天记录"
                className="w-full bg-transparent text-[calc(14.5px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#8a8a8f] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="清空搜索"
                  className="text-[#a1a1a6] hover:text-[#6e6e73]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Conversations Card */}
            <div className="mt-4 overflow-hidden rounded-[26px] bg-white shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
              {filteredConversations.length > 0 ? (
                filteredConversations.map((conv, index) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className="flex w-full items-center gap-3.5 px-4 py-[14px] text-left transition hover:bg-[#f9f9fa] active:bg-[#f2f2f4]"
                  >
                    {renderAvatar(conv.avatar, conv.name, 'h-[50px] w-[50px]')}
                    <div
                      className={`flex min-w-0 flex-1 flex-col justify-center ${
                        index < filteredConversations.length - 1
                          ? 'border-b border-[#f0f0f2] pb-[14px] -mb-[14px]'
                          : ''
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                          {conv.displayName}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-[calc(12.5px*var(--os-font-scale,1))] text-[#8e8e93] tabular-nums">
                          {conv.muted && (
                            <BellOff
                              className="h-[12px] w-[12px] text-[#a1a1a6]"
                              aria-label="已免打扰"
                            />
                          )}
                          <span>{conv.time}</span>
                        </span>
                      </div>
                      <div className="mt-1 flex items-center">
                        {conv.previewHeartColor ? (
                          <HeartIcon color={conv.previewHeartColor} />
                        ) : (
                          <span className="truncate text-[calc(13.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                            {conv.previewText || conv.signature || ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <div className="px-4 py-10 text-center text-[calc(13.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                  没有找到相关聊天记录
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'contacts' && (
          <>
            <h1 className="px-0.5 text-[calc(32px*var(--os-font-scale,1))] font-bold leading-[1.15] tracking-tight text-[#1a1a1a]">
              联系人
            </h1>
            <p className="mt-1 px-0.5 text-[calc(13.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
              {resolvedConversations.length} 位联系人
            </p>
            <div className="mt-4 overflow-hidden rounded-[26px] bg-white shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
              {resolvedConversations.map((conv, index) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-[#f9f9fa] active:bg-[#f2f2f4]"
                >
                  {renderAvatar(conv.avatar, conv.name, 'h-[46px] w-[46px]')}
                  <div
                    className={`flex min-w-0 flex-1 flex-col justify-center ${
                      index < resolvedConversations.length - 1
                        ? 'border-b border-[#f0f0f2] py-3 -my-3'
                        : ''
                    }`}
                  >
                    <span className="truncate text-[calc(16px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                      {conv.displayName}
                    </span>
                    {(conv.wechatId || conv.signature) && (
                      <span className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                        {conv.wechatId
                          ? `微信号：${conv.wechatId}`
                          : `个性签名：${conv.signature}`}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'moments' && (
          <>
            <h1 className="px-0.5 text-[calc(32px*var(--os-font-scale,1))] font-bold leading-[1.15] tracking-tight text-[#1a1a1a]">
              动态
            </h1>
            <p className="mt-1 px-0.5 text-[calc(13.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
              暂无动态
            </p>
            <div className="mt-4 rounded-[26px] bg-white px-6 py-12 text-center text-[calc(13.5px*var(--os-font-scale,1))] text-[#8a8a8f] shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
              动态功能占位
            </div>
          </>
        )}

        {tab === 'profile' && (
          <>
            <h1 className="px-0.5 text-[calc(32px*var(--os-font-scale,1))] font-bold leading-[1.15] tracking-tight text-[#1a1a1a]">
              主页
            </h1>
            <button
              type="button"
              onClick={() => {
                setUserProfile((prev) => loadActiveUserProfile() ?? prev);
                setShowUserProfilePage(true);
              }}
              className="mt-4 flex w-full items-center gap-4 rounded-[26px] bg-white p-5 text-left shadow-[0_2px_14px_rgba(0,0,0,0.03)] transition hover:bg-[#fafafa] active:scale-[0.99]"
            >
              <div className="flex h-[56px] w-[56px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#fce7ef] text-[#b46982]">
                {userProfile?.avatar ? (
                  <img
                    src={userProfile.avatar}
                    alt={userProfile.nickname || userProfile.name || '我'}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <CircleUser className="h-7 w-7" strokeWidth={1.7} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                  {userProfile?.nickname || userProfile?.name || '我'}
                </div>
                <div className="mt-0.5 truncate text-[calc(13px*var(--os-font-scale,1))] text-[#8a8a8f]">
                  {userProfile?.wechatId
                    ? `微信号：${userProfile.wechatId}`
                    : userProfile?.signature || '点击查看或编辑用户信息'}
                </div>
              </div>
              <ChevronRight
                className="h-[18px] w-[18px] shrink-0 text-[#c7c7cc]"
                strokeWidth={2.2}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setWallet(loadWalletState());
                setShowWalletPage(true);
              }}
              className="mt-3.5 flex w-full items-center justify-between gap-3 rounded-[26px] bg-white px-5 py-4 text-left shadow-[0_2px_14px_rgba(0,0,0,0.03)] transition hover:bg-[#fafafa] active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#eaf2ff] text-[#2d6fe8]">
                  <Wallet className="h-[20px] w-[20px]" strokeWidth={1.9} />
                </div>
                <span className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                  余额管理
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] tabular-nums">
                  {formatCurrency(wallet.balance)}
                </span>
                <ChevronRight
                  className="h-[18px] w-[18px] text-[#c7c7cc]"
                  strokeWidth={2.2}
                />
              </div>
            </button>
          </>
        )}
      </div>

      {/* Floating Bottom Navigation Pill */}
      <nav
        aria-label="聊天应用导航"
        className="absolute bottom-[22px] left-1/2 grid w-[calc(100%-64px)] max-w-[300px] -translate-x-1/2 grid-cols-4 items-center rounded-full bg-white/95 p-[5px] shadow-[0_8px_28px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.025)] backdrop-blur-md"
      >
        {(
          [
            {id: 'messages', label: '消息', Icon: MessageSquare},
            {id: 'contacts', label: '联系人', Icon: User},
            {id: 'moments', label: '动态', Icon: ImageIcon},
            {id: 'profile', label: '主页', Icon: CircleUser},
          ] as const
        ).map(({id, label, Icon}) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-[3px] rounded-full py-[8px] transition ${
                active ? 'bg-[#f2f2f4] text-[#1c1c1e]' : 'text-[#8a8a8f]'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.1 : 1.7} />
              <span
                className={`text-[calc(10.5px*var(--os-font-scale,1))] leading-none ${
                  active ? 'font-semibold' : 'font-normal'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Add Friend Search Modal (by WeChat ID) */}
      {showNewModal && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/25 p-5 backdrop-blur-[2px]"
          onClick={() => {
            setShowNewModal(false);
            setFriendConfirmTarget(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex max-h-[80%] w-full max-w-[310px] flex-col overflow-hidden rounded-[24px] bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(16.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                {friendConfirmTarget ? '确认添加好友' : '添加好友'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowNewModal(false);
                  setFriendConfirmTarget(null);
                }}
                aria-label="关闭"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#8a8a8f] transition hover:bg-[#f3f3f4] hover:text-[#1c1c1e]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {friendConfirmTarget ? (
              <div className="mt-4 flex flex-col items-center text-center">
                {renderAvatar(
                  friendConfirmTarget.avatar || '',
                  friendConfirmTarget.wechatName ||
                    friendConfirmTarget.name ||
                    '好友',
                  'h-[64px] w-[64px]',
                )}
                <div className="mt-3 text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                  {friendConfirmTarget.wechatName?.trim() ||
                    friendConfirmTarget.name?.trim() ||
                    '未命名'}
                </div>
                {friendConfirmTarget.wechatName?.trim() &&
                  friendConfirmTarget.name?.trim() &&
                  friendConfirmTarget.wechatName.trim() !==
                    friendConfirmTarget.name.trim() && (
                    <div className="mt-0.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                      角色名：{friendConfirmTarget.name}
                    </div>
                  )}
                <div className="mt-1 text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f] tabular-nums">
                  微信号：{friendConfirmTarget.wechatId || '未填写'}
                </div>
                <p className="mt-3 text-[calc(13.5px*var(--os-font-scale,1))] text-[#4e5056]">
                  {isFriendAlreadyAdded(friendConfirmTarget.id)
                    ? '该用户已在你的联系人列表中，是否前往查看？'
                    : '是否将该用户添加为好友？添加后将同步绑定微信昵称与头像。'}
                </p>
                <div className="mt-5 flex w-full gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFriendConfirmTarget(null)}
                    className="flex-1 rounded-[14px] bg-[#f3f3f4] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmAddFriend(friendConfirmTarget)}
                    className="flex-1 rounded-[14px] bg-[#1f1f1f] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white active:scale-[0.98]"
                  >
                    {isFriendAlreadyAdded(friendConfirmTarget.id)
                      ? '去查看'
                      : '添加好友'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-3.5 flex h-[42px] items-center gap-2 rounded-[14px] bg-[#f3f3f4] px-3.5">
                  <Search
                    className="h-[16px] w-[16px] shrink-0 text-[#8a8a8f]"
                    strokeWidth={2}
                  />
                  <input
                    type="text"
                    autoFocus
                    value={friendSearchId}
                    onChange={(e) => setFriendSearchId(e.target.value)}
                    placeholder="输入微信号搜索"
                    aria-label="输入微信号搜索"
                    className="w-full bg-transparent text-[calc(14.5px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#8e8e93] focus:outline-none"
                  />
                  {friendSearchId && (
                    <button
                      type="button"
                      onClick={() => setFriendSearchId('')}
                      aria-label="清空微信号"
                      className="text-[#a1a1a6] hover:text-[#6e6e73]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="no-scrollbar mt-3 max-h-[240px] overflow-y-auto overscroll-contain">
                  {!friendSearchId.trim() ? (
                    <div className="py-6 text-center text-[calc(13px*var(--os-font-scale,1))] text-[#8a8a8f]">
                      请输入角色卷宗中填写的微信号
                    </div>
                  ) : friendSearchResults.length === 0 ? (
                    <div className="py-6 text-center text-[calc(13px*var(--os-font-scale,1))] text-[#8a8a8f]">
                      未找到微信号「{friendSearchId.trim()}」
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {friendSearchResults.map((char) => {
                        const displayName =
                          char.wechatName?.trim() ||
                          char.name?.trim() ||
                          '未命名';
                        const added = isFriendAlreadyAdded(char.id);
                        return (
                          <button
                            key={char.id}
                            type="button"
                            onClick={() => setFriendConfirmTarget(char)}
                            className="flex w-full items-center gap-3 rounded-[16px] bg-[#f7f7f9] px-3 py-2.5 text-left transition hover:bg-[#efeff2] active:scale-[0.99]"
                          >
                            {renderAvatar(
                              char.avatar || '',
                              displayName,
                              'h-[44px] w-[44px]',
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                                {displayName}
                              </div>
                              <div className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f] tabular-nums">
                                微信号：{char.wechatId}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[calc(11.5px*var(--os-font-scale,1))] font-semibold ${
                                added
                                  ? 'bg-[#e5e5ea] text-[#6e6e73]'
                                  : 'bg-[#1f1f1f] text-white'
                              }`}
                            >
                              {added ? '已添加' : '添加'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {/* Save Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="animate-os-fade-in pointer-events-none absolute left-1/2 top-[76px] z-50 -translate-x-1/2"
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
