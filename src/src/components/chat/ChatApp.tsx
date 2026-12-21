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
import {loadWorldsAsync, loadWorldsSync} from '../../utils/archiveStorage';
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
  tags?: string[];
  personality?: string;
  persona?: string;
  briefPersona?: string;
  customSettings?: string;
}

interface StoredArchiveWorld {
  id: string;
  name: string;
  characters: StoredArchiveChar[];
}

const WECHAT_FRIENDS_KEY = 'mini-phone-wechat-friends-v1';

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

function loadSavedAddedFriends(): Conversation[] {
  try {
    const raw = window.localStorage.getItem(WECHAT_FRIENDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Conversation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAddedFriends(conversations: Conversation[]): void {
  try {
    const addedOnly = conversations
      .filter((c) => Boolean(c.linkedCharId))
      .map((c) => ({
        ...c,
        avatar:
          c.avatar && !c.avatar.startsWith('data:') ? c.avatar : '',
      }));
    window.localStorage.setItem(WECHAT_FRIENDS_KEY, JSON.stringify(addedOnly));
  } catch {
    // Ignore storage errors
  }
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
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadActiveUserProfileAsync().then((loaded) => {
      if (!cancelled && loaded) {
        setUserProfile(loaded);
      }
    });
    void loadWorldsAsync<StoredArchiveWorld>().then((worlds) => {
      if (!cancelled) {
        setArchiveChars(extractCharsFromWorlds(worlds));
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

  const resolvedConversations = useMemo(
    () =>
      conversations.map((conv) => {
        const meta = chatSettingsMap[conv.id];
        const linked = conv.linkedCharId
          ? archiveCharById.get(conv.linkedCharId)
          : undefined;
        const baseName = linked
          ? linked.wechatName?.trim() || linked.name?.trim() || conv.name
          : conv.name;
        const boundAvatar = linked ? linked.avatar ?? conv.avatar : conv.avatar;
        const resolvedSignature =
          conv.signature ||
          (linked?.bio && linked.bio !== '暂未填写人设简介'
            ? linked.bio
            : undefined);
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

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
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
        return {
          ...c,
          time: '刚刚',
          previewText: text,
          previewHeartColor: undefined,
          activeMagic: nextMagic,
          messages: [
            ...c.messages,
            {
              id: `m-${Date.now()}`,
              sender: 'me' as const,
              text,
              time: '刚刚',
            },
          ],
        };
      });
      saveAddedFriends(next);
      return next;
    });
    setDraft('');
  };

  const handleSendHeart = () => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) =>
        c.id === selectedId
          ? {
              ...c,
              time: '刚刚',
              previewText: undefined,
              previewHeartColor: '#e56862',
              messages: [
                ...c.messages,
                {
                  id: `m-${Date.now()}`,
                  sender: 'me' as const,
                  heartColor: '#e56862',
                  time: '刚刚',
                },
              ],
            }
          : c,
      );
      saveAddedFriends(next);
      return next;
    });
  };

  const handleSendMagicCard = (card: MagicCardPayload) => {
    if (!selectedId) return;
    setConversations((prev) => {
      const next = prev.map((c) =>
        c.id === selectedId
          ? {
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
              messages: [
                ...c.messages,
                {
                  id: `m-${Date.now()}`,
                  sender: 'me' as const,
                  magicCard: card,
                  time: '刚刚',
                },
              ],
            }
          : c,
      );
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
          contactName={selectedConversation.displayName}
          contactAvatar={selectedConversation.avatar}
          contactStatus={selectedConversation.statusText}
          myAvatar={userProfile?.avatar}
          messages={selectedConversation.messages}
          settings={activeSettings}
          draft={draft}
          activeMagic={selectedConversation.activeMagic ?? null}
          onDraftChange={setDraft}
          onSendMessage={handleSendMessage}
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
      <div className="flex items-center justify-between px-4 pt-9 sm:pt-11">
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
                            {conv.previewText}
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
