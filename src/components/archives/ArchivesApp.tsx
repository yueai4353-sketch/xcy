import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronsUpDown,
  Download,
  Link2,
  Pencil,
  Plus,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {ArchivePolaroidCard} from './ArchivePolaroidCard';
import {
  CardSize,
  CharacterEditor,
  CharacterEditorData,
  formatTodayDate,
  FormatSelectModal,
  generateCharCodeId,
  generateWechatNumber,
  PhotoRatio,
} from './CharacterEditor';
import {
  compressImageFile,
  loadPendingPlaceCharAsync,
  loadPendingPlaceCharSync,
  loadUserProfileAsync,
  loadWorldsAsync,
  loadWorldsSync,
  savePendingPlaceChar,
  saveUserProfileStorage,
  saveWorldsStorage,
} from '../../utils/archiveStorage';

interface ArchivesAppProps {
  onClose: () => void;
}

type CharacterKind = 'character' | 'npc' | 'user';

interface ArchiveCharacter {
  id: string;
  name: string;
  kind: CharacterKind;
  role: string;
  bio: string;
  createdAt: number;
  avatar?: string;
  gender?: string;
  age?: string;
  occupation?: string;
  customSettings?: string;
  wechatId?: string;
  wechatName?: string;
  nickname?: string;
  signature?: string;
  phone?: string;
  codeId?: string;
  updatedAt?: string;
  tags?: string[];
  timezone?: string;
  photoRatio?: PhotoRatio;
  cardSize?: CardSize;
  personality?: string;
  persona?: string;
  briefPersona?: string;
  posX?: number;
  posY?: number;
  rotation?: number;
}

interface ArchiveWorld {
  id: string;
  name: string;
  description?: string;
  characters: ArchiveCharacter[];
}

const DEFAULT_WORLDS: ArchiveWorld[] = [
  {
    id: 'default-world',
    name: '默认世界',
    characters: [],
  },
];

const EmptyDocumentIcon: React.FC = () => (
  <svg
    viewBox="0 0 48 56"
    fill="none"
    className="h-[52px] w-[44px] text-[#9b9ca2]"
    aria-hidden="true"
  >
    <path
      d="M11 4H29.5L40 14.5V48C40 50.2091 38.2091 52 36 52H11C8.79086 52 7 50.2091 7 48V8C7 5.79086 8.79086 4 11 4Z"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    <path
      d="M29 4V14.5C29 15.0523 29.4477 15.5 30 15.5H40"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="23.5" cy="31" r="6" stroke="currentColor" strokeWidth="3.2" />
  </svg>
);

export const ArchivesApp: React.FC<ArchivesAppProps> = ({onClose}) => {
  const [worlds, setWorlds] = useState<ArchiveWorld[]>(
    () => loadWorldsSync<ArchiveWorld>() ?? DEFAULT_WORLDS,
  );

  const [activeWorldId, setActiveWorldId] = useState<string>(
    () => worlds[0]?.id ?? 'default-world',
  );
  const [isEditing, setIsEditing] = useState(false);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState<CharacterKind | null>(
    null,
  );
  const [charName, setCharName] = useState('');
  const [charRole, setCharRole] = useState('');
  const [charBio, setCharBio] = useState('');

  const [showNewWorldModal, setShowNewWorldModal] = useState(false);
  const [newWorldName, setNewWorldName] = useState('');

  const [renameTargetId, setRenameTargetId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const [showCaseFileModal, setShowCaseFileModal] = useState(false);
  const [caseFileWorldId, setCaseFileWorldId] = useState<string | null>(null);
  const [caseFileDesc, setCaseFileDesc] = useState('');

  // Format selector (图一) -> Character archive editor (图二 & 图三)
  const [showFormatModal, setShowFormatModal] = useState(false);
  const [editorInitialData, setEditorInitialData] =
    useState<CharacterEditorData | null>(null);

  // Canvas placement mode after saving a new character (persisted across refresh)
  const [pendingPlaceChar, setPendingPlaceChar] =
    useState<ArchiveCharacter | null>(() =>
      loadPendingPlaceCharSync<ArchiveCharacter>(),
    );
  const [zOrderIds, setZOrderIds] = useState<string[]>([]);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const hasMutatedWorldsRef = useRef(false);
  const hasMutatedPendingRef = useRef(false);

  // Edit tracking, delete confirmation & toast feedback
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingNpcId, setEditingNpcId] = useState<string | null>(null);
  const [deleteConfirmTarget, setDeleteConfirmTarget] =
    useState<ArchiveCharacter | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // User identity bottom sheets (图一: 添加用户身份 -> 图二: 创建新用户信息)
  const [userSheetMode, setUserSheetMode] = useState<'menu' | 'create' | null>(
    null,
  );
  const [userAvatar, setUserAvatar] = useState<string>('');
  const [userAvatarUrl, setUserAvatarUrl] = useState('');
  const [userName, setUserName] = useState('新身份');
  const [userGender, setUserGender] = useState('保密');
  const [userAge, setUserAge] = useState('');
  const [userOccupation, setUserOccupation] = useState('');
  const [userWechatId, setUserWechatId] = useState('');
  const [userNickname, setUserNickname] = useState('');
  const [userSignature, setUserSignature] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userBio, setUserBio] = useState('');
  const [userCustomSettings, setUserCustomSettings] = useState('');
  const [userImportNotice, setUserImportNotice] = useState('');
  const userAvatarInputRef = useRef<HTMLInputElement | null>(null);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const worldsRef = useRef<ArchiveWorld[]>(worlds);
  worldsRef.current = worlds;

  // Hydrate full archive state from IndexedDB on mount so data survives
  // page refreshes even when avatars exceed localStorage quota.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [idbWorlds, idbPending] = await Promise.all([
        loadWorldsAsync<ArchiveWorld>(),
        loadPendingPlaceCharAsync<ArchiveCharacter>(),
      ]);
      if (cancelled) return;
      if (idbWorlds && !hasMutatedWorldsRef.current) {
        worldsRef.current = idbWorlds;
        setWorlds(idbWorlds);
        setActiveWorldId((prev) =>
          idbWorlds.some((w) => w.id === prev) ? prev : idbWorlds[0].id,
        );
      }
      if (idbPending && !hasMutatedPendingRef.current) {
        setPendingPlaceChar(idbPending);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistWorlds = (next: ArchiveWorld[]) => {
    void saveWorldsStorage(next).then((ok) => {
      if (!ok) {
        showToast('保存失败，存储空间可能已满');
      }
    });
  };

  const updateWorlds = (
    updater: (prev: ArchiveWorld[]) => ArchiveWorld[],
  ) => {
    hasMutatedWorldsRef.current = true;
    const next = updater(worldsRef.current);
    worldsRef.current = next;
    setWorlds(next);
    persistWorlds(next);
  };

  const setPendingAndPersist = (char: ArchiveCharacter | null) => {
    hasMutatedPendingRef.current = true;
    setPendingPlaceChar(char);
    void savePendingPlaceChar(char);
  };

  useEffect(() => {
    if (!pendingPlaceChar) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingAndPersist(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingPlaceChar]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  const activeWorld = useMemo(
    () => worlds.find((w) => w.id === activeWorldId) ?? worlds[0],
    [worlds, activeWorldId],
  );

  const handleCreateWorld = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newWorldName.trim();
    if (!trimmed) return;
    const nextWorld: ArchiveWorld = {
      id: `world-${Date.now()}`,
      name: trimmed,
      characters: [],
    };
    updateWorlds((prev) => [...prev, nextWorld]);
    setActiveWorldId(nextWorld.id);
    setNewWorldName('');
    setShowNewWorldModal(false);
  };

  const handleStartRename = (world: ArchiveWorld) => {
    setRenameTargetId(world.id);
    setRenameValue(world.name);
  };

  const handleConfirmRename = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed || !renameTargetId) return;
    updateWorlds((prev) =>
      prev.map((w) => (w.id === renameTargetId ? {...w, name: trimmed} : w)),
    );
    setRenameTargetId(null);
    setRenameValue('');
  };

  const handleCreateCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    const name = charName.trim();
    if (!name || !showCreateModal || !activeWorld) return;

    if (editingNpcId) {
      updateWorlds((prev) =>
        prev.map((w) =>
          w.id === activeWorld.id
            ? {
                ...w,
                characters: w.characters.map((c) =>
                  c.id === editingNpcId
                    ? {
                        ...c,
                        name,
                        role: charRole.trim() || '配角',
                        bio: charBio.trim() || '暂未填写人设简介',
                      }
                    : c,
                ),
              }
            : w,
        ),
      );
      setEditingNpcId(null);
    } else {
      const newChar: ArchiveCharacter = {
        id: `char-${Date.now()}`,
        name,
        kind: showCreateModal,
        role:
          charRole.trim() || (showCreateModal === 'npc' ? '配角' : '主要角色'),
        bio: charBio.trim() || '暂未填写人设简介',
        createdAt: Date.now(),
      };

      updateWorlds((prev) =>
        prev.map((w) =>
          w.id === activeWorld.id
            ? {...w, characters: [newChar, ...w.characters]}
            : w,
        ),
      );
    }

    setCharName('');
    setCharRole('');
    setCharBio('');
    setShowCreateModal(null);
  };

  const handleOpenNpcEditor = (char: ArchiveCharacter) => {
    setEditingNpcId(char.id);
    setCharName(char.name);
    setCharRole(char.role === '配角' ? '' : char.role);
    setCharBio(char.bio === '暂未填写人设简介' ? '' : char.bio);
    setShowCreateModal('npc');
  };

  const handleSelectFormat = (ratio: PhotoRatio) => {
    setShowFormatModal(false);
    setEditorInitialData({
      codeId: generateCharCodeId(),
      name: '',
      wechatName: '',
      avatar: '',
      wechatId: generateWechatNumber(),
      updatedAt: formatTodayDate(),
      tags: [],
      timezone: '系统',
      photoRatio: ratio,
      cardSize: '随机',
      persona: '',
      personality: '',
      briefPersona: '',
      signature: '',
    });
  };

  const handleOpenCharacterEditor = (char: ArchiveCharacter) => {
    setEditorInitialData({
      id: char.id,
      codeId: char.codeId || generateCharCodeId(),
      name: char.name,
      wechatName: char.wechatName || '',
      avatar: char.avatar || '',
      wechatId: char.wechatId || generateWechatNumber(),
      updatedAt: char.updatedAt || formatTodayDate(),
      tags: char.tags || (char.role ? [char.role] : []),
      timezone: char.timezone || '系统',
      photoRatio: char.photoRatio || '1:1',
      cardSize: char.cardSize || '随机',
      persona: char.persona || (char.bio === '暂未填写人设简介' ? '' : char.bio) || '',
      personality: char.personality || '',
      briefPersona: char.briefPersona || '',
      signature: char.signature || '',
    });
  };

  const handleSaveArchiveCharacter = (data: CharacterEditorData) => {
    if (!activeWorld) return;
    const savedChar: ArchiveCharacter = {
      id: data.id || `char-${Date.now()}`,
      codeId: data.codeId,
      name: data.name,
      wechatName: data.wechatName || undefined,
      kind: 'character',
      role: data.tags[0] || '主要角色',
      bio: data.persona || data.briefPersona || '暂未填写人设简介',
      avatar: data.avatar || undefined,
      wechatId: data.wechatId || undefined,
      signature: data.signature || undefined,
      updatedAt: data.updatedAt,
      tags: data.tags,
      timezone: data.timezone,
      photoRatio: data.photoRatio,
      cardSize: data.cardSize,
      personality: data.personality || undefined,
      persona: data.persona || undefined,
      briefPersona: data.briefPersona || undefined,
      createdAt: Date.now(),
    };

    if (data.id) {
      updateWorlds((prev) =>
        prev.map((w) =>
          w.id === activeWorld.id
            ? {
                ...w,
                characters: w.characters.map((c) =>
                  c.id === data.id
                    ? {
                        ...savedChar,
                        createdAt: c.createdAt,
                        posX: c.posX,
                        posY: c.posY,
                        rotation: c.rotation,
                      }
                    : c,
                ),
              }
            : w,
        ),
      );
      setEditorInitialData(null);
    } else {
      // Enter canvas placement mode with wobbling toast prompt (matches IMG_6153)
      // Persist draft so accidental refresh before placing does not lose it.
      setEditorInitialData(null);
      setPendingAndPersist(savedChar);
    }
  };

  const handlePlacePendingChar = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pendingPlaceChar || !activeWorld) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const posX = Math.max(16, Math.min(84, rawX));
    const posY = Math.max(16, Math.min(80, rawY));
    const rotation = Math.round((Math.random() * 8 - 4) * 10) / 10;

    const placed: ArchiveCharacter = {
      ...pendingPlaceChar,
      posX,
      posY,
      rotation,
    };

    updateWorlds((prev) =>
      prev.map((w) =>
        w.id === activeWorld.id
          ? {...w, characters: [placed, ...w.characters]}
          : w,
      ),
    );
    setZOrderIds((prev) => [...prev.filter((id) => id !== placed.id), placed.id]);
    setPendingAndPersist(null);
  };

  const handleUpdateCardPosition = (
    charId: string,
    posX: number,
    posY: number,
  ) => {
    if (!activeWorld) return;
    updateWorlds((prev) =>
      prev.map((w) =>
        w.id === activeWorld.id
          ? {
              ...w,
              characters: w.characters.map((c) =>
                c.id === charId ? {...c, posX, posY} : c,
              ),
            }
          : w,
      ),
    );
  };

  const handleBringCardToFront = (charId: string) => {
    setZOrderIds((prev) => [...prev.filter((id) => id !== charId), charId]);
  };

  const handleConfirmDelete = () => {
    if (!activeWorld || !deleteConfirmTarget) return;
    const targetId = deleteConfirmTarget.id;
    updateWorlds((prev) =>
      prev.map((w) =>
        w.id === activeWorld.id
          ? {
              ...w,
              characters: w.characters.filter((c) => c.id !== targetId),
            }
          : w,
      ),
    );
    setZOrderIds((prev) => prev.filter((id) => id !== targetId));
    setDeleteConfirmTarget(null);
    showToast('删除成功');
  };

  const applyImportJson = (rawText: string) => {
    if (!activeWorld) return;
    setImportError('');
    try {
      const parsed = JSON.parse(rawText) as
        | Partial<ArchiveCharacter>
        | Partial<ArchiveCharacter>[];
      const items = Array.isArray(parsed) ? parsed : [parsed];
      const valid: ArchiveCharacter[] = items
        .filter((item) => item && typeof item.name === 'string' && item.name.trim())
        .map((item, idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          name: String(item.name).trim(),
          kind: item.kind === 'npc' ? 'npc' : 'character',
          role: typeof item.role === 'string' && item.role.trim() ? item.role.trim() : '导入角色',
          bio: typeof item.bio === 'string' && item.bio.trim() ? item.bio.trim() : '暂未填写人设简介',
          createdAt: Date.now() + idx,
        }));

      if (valid.length === 0) {
        setImportError('未识别到有效角色，请确保包含 name 字段');
        return;
      }

      updateWorlds((prev) =>
        prev.map((w) =>
          w.id === activeWorld.id
            ? {...w, characters: [...valid, ...w.characters]}
            : w,
        ),
      );
      setImportText('');
      setShowImportModal(false);
    } catch {
      setImportError('JSON 格式不正确，请检查后再导入');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUserAvatarChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 512, 0.82);
      setUserAvatar(compressed);
    } catch {
      // Ignore invalid image read errors
    }
  };

  const resetUserForm = () => {
    setEditingUserId(null);
    setUserAvatar('');
    setUserAvatarUrl('');
    setUserName('新身份');
    setUserGender('保密');
    setUserAge('');
    setUserOccupation('');
    setUserWechatId('');
    setUserNickname('');
    setUserSignature('');
    setUserPhone('');
    setUserBio('');
    setUserCustomSettings('');
    setUserImportNotice('');
  };

  const handleOpenUserEditor = (char: ArchiveCharacter) => {
    setEditingUserId(char.id);
    const av = char.avatar || '';
    if (av.startsWith('http://') || av.startsWith('https://')) {
      setUserAvatar('');
      setUserAvatarUrl(av);
    } else {
      setUserAvatar(av);
      setUserAvatarUrl('');
    }
    setUserName(char.name || '新身份');
    setUserGender(char.gender || '保密');
    setUserAge(char.age || '');
    setUserOccupation(char.occupation || '');
    setUserWechatId(char.wechatId || '');
    setUserNickname(char.nickname || '');
    setUserSignature(char.signature || '');
    setUserPhone(char.phone || '');
    setUserBio(char.bio === '自定义用户身份' ? '' : char.bio || '');
    setUserCustomSettings(char.customSettings || '');
    setUserImportNotice('');
    setUserSheetMode('create');
  };

  const handleSaveUserIdentity = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeWorld) return;
    const displayName =
      userName.trim() || userNickname.trim() || userWechatId.trim() || '新身份';
    const resolvedAvatar = userAvatar || userAvatarUrl.trim() || undefined;

    const savedUserChar: ArchiveCharacter = {
      id: editingUserId || `user-${Date.now()}`,
      name: displayName,
      kind: 'user',
      role: userOccupation.trim() || '用户身份',
      bio: userBio.trim() || userSignature.trim() || '自定义用户身份',
      avatar: resolvedAvatar,
      gender: userGender,
      age: userAge.trim() || undefined,
      occupation: userOccupation.trim() || undefined,
      customSettings: userCustomSettings.trim() || undefined,
      wechatId: userWechatId.trim() || undefined,
      nickname: userNickname.trim() || undefined,
      signature: userSignature.trim() || undefined,
      phone: userPhone.trim() || undefined,
      createdAt: Date.now(),
    };

    void saveUserProfileStorage(savedUserChar).then((ok) => {
      if (!ok) {
        showToast('保存失败，存储空间可能已满');
      }
    });

    updateWorlds((prev) =>
      prev.map((w) => {
        if (w.id !== activeWorld.id) return w;
        if (editingUserId) {
          return {
            ...w,
            characters: w.characters.map((c) =>
              c.id === editingUserId
                ? {
                    ...savedUserChar,
                    createdAt: c.createdAt,
                    posX: c.posX,
                    posY: c.posY,
                    rotation: c.rotation,
                  }
                : c,
            ),
          };
        }
        return {...w, characters: [savedUserChar, ...w.characters]};
      }),
    );
    resetUserForm();
    setUserSheetMode(null);
  };

  const handleImportSavedUser = async () => {
    if (!activeWorld) return;
    setUserImportNotice('');
    try {
      const saved = await loadUserProfileAsync<ArchiveCharacter>();
      if (!saved) {
        setUserImportNotice('设置中暂无可导入的用户信息，请先创建');
        return;
      }
      const imported: ArchiveCharacter = {
        ...saved,
        id: `user-${Date.now()}`,
        kind: 'user',
        createdAt: Date.now(),
      };
      updateWorlds((prev) =>
        prev.map((w) =>
          w.id === activeWorld.id
            ? {...w, characters: [imported, ...w.characters]}
            : w,
        ),
      );
      setUserSheetMode(null);
    } catch {
      setUserImportNotice('读取已有用户信息失败');
    }
  };

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f4f4f6] text-[#1d1d1f]">
      {/* Top Frosted Header */}
      <header className="relative z-20 flex h-[58px] shrink-0 items-center justify-between border-b border-black/[0.04] bg-white/85 px-4 pt-1 backdrop-blur-md">
        <button
          type="button"
          onClick={onClose}
          aria-label="返回主屏幕"
          className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#efefef] text-[#7a7b80] transition hover:bg-[#e5e5e8] active:scale-95"
        >
          <ChevronLeft className="h-[20px] w-[20px]" strokeWidth={2.2} />
        </button>

        <h1 className="text-[calc(19px*var(--os-font-scale,1))] font-extrabold tracking-[0.06em] text-[#55575d]">
          角色卷宗
        </h1>

        <button
          type="button"
          onClick={() => setIsEditing((v) => !v)}
          aria-label={isEditing ? '完成编辑' : '编辑卷宗'}
          className={`flex h-[38px] w-[38px] items-center justify-center rounded-full transition active:scale-95 ${
            isEditing
              ? 'bg-[#161618] text-white'
              : 'bg-[#efefef] text-[#7a7b80] hover:bg-[#e5e5e8]'
          }`}
        >
          <Pencil className="h-[17px] w-[17px]" strokeWidth={2} />
        </button>
      </header>

      {/* World Archive Tabs Row */}
      <div className="no-scrollbar relative z-20 flex shrink-0 items-center gap-2.5 overflow-x-auto px-4 pb-2 pt-4">
        {worlds.map((world) => {
          const isActive = world.id === activeWorld?.id;
          return (
            <div
              key={world.id}
              className={`flex shrink-0 items-center gap-2 rounded-full py-[7px] pl-4 pr-3 transition ${
                isActive
                  ? 'bg-[#161618] text-white shadow-[0_4px_14px_rgba(0,0,0,0.14)]'
                  : 'border border-black/[0.06] bg-white text-[#48494e] hover:bg-[#fafafa]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (world.id === 'default-world' && isActive) {
                    setCaseFileWorldId(world.id);
                    setCaseFileDesc(world.description || '');
                    setShowCaseFileModal(true);
                  } else {
                    setActiveWorldId(world.id);
                  }
                }}
                className="flex items-center gap-2 whitespace-nowrap text-[calc(14px*var(--os-font-scale,1))] font-medium"
              >
                <span>{world.name}</span>
                <span
                  className={`flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-1 text-[calc(11.5px*var(--os-font-scale,1))] font-bold tabular-nums ${
                    isActive
                      ? 'bg-white text-[#161618]'
                      : 'bg-[#f0f0f2] text-[#48494e]'
                  }`}
                >
                  {world.characters.length}
                </span>
              </button>

              {isActive && (
                <button
                  type="button"
                  onClick={() => {
                    setCaseFileWorldId(world.id);
                    setCaseFileDesc(world.description || '');
                    setShowCaseFileModal(true);
                  }}
                  aria-label="编辑世界信息"
                  className="ml-0.5 flex h-[20px] w-[20px] items-center justify-center rounded-full text-white/75 transition hover:text-white"
                >
                  <Pencil className="h-[12px] w-[12px]" strokeWidth={2} />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setShowNewWorldModal(true)}
          aria-label="新建世界卷宗"
          className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[#7a7b80] transition hover:bg-black/[0.05] active:scale-95"
        >
          <Plus className="h-[19px] w-[19px]" strokeWidth={1.8} />
        </button>
      </div>

      {/* Main Freeform Archive Canvas (isolated stacking context so cards always stay below bottom bar) */}
      <main
        ref={canvasRef}
        onClick={pendingPlaceChar ? handlePlacePendingChar : undefined}
        className={`relative isolate z-0 min-h-0 flex-1 overflow-hidden ${
          pendingPlaceChar
            ? 'cursor-crosshair bg-white'
            : activeWorld && activeWorld.characters.length > 0
              ? 'bg-white'
              : 'bg-[#f4f4f6]'
        }`}
      >
        {/* Empty State Placeholder (kept visible in placement mode when world is empty, matching IMG_6153) */}
        {(!activeWorld || activeWorld.characters.length === 0) && (
          <div className="pointer-events-none flex h-full flex-col items-center justify-start pt-[78px] text-center">
            <EmptyDocumentIcon />
            <p className="mt-4 text-[calc(16px*var(--os-font-scale,1))] font-medium tracking-[0.01em] text-[#929399]">
              这份卷宗还是空的
            </p>
            <p className="mt-2.5 text-[calc(12px*var(--os-font-scale,1))] leading-relaxed text-[#929399]">
              新建 建人 · 配角 生成配角 · 或从别的卷宗拖入
            </p>
          </div>
        )}

        {/* Placed Polaroid Evidence Cards (smaller than IMG_6154, long-press to drag) */}
        {activeWorld && activeWorld.characters.length > 0 && (
          <div className="relative h-full w-full">
            {activeWorld.characters.map((char, idx) => {
              const fallbackX = 28 + ((idx * 23) % 44);
              const fallbackY = 30 + ((idx * 19) % 36);
              const fallbackRot = ((idx % 5) - 2) * 2.2;
              const orderIdx = zOrderIds.indexOf(char.id);
              const zIndex = orderIdx >= 0 ? 10 + orderIdx : idx + 1;

              return (
                <ArchivePolaroidCard
                  key={char.id}
                  item={{
                    id: char.id,
                    name: char.name,
                    kind: char.kind,
                    avatar: char.avatar,
                    photoRatio: char.photoRatio,
                    cardSize: char.cardSize,
                    posX: char.posX ?? fallbackX,
                    posY: char.posY ?? fallbackY,
                    rotation: char.rotation ?? fallbackRot,
                  }}
                  index={idx}
                  isEditing={isEditing}
                  canvasRef={canvasRef}
                  zIndex={zIndex}
                  onBringToFront={handleBringCardToFront}
                  onMoveEnd={handleUpdateCardPosition}
                  onRequestDelete={() => setDeleteConfirmTarget(char)}
                  onOpen={() => {
                    if (pendingPlaceChar) return;
                    if (char.kind === 'character') {
                      handleOpenCharacterEditor(char);
                    } else if (char.kind === 'user') {
                      handleOpenUserEditor(char);
                    } else {
                      handleOpenNpcEditor(char);
                    }
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Placement Mode Wobbling Hint Pill (matches IMG_6153) */}
        {pendingPlaceChar && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPendingAndPersist(null);
            }}
            aria-label="取消放置"
            className="animate-os-hint-wobble absolute left-1/2 top-[68px] z-40 flex items-center gap-2 whitespace-nowrap rounded-full bg-[#3a3a3d]/90 px-5 py-2.5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.22)] backdrop-blur-md"
          >
            <span aria-hidden="true" className="text-[calc(15px*var(--os-font-scale,1))] leading-none">
              👆
            </span>
            <span>点击画布放置 · ESC 取消</span>
          </button>
        )}
      </main>

      {/* Bottom Floating Action Bar (always above canvas cards) */}
      <div className="absolute bottom-[20px] left-0 right-0 z-20 flex items-center justify-center gap-2.5 px-4">
        <button
          type="button"
          onClick={() => {
            resetUserForm();
            setUserSheetMode('menu');
          }}
          aria-label="添加用户身份"
          className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-full bg-white text-[#161618] shadow-[0_6px_22px_rgba(0,0,0,0.09)] transition hover:bg-[#fafafa] active:scale-95"
        >
          <Plus className="h-[21px] w-[21px]" strokeWidth={2.2} />
        </button>

        <div className="flex items-center gap-1 rounded-full bg-[#161618] p-[6px] shadow-[0_10px_28px_rgba(0,0,0,0.18)]">
          <button
            type="button"
            onClick={() => {
              setImportError('');
              setShowImportModal(true);
            }}
            className="flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#d4d4d8] transition hover:text-white active:scale-95"
          >
            <Download className="h-[15px] w-[15px]" strokeWidth={1.9} />
            <span>导入</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFormatModal(true)}
            className="flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#d4d4d8] transition hover:text-white active:scale-95"
          >
            <Plus className="h-[15px] w-[15px]" strokeWidth={2} />
            <span>新建</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingNpcId(null);
              setCharName('');
              setCharRole('');
              setCharBio('');
              setShowCreateModal('npc');
            }}
            className="flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#161618] shadow-sm transition hover:bg-[#f4f4f6] active:scale-95"
          >
            <Plus className="h-[15px] w-[15px]" strokeWidth={2.3} />
            <span>配角</span>
          </button>
        </div>
      </div>

      {/* Create Character / NPC Modal */}
      {showCreateModal && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/25 p-5 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateCharacter}
            className="w-full max-w-[310px] rounded-[24px] bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                {editingNpcId
                  ? '编辑配角'
                  : showCreateModal === 'npc'
                    ? '生成配角'
                    : '新建角色'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingNpcId(null);
                  setShowCreateModal(null);
                }}
                aria-label="关闭"
                className="text-[#8a8a8f] hover:text-[#1d1d1f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <input
                type="text"
                autoFocus
                value={charName}
                onChange={(e) => setCharName(e.target.value)}
                placeholder="角色名称"
                className="h-[42px] w-full rounded-[14px] bg-[#f4f4f6] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#8e8e93] focus:outline-none"
              />
              <input
                type="text"
                value={charRole}
                onChange={(e) => setCharRole(e.target.value)}
                placeholder={
                  showCreateModal === 'npc'
                    ? '身份标签（例如：咖啡店主）'
                    : '身份标签（例如：青梅竹马）'
                }
                className="h-[42px] w-full rounded-[14px] bg-[#f4f4f6] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#8e8e93] focus:outline-none"
              />
              <textarea
                rows={3}
                value={charBio}
                onChange={(e) => setCharBio(e.target.value)}
                placeholder="性格、背景或与你的关系简介"
                className="w-full resize-none rounded-[14px] bg-[#f4f4f6] px-3.5 py-2.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#8e8e93] focus:outline-none"
              />
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(null)}
                className="flex-1 rounded-[14px] bg-[#f4f4f6] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!charName.trim()}
                className="flex-1 rounded-[14px] bg-[#161618] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-white disabled:opacity-40"
              >
                保存
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New World Modal */}
      {showNewWorldModal && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/25 p-5 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateWorld}
            className="w-full max-w-[290px] rounded-[24px] bg-white p-5 shadow-xl"
          >
            <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
              新建世界卷宗
            </h3>
            <input
              type="text"
              autoFocus
              value={newWorldName}
              onChange={(e) => setNewWorldName(e.target.value)}
              placeholder="输入世界名称"
              className="mt-3.5 h-[42px] w-full rounded-[14px] bg-[#f4f4f6] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#8e8e93] focus:outline-none"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowNewWorldModal(false);
                  setNewWorldName('');
                }}
                className="flex-1 rounded-[14px] bg-[#f4f4f6] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!newWorldName.trim()}
                className="flex-1 rounded-[14px] bg-[#161618] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-white disabled:opacity-40"
              >
                创建
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename World Modal */}
      {renameTargetId && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/25 p-5 backdrop-blur-[2px]">
          <form
            onSubmit={handleConfirmRename}
            className="w-full max-w-[290px] rounded-[24px] bg-white p-5 shadow-xl"
          >
            <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
              重命名卷宗
            </h3>
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder="输入新的卷宗名称"
              className="mt-3.5 h-[42px] w-full rounded-[14px] bg-[#f4f4f6] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#8e8e93] focus:outline-none"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setRenameTargetId(null)}
                className="flex-1 rounded-[14px] bg-[#f4f4f6] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!renameValue.trim()}
                className="flex-1 rounded-[14px] bg-[#161618] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-white disabled:opacity-40"
              >
                确定
              </button>
            </div>
          </form>
        </div>
      )}

      {/* World CASE FILE Modal */}
      {showCaseFileModal && caseFileWorldId && (() => {
        const targetWorld = worlds.find((w) => w.id === caseFileWorldId);
        const isDefault = caseFileWorldId === 'default-world';
        return (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/40 p-5"
          onClick={() => setShowCaseFileModal(false)}
        >
          <div
            className="w-full max-w-[330px] rounded-[6px] bg-white px-6 py-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-mono text-[calc(13px*var(--os-font-scale,1))] font-bold tracking-[0.16em] text-[#1a1a1c]">
              CASE FILE
            </h2>

            <div className="mt-5">
              <label
                htmlFor="case-file-world-name"
                className="block text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]"
              >
                卷宗名称
              </label>
              {isDefault ? (
                <>
                  <input
                    id="case-file-world-name"
                    type="text"
                    readOnly
                    value="默认世界"
                    className="mt-2.5 w-full rounded-[4px] bg-[#f4f4f6] px-3.5 py-3 text-[calc(15px*var(--os-font-scale,1))] text-[#6d6e75] focus:outline-none"
                  />
                  <p className="mt-2 text-[calc(12.5px*var(--os-font-scale,1))] leading-[1.45] text-[#8a8b92]">
                    默认世界不可改名或删除，删除其他世界时角色会回到这里。
                  </p>
                </>
              ) : (
                <input
                  id="case-file-world-name"
                  type="text"
                  value={targetWorld?.name || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateWorlds((prev) =>
                      prev.map((w) =>
                        w.id === caseFileWorldId ? {...w, name: val} : w,
                      ),
                    );
                  }}
                  className="mt-2.5 w-full rounded-[4px] bg-[#f4f4f6] px-3.5 py-3 text-[calc(15px*var(--os-font-scale,1))] text-[#1c1c1e] focus:outline-none"
                />
              )}
            </div>

            <div className="mt-5">
              <label
                htmlFor="case-file-world-desc"
                className="block text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]"
              >
                世界观描述（会注入该世界所有角色的上下文）
              </label>
              <textarea
                id="case-file-world-desc"
                value={caseFileDesc}
                onChange={(e) => setCaseFileDesc(e.target.value)}
                placeholder="写下这个世界的背景、时代、阵营边界、共同常识或角色互动前提..."
                className="mt-2.5 h-[126px] w-full resize-none rounded-[4px] bg-[#f4f4f6] px-3.5 py-3 text-[calc(14.5px*var(--os-font-scale,1))] leading-[1.55] text-[#1c1c1e] placeholder-[#8e8f96] focus:outline-none"
              />
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  updateWorlds((prev) =>
                    prev.map((w) =>
                      w.id === caseFileWorldId
                        ? {...w, description: caseFileDesc}
                        : w,
                    ),
                  );
                  setShowCaseFileModal(false);
                }}
                className="rounded-[4px] bg-[#1a1a1c] px-6 py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-white transition hover:bg-[#2c2c2f] active:scale-[0.98]"
              >
                完成
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* User Identity Menu Bottom Sheet (matches IMG_6147) */}
      {userSheetMode === 'menu' && (
        <div
          className="absolute inset-0 z-40 flex items-end bg-black/35"
          onClick={() => setUserSheetMode(null)}
        >
          <div
            className="animate-os-fade-in w-full rounded-t-[28px] bg-white px-5 pb-8 pt-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setUserSheetMode(null)}
                aria-label="关闭"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#8a8a8f] transition hover:bg-[#f4f4f6] hover:text-[#1d1d1f]"
              >
                <X className="h-[20px] w-[20px]" strokeWidth={1.8} />
              </button>
              <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                添加用户身份
              </h3>
              <div className="w-[34px]" aria-hidden="true" />
            </div>

            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  setUserImportNotice('');
                  setUserSheetMode('create');
                }}
                className="flex w-full items-center gap-3.5 rounded-[24px] border border-black/[0.06] bg-[#f8f8f9] px-4 py-4 text-left transition hover:bg-[#f2f2f4] active:scale-[0.99]"
              >
                <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-full bg-[#ededf0] text-[#2c2c2e]">
                  <UserPlus className="h-[21px] w-[21px]" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <div className="text-[calc(15.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    创建新用户信息
                  </div>
                  <p className="mt-0.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    填写头像与身份资料，完成后选择要绑定的角色
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={handleImportSavedUser}
                className="flex w-full items-center gap-3.5 rounded-[24px] border border-black/[0.06] bg-[#f8f8f9] px-4 py-4 text-left transition hover:bg-[#f2f2f4] active:scale-[0.99]"
              >
                <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-full bg-[#ededf0] text-[#2c2c2e]">
                  <Download className="h-[21px] w-[21px]" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <div className="text-[calc(15.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    从设置已有用户信息导入
                  </div>
                  <p className="mt-0.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    加入当前世界，角色绑定可以跳过
                  </p>
                </div>
              </button>
            </div>

            {userImportNotice && (
              <p className="mt-3 text-center text-[calc(12.5px*var(--os-font-scale,1))] text-[#dc2626]">
                {userImportNotice}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Create User Identity Bottom Sheet (matches IMG_6148 + 微信号 / 昵称 / 个性签名 / 电话号码) */}
      {userSheetMode === 'create' && (
        <div
          className="absolute inset-0 z-40 flex items-end bg-black/38"
          onClick={() => setUserSheetMode(null)}
        >
          <form
            onSubmit={handleSaveUserIdentity}
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in flex max-h-[88%] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl"
          >
            {/* Header: X / 创建用户信息 / ✓ */}
            <div className="flex shrink-0 items-center justify-between border-b border-black/[0.04] px-4 py-3.5">
              <button
                type="button"
                onClick={() => setUserSheetMode(null)}
                aria-label="关闭"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#8a8a8f] transition hover:bg-[#f4f4f6] hover:text-[#1d1d1f]"
              >
                <X className="h-[20px] w-[20px]" strokeWidth={1.8} />
              </button>
              <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                {editingUserId ? '编辑用户信息' : '创建用户信息'}
              </h3>
              <button
                type="submit"
                aria-label="保存用户信息"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#4a4b50] transition hover:bg-[#f4f4f6] hover:text-[#1d1d1f] active:scale-95"
              >
                <Check className="h-[21px] w-[21px]" strokeWidth={2} />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-5">
              {/* Avatar Upload Circle */}
              <div className="flex flex-col items-center">
                <input
                  ref={userAvatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUserAvatarChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => userAvatarInputRef.current?.click()}
                  aria-label="上传头像"
                  className="relative flex h-[86px] w-[86px] flex-col items-center justify-center overflow-hidden rounded-full bg-[#f1f2f4] text-[#4e5056] transition hover:bg-[#e8e9ec]"
                >
                  {userAvatar || userAvatarUrl.trim() ? (
                    <img
                      src={userAvatar || userAvatarUrl.trim()}
                      alt="用户头像"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <>
                      <User className="h-[24px] w-[24px]" strokeWidth={1.8} />
                      <span className="mt-1 text-[calc(11px*var(--os-font-scale,1))] font-medium text-[#4e5056]">
                        点击上传
                      </span>
                    </>
                  )}
                </button>
              </div>

              {/* Paste Image URL Row */}
              <div className="mt-4 flex items-center gap-2.5">
                <Link2
                  className="h-[17px] w-[17px] shrink-0 text-[#6e6e73]"
                  strokeWidth={1.8}
                />
                <input
                  type="url"
                  value={userAvatarUrl}
                  onChange={(e) => {
                    setUserAvatarUrl(e.target.value);
                    if (e.target.value.trim()) setUserAvatar('');
                  }}
                  placeholder="或粘贴图片URL..."
                  className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                />
              </div>

              {/* Form Fields */}
              <div className="mt-5 flex flex-col gap-4">
                {/* 名字 + 性别 */}
                <div className="flex items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="user-name"
                      className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                    >
                      名字 (Name)
                    </label>
                    <input
                      id="user-name"
                      type="text"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="新身份"
                      className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(15px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                    />
                  </div>
                  <div className="w-[96px] shrink-0">
                    <label
                      htmlFor="user-gender"
                      className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                    >
                      性别
                    </label>
                    <div className="relative flex h-[44px] items-center rounded-[12px] bg-[#f1f2f4]">
                      <select
                        id="user-gender"
                        value={userGender}
                        onChange={(e) => setUserGender(e.target.value)}
                        className="h-full w-full appearance-none bg-transparent pl-3.5 pr-7 text-[calc(15px*var(--os-font-scale,1))] text-[#1d1d1f] focus:outline-none"
                      >
                        <option value="保密">保密</option>
                        <option value="女">女</option>
                        <option value="男">男</option>
                        <option value="其他">其他</option>
                      </select>
                      <ChevronsUpDown
                        className="pointer-events-none absolute right-2.5 h-[14px] w-[14px] text-[#4e5056]"
                        strokeWidth={2}
                      />
                    </div>
                  </div>
                </div>

                {/* 年龄 + 职业 */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="user-age"
                      className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                    >
                      年龄 (Age)
                    </label>
                    <input
                      id="user-age"
                      type="text"
                      value={userAge}
                      onChange={(e) => setUserAge(e.target.value)}
                      placeholder="例如：24, 未知"
                      className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="user-occupation"
                      className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                    >
                      职业 (Occupation)
                    </label>
                    <input
                      id="user-occupation"
                      type="text"
                      value={userOccupation}
                      onChange={(e) => setUserOccupation(e.target.value)}
                      placeholder="例如：学生, 自由职业"
                      className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                    />
                  </div>
                </div>

                {/* 新增：微信昵称 + 微信号 */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="user-nickname"
                      className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                    >
                      微信昵称
                    </label>
                    <input
                      id="user-nickname"
                      type="text"
                      value={userNickname}
                      onChange={(e) => setUserNickname(e.target.value)}
                      placeholder="输入微信昵称"
                      className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="user-wechat-id"
                      className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                    >
                      微信号
                    </label>
                    <input
                      id="user-wechat-id"
                      type="text"
                      value={userWechatId}
                      onChange={(e) => setUserWechatId(e.target.value)}
                      placeholder="输入微信号"
                      className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                    />
                  </div>
                </div>

                {/* 新增：电话号码 */}
                <div>
                  <label
                    htmlFor="user-phone"
                    className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                  >
                    电话号码
                  </label>
                  <input
                    id="user-phone"
                    type="tel"
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value)}
                    placeholder="输入电话号码"
                    className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] tabular-nums focus:outline-none"
                  />
                </div>

                {/* 新增：个性签名 */}
                <div>
                  <label
                    htmlFor="user-signature"
                    className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                  >
                    个性签名
                  </label>
                  <input
                    id="user-signature"
                    type="text"
                    value={userSignature}
                    onChange={(e) => setUserSignature(e.target.value)}
                    placeholder="写一句个性签名..."
                    className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                  />
                </div>

                {/* 简介 (Bio) */}
                <div>
                  <label
                    htmlFor="user-bio"
                    className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                  >
                    简介 (Bio)
                  </label>
                  <textarea
                    id="user-bio"
                    rows={3}
                    value={userBio}
                    onChange={(e) => setUserBio(e.target.value)}
                    placeholder="简单描述一下自己，这会作为AI了解您的基础背景..."
                    className="h-[88px] w-full resize-none rounded-[12px] bg-[#f1f2f4] px-3.5 py-3 text-[calc(14.5px*var(--os-font-scale,1))] leading-relaxed text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                  />
                </div>

                {/* 自定义设定 (Custom Settings) */}
                <div>
                  <label
                    htmlFor="user-custom-settings"
                    className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                  >
                    自定义设定 (Custom Settings)
                  </label>
                  <textarea
                    id="user-custom-settings"
                    rows={3}
                    value={userCustomSettings}
                    onChange={(e) => setUserCustomSettings(e.target.value)}
                    placeholder="更深度的性格爱好描述，对话的特殊要求等..."
                    className="h-[96px] w-full resize-none rounded-[12px] bg-[#f1f2f4] px-3.5 py-3 text-[calc(14.5px*var(--os-font-scale,1))] leading-relaxed text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Import JSON Modal */}
      {showImportModal && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/25 p-5 backdrop-blur-[2px]">
          <div className="w-full max-w-[310px] rounded-[24px] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                导入角色
              </h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                aria-label="关闭"
                className="text-[#8a8a8f] hover:text-[#1d1d1f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3.5 flex h-[42px] w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-black/15 bg-[#f8f8fa] text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#3a3a3c] transition hover:bg-[#f0f0f3]"
            >
              <Download className="h-4 w-4" />
              选择 JSON 文件导入
            </button>

            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='或粘贴 JSON，例如：{"name":"林屿","role":"医生","bio":"温柔克制"}'
              className="mt-3 w-full resize-none rounded-[14px] bg-[#f4f4f6] px-3.5 py-2.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#8e8e93] focus:outline-none"
            />
            {importError && (
              <p className="mt-1.5 text-[calc(12px*var(--os-font-scale,1))] text-[#dc2626]">{importError}</p>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="flex-1 rounded-[14px] bg-[#f4f4f6] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => applyImportJson(importText)}
                className="flex-1 rounded-[14px] bg-[#161618] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-white disabled:opacity-40"
              >
                导入
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Select Format Polaroid Modal (matches IMG_6150) */}
      {showFormatModal && (
        <FormatSelectModal
          onSelect={handleSelectFormat}
          onClose={() => setShowFormatModal(false)}
        />
      )}

      {/* Full-Screen Character Archive Editor (matches IMG_6151 & IMG_6152) */}
      {editorInitialData && (
        <CharacterEditor
          initialData={editorInitialData}
          onCancel={() => setEditorInitialData(null)}
          onSave={handleSaveArchiveCharacter}
        />
      )}

      {/* Confirm Delete Modal */}
      {deleteConfirmTarget && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-[2px]"
          onClick={() => setDeleteConfirmTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[280px] rounded-[22px] bg-white px-5 pb-4 pt-5 text-center shadow-2xl"
          >
            <h3 className="text-[calc(16.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
              确认删除
            </h3>
            <p className="mt-2 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#6b6d74]">
              确定要删除「{deleteConfirmTarget.name}」吗？删除后无法恢复。
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmTarget(null)}
                className="flex-1 rounded-[12px] bg-[#f2f2f5] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256] transition hover:bg-[#e8e8ec]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 rounded-[12px] bg-[#e04f44] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white transition hover:bg-[#cc4136] active:scale-[0.98]"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* System Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-os-fade-in pointer-events-none fixed left-1/2 top-[76px] z-[60] -translate-x-1/2 sm:absolute"
        >
          <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1f2024]/90 px-4 py-2 text-[calc(13px*var(--os-font-scale,1))] font-medium text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] backdrop-blur-md">
            <Check className="h-[14px] w-[14px] text-[#4ade80]" strokeWidth={2.5} />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
};
