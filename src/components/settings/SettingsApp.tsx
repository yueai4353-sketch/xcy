import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FilePenLine,
  Info,
  Link2,
  List,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {usePWAInstall} from '../../hooks/usePWAInstall';
import {
  API_CONFIG_STORAGE_KEY,
  ApiConfigStore,
  ApiProviderType,
  ApiSchemeItem,
  fetchRemoteModels,
  loadApiConfigAsync,
  loadApiConfigSync,
  PROVIDER_DEFAULT_MODELS,
  saveApiConfigStore,
  testApiConnection,
} from '../../utils/apiConfigStorage';

interface SettingsAppProps {
  onClose: () => void;
  onLock: () => void;
  onReplaySplash: () => void;
}

type SettingsSubPage =
  | 'root'
  | 'api'
  | 'notifications'
  | 'storage'
  | 'privacy'
  | 'about';

interface SystemSettingsState {
  apiConfigured: boolean;
  modelProfile: 'balanced' | 'reasoning' | 'fast';
  streamResponse: boolean;
  timeoutSec: number;
  pushEnabled: boolean;
  proactiveMessagePush: boolean;
  soundEnabled: boolean;
  hideLockDetails: boolean;
  localOnlyMode: boolean;
  promptViewerEnabled?: boolean;
}

const SETTINGS_STORAGE_KEY = 'mini-phone-system-settings-v1';

const DEFAULT_SETTINGS: SystemSettingsState = {
  apiConfigured: true,
  modelProfile: 'balanced',
  streamResponse: true,
  timeoutSec: 60,
  pushEnabled: true,
  proactiveMessagePush: true,
  soundEnabled: true,
  hideLockDetails: false,
  localOnlyMode: true,
  promptViewerEnabled: false,
};

function loadSystemSettings(): SystemSettingsState {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return {...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<SystemSettingsState>)};
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}> = ({checked, onChange, label}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative h-[28px] w-[48px] shrink-0 rounded-full transition-colors ${
      checked ? 'bg-[#1c1c1e]' : 'bg-[#d4d4da]'
    }`}
  >
    <span
      className={`absolute top-[2px] h-[24px] w-[24px] rounded-full bg-white shadow transition-transform ${
        checked ? 'left-[22px]' : 'left-[2px]'
      }`}
    />
  </button>
);

const GreenToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}> = ({checked, onChange, label}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative h-[28px] w-[48px] shrink-0 rounded-full transition-colors ${
      checked ? 'bg-[#22c55e]' : 'bg-[#d4d4da]'
    }`}
  >
    <span
      className={`absolute top-[2px] h-[24px] w-[24px] rounded-full bg-white shadow transition-transform ${
        checked ? 'left-[22px]' : 'left-[2px]'
      }`}
    />
  </button>
);

export const SettingsApp: React.FC<SettingsAppProps> = ({
  onClose,
  onLock,
  onReplaySplash,
}) => {
  const [settings, setSettings] = useState<SystemSettingsState>(() =>
    loadSystemSettings(),
  );
  const [apiStore, setApiStore] = useState<ApiConfigStore>(() =>
    loadApiConfigSync(),
  );
  const [editingScheme, setEditingScheme] = useState<ApiSchemeItem | null>(
    null,
  );
  const [isCreatingScheme, setIsCreatingScheme] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [apiModalFeedback, setApiModalFeedback] = useState<{
    type: 'ok' | 'info' | 'err';
    text: string;
  } | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [subPage, setSubPage] = useState<SettingsSubPage>('root');
  const [searchQuery, setSearchQuery] = useState('');
  const [storagePercent, setStoragePercent] = useState<number>(12);
  const [storageDetails, setStorageDetails] = useState<
    Array<{label: string; bytes: number}>
  >([]);
  const [confirmClearModal, setConfirmClearModal] = useState(false);
  const [confirmImportModal, setConfirmImportModal] = useState<Record<string, unknown> | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    void loadApiConfigAsync().then((loaded) => {
      if (active) setApiStore(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const commitApiStore = (next: ApiConfigStore) => {
    setApiStore(next);
    void saveApiConfigStore(next);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const updateSettings = (patch: Partial<SystemSettingsState>) => {
    setSettings((prev) => {
      const next = {...prev, ...patch};
      try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent('mini-phone:system-settings-updated'));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const recomputeStorage = () => {
    const groups: Array<{label: string; keys: string[]; keyPrefix?: string}> = [
      {
        label: '卷宗与人设档案',
        keys: [
          'mini-phone-archives-v1',
          'mini-phone-user-profile-v1',
          'mini-phone-pending-char-v1',
        ],
      },
      {
        label: '微信聊天与好友',
        keys: [
          'mini-phone-wechat-friends-v1',
          'mini-phone-chat-settings-v1',
          'mini-phone-chat-messages-v1',
        ],
        // Also include per-conversation message keys (mini-phone-chat-msgs-*)
        keyPrefix: 'mini-phone-chat-msgs-',
      },
      {
        label: '预设配置',
        keys: ['mini-phone-preset-v1'],
      },
      {
        label: '世界书词条',
        keys: ['mini-phone-worldbooks-v1'],
      },
      {
        label: '外观与系统偏好',
        keys: [
          'mini-phone-theme-prefs-v1',
          SETTINGS_STORAGE_KEY,
          API_CONFIG_STORAGE_KEY,
        ],
      },
    ];

    const breakdown = groups.map((g) => {
      let bytes = 0;
      for (const k of g.keys) {
        try {
          const val = window.localStorage.getItem(k);
          if (val) bytes += val.length * 2;
        } catch {
          // Ignore
        }
      }
      // Count keys matching optional prefix (e.g. per-conversation message stores)
      if (g.keyPrefix) {
        const prefix = g.keyPrefix;
        try {
          for (let i = 0; i < window.localStorage.length; i++) {
            const lk = window.localStorage.key(i);
            if (lk && lk.startsWith(prefix)) {
              const val = window.localStorage.getItem(lk);
              if (val) bytes += val.length * 2;
            }
          }
        } catch {
          // Ignore
        }
      }
      return {label: g.label, bytes};
    });

    const totalBytes = breakdown.reduce((sum, item) => sum + item.bytes, 0);
    // Reference 5MB standard localStorage budget for percentage indicator
    const pct = Math.min(
      99,
      Math.max(1, Math.round((totalBytes / (5 * 1024 * 1024)) * 100)),
    );
    setStorageDetails(breakdown);
    setStoragePercent(totalBytes === 0 ? 0 : pct);
  };

  useEffect(() => {
    recomputeStorage();
  }, [subPage]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleExportAllBackup = async () => {
    const dump: Record<string, unknown> = {};
    // 1. Collect all localStorage keys (mini-phone-* and other app keys)
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && (key.startsWith('mini-phone-') || key === 'desktop_fullscreen_mode')) {
          const raw = window.localStorage.getItem(key);
          if (raw) {
            try { dump[key] = JSON.parse(raw); } catch { dump[key] = raw; }
          }
        }
      }
    } catch { /* Ignore */ }

    // 2. Read ALL keys from IndexedDB (may contain richer data like avatars, chat msgs)
    try {
      const db = await new Promise<IDBDatabase | null>((resolve) => {
        const req = window.indexedDB.open('mini-phone-db', 1);
        req.onupgradeneeded = () => { const d = req.result; if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });
      if (db) {
        const allKeys = await new Promise<IDBValidKey[]>((resolve) => {
          const tx = db.transaction('kv', 'readonly');
          const store = tx.objectStore('kv');
          const req = store.getAllKeys();
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve([]);
        });
        for (const idbKey of allKeys) {
          const keyStr = String(idbKey);
          const val = await new Promise<unknown>((resolve) => {
            const tx = db.transaction('kv', 'readonly');
            const req = tx.objectStore('kv').get(idbKey);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(undefined);
          });
          if (val !== undefined) {
            // IDB data is authoritative — overwrite localStorage mirror
            dump[keyStr] = val;
          }
        }
        db.close();
      }
    } catch { /* IndexedDB unavailable — localStorage export is still usable */ }

    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mini-phone-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出完整备份（含 IndexedDB）');
  };

  const handleClearCaches = () => {
    try {
      window.localStorage.removeItem('mini-phone-pending-char-v1');
    } catch {
      // Ignore
    }
    recomputeStorage();
    setConfirmClearModal(false);
    showToast('已清理临时缓存');
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      try {
        const parsed = JSON.parse(reader.result) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object') {
          showToast('无效的备份文件');
          return;
        }
        // Check it looks like a valid backup (has at least one mini-phone key)
        const keys = Object.keys(parsed).filter((k) => k.startsWith('mini-phone-') || k === 'desktop_fullscreen_mode');
        if (keys.length === 0) {
          showToast('未找到有效数据，请确认文件来源');
          return;
        }
        setConfirmImportModal(parsed);
      } catch {
        showToast('JSON 解析失败，请检查文件格式');
      }
    };
    reader.onerror = () => showToast('文件读取失败');
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (!confirmImportModal) return;
    let count = 0;
    // 1. Write to localStorage
    try {
      for (const [key, value] of Object.entries(confirmImportModal)) {
        if (!key.startsWith('mini-phone-') && key !== 'desktop_fullscreen_mode') continue;
        try {
          window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
          count++;
        } catch { break; }
      }
    } catch { /* Ignore */ }

    // 2. Write to IndexedDB for complete restoration
    try {
      const db = await new Promise<IDBDatabase | null>((resolve) => {
        const req = window.indexedDB.open('mini-phone-db', 1);
        req.onupgradeneeded = () => { const d = req.result; if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });
      if (db) {
        for (const [key, value] of Object.entries(confirmImportModal)) {
          if (!key.startsWith('mini-phone-')) continue;
          await new Promise<void>((resolve) => {
            try {
              const tx = db.transaction('kv', 'readwrite');
              tx.objectStore('kv').put(value, key);
              tx.oncomplete = () => resolve();
              tx.onerror = () => resolve();
            } catch { resolve(); }
          });
        }
        db.close();
      }
    } catch { /* IndexedDB write failure is non-fatal */ }

    setConfirmImportModal(null);
    recomputeStorage();
    showToast(`已导入 ${count} 条数据，刷新页面后生效`);
  };

  const generalItems = useMemo(
    () => [
      {
        id: 'api' as const,
        label: 'API 设置',
        value: apiStore.schemes.length > 0 ? '已配置' : '待设置',
        icon: Link2,
      },
    ],
    [apiStore.schemes.length],
  );

  const systemItems = useMemo(
    () => [
      {
        id: 'notifications' as const,
        label: '消息推送',
        value: settings.pushEnabled ? '可设置' : '已关闭',
        icon: Bell,
      },
      {
        id: 'storage' as const,
        label: '内存与储存',
        value: `${storagePercent}%`,
        icon: List,
      },
      {
        id: 'privacy' as const,
        label: '隐私权限',
        value: '',
        icon: ShieldCheck,
      },
      {
        id: 'about' as const,
        label: '关于本机',
        value: 'v1.0',
        icon: Info,
      },
    ],
    [settings.pushEnabled, storagePercent],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleGeneral = generalItems.filter(
    (item) =>
      !normalizedQuery || item.label.toLowerCase().includes(normalizedQuery),
  );
  const visibleSystem = systemItems.filter(
    (item) =>
      !normalizedQuery || item.label.toLowerCase().includes(normalizedQuery),
  );

  const renderSubPageHeader = (title: string) => (
    <header className="flex h-[56px] shrink-0 items-center justify-between px-4 pt-2">
      <button
        type="button"
        onClick={() => setSubPage('root')}
        aria-label="返回设置"
        className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#f2f2f4] text-[#1c1c1e] transition hover:bg-[#e8e8ec] active:scale-95"
      >
        <ChevronLeft className="h-[20px] w-[20px]" strokeWidth={2} />
      </button>
      <h2 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#111113]">{title}</h2>
      <div className="w-[38px]" aria-hidden="true" />
    </header>
  );

  const openCreateApiModal = () => {
    const newItem: ApiSchemeItem = {
      id: `api-${Date.now()}`,
      name: '',
      provider: 'OpenAI',
      baseUrl: '',
      apiKey: '',
      model: 'gpt-4o',
      enableNativeTools: true,
      enableVision: true,
      antiGibberish: true,
      updatedAt: Date.now(),
    };
    setIsCreatingScheme(true);
    setEditingScheme(newItem);
    setFetchedModels([]);
    setApiModalFeedback(null);
  };

  const openEditApiModal = (scheme: ApiSchemeItem) => {
    setIsCreatingScheme(false);
    setEditingScheme({...scheme});
    setFetchedModels([]);
    setApiModalFeedback(null);
  };

  const handleSaveApiScheme = () => {
    if (!editingScheme) return;
    const trimmedName = editingScheme.name.trim() || `${editingScheme.provider} 方案`;
    const trimmedModel = editingScheme.model.trim() || 'gpt-4o';
    const savedItem: ApiSchemeItem = {
      ...editingScheme,
      name: trimmedName,
      baseUrl: editingScheme.baseUrl.trim(),
      apiKey: editingScheme.apiKey.trim(),
      model: trimmedModel,
      updatedAt: Date.now(),
    };
    const exists = apiStore.schemes.some((s) => s.id === savedItem.id);
    const nextSchemes = exists
      ? apiStore.schemes.map((s) => (s.id === savedItem.id ? savedItem : s))
      : [...apiStore.schemes, savedItem];
    commitApiStore({
      activeSchemeId: savedItem.id,
      schemes: nextSchemes,
    });
    setEditingScheme(null);
    showToast(isCreatingScheme ? '已新增 API 方案' : '已保存 API 配置');
  };

  const handleDeleteApiScheme = (id: string) => {
    const nextSchemes = apiStore.schemes.filter((s) => s.id !== id);
    const nextActive =
      apiStore.activeSchemeId === id
        ? nextSchemes[0]?.id ?? ''
        : apiStore.activeSchemeId;
    commitApiStore({
      activeSchemeId: nextActive,
      schemes: nextSchemes,
    });
    showToast('已删除 API 方案');
  };

  const handleFetchModels = async () => {
    if (!editingScheme) return;
    if (!editingScheme.apiKey.trim()) {
      setApiModalFeedback({type: 'err', text: '请先填写 API Key'});
      return;
    }
    setApiModalFeedback({type: 'info', text: '正在拉取模型列表…'});
    const result = await fetchRemoteModels(editingScheme);
    if (result.ok && result.models.length > 0) {
      setFetchedModels(result.models);
      setApiModalFeedback({
        type: 'ok',
        text: `已获取 ${result.models.length} 个可用模型，点击标签即可填入`,
      });
    } else if (result.ok && result.models.length === 0) {
      // Fallback to built-in defaults
      const defaults = PROVIDER_DEFAULT_MODELS[editingScheme.provider] ?? ['gpt-4o'];
      setFetchedModels(defaults);
      setApiModalFeedback({
        type: 'info',
        text: `远程返回为空，已展示 ${defaults.length} 个默认模型`,
      });
    } else {
      setFetchedModels([]);
      setApiModalFeedback({type: 'err', text: result.error ?? '拉取失败'});
    }
  };

  const handleTestApiConnection = async () => {
    if (!editingScheme) return;
    if (!editingScheme.apiKey.trim()) {
      setApiModalFeedback({type: 'err', text: '请先填写 API Key'});
      return;
    }
    if (
      editingScheme.baseUrl.trim() &&
      !/^https?:\/\//i.test(editingScheme.baseUrl.trim())
    ) {
      setApiModalFeedback({
        type: 'err',
        text: 'Base URL 格式需以 http:// 或 https:// 开头',
      });
      return;
    }
    setIsTestingConnection(true);
    setApiModalFeedback(null);
    const result = await testApiConnection(editingScheme);
    setIsTestingConnection(false);
    setApiModalFeedback({
      type: result.ok ? 'ok' : 'err',
      text: result.message,
    });
  };

  if (subPage === 'api') {
    return (
      <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f5f5f7] text-[#111113]">
        {/* Figure 1 Header */}
        <header className="flex h-[58px] shrink-0 items-center justify-between bg-[#f5f5f7]/90 px-3 pt-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setSubPage('root')}
            aria-label="返回设置"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#6e6f75] transition hover:bg-black/[0.04] active:scale-95"
          >
            <ChevronLeft className="h-[22px] w-[22px]" strokeWidth={2.2} />
          </button>

          <button
            type="button"
            onClick={openCreateApiModal}
            className="flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0d0d0f] px-4 text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-white shadow-[0_6px_18px_rgba(0,0,0,0.22)] transition hover:bg-[#1f1f23] active:scale-95"
          >
            <Plus className="h-[15px] w-[15px]" strokeWidth={2.3} />
            <span>新增API方案</span>
          </button>
        </header>

        {/* Title */}
        <div className="shrink-0 px-4 pb-3 pt-2">
          <h1 className="text-[calc(26px*var(--os-font-scale,1))] font-bold italic tracking-tight text-[#0c0c0e]">
            API Settings
          </h1>
        </div>

        {/* 2-Column API Cards Grid */}
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-10">
          {apiStore.schemes.length === 0 ? (
            <div className="mt-10 flex flex-col items-center rounded-[24px] bg-white px-6 py-10 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
              <p className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#4a4b50]">
                暂无 API 方案
              </p>
              <p className="mt-1.5 text-[calc(13px*var(--os-font-scale,1))] text-[#8e8e93]">
                点击右上角「新增API方案」创建配置卡片
              </p>
              <button
                type="button"
                onClick={openCreateApiModal}
                className="mt-5 flex h-[42px] items-center gap-1.5 rounded-full bg-[#1c1c1e] px-5 text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>新增API方案</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {apiStore.schemes.map((scheme) => {
                const isActive = apiStore.activeSchemeId === scheme.id;
                return (
                  <div
                    key={scheme.id}
                    onClick={() => openEditApiModal(scheme)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openEditApiModal(scheme);
                      }
                    }}
                    className={`flex min-h-[128px] cursor-pointer flex-col justify-between rounded-[22px] bg-white p-4 text-left shadow-[0_2px_12px_rgba(0,0,0,0.035)] transition active:scale-[0.98] ${
                      isActive && apiStore.schemes.length > 1
                        ? 'ring-1.5 ring-[#1c1c1e]'
                        : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                        {scheme.name}
                      </div>
                      <div className="mt-1 truncate text-[calc(13.5px*var(--os-font-scale,1))] text-[#8e8e93]">
                        {scheme.model}
                      </div>
                      <div className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#b4b5bc]">
                        {scheme.apiKey ? `Key: ${'•'.repeat(4)}${scheme.apiKey.slice(-4)}` : '未填 Key'}
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditApiModal(scheme);
                        }}
                        aria-label={`编辑 ${scheme.name}`}
                        className="flex h-[28px] w-[28px] items-center justify-center rounded-full text-[#4a4b50] transition hover:bg-black/[0.05]"
                      >
                        <FilePenLine className="h-[17px] w-[17px]" strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteApiScheme(scheme.id);
                        }}
                        aria-label={`删除 ${scheme.name}`}
                        className="flex h-[28px] w-[28px] items-center justify-center rounded-full text-[#4a4b50] transition hover:bg-[#feeceb] hover:text-[#d93025]"
                      >
                        <Trash2 className="h-[17px] w-[17px]" strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Figure 2: Edit Configuration Bottom Sheet Modal */}
        {editingScheme && (
          <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/30 backdrop-blur-[1px]">
            <div className="flex max-h-[90%] w-full flex-col overflow-hidden rounded-t-[28px] bg-[#fafafa] shadow-2xl">
              {/* Sheet Header */}
              <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-black/[0.05] bg-white px-4">
                <button
                  type="button"
                  onClick={() => setEditingScheme(null)}
                  aria-label="取消"
                  className="flex h-[36px] w-[36px] items-center justify-center rounded-full text-[#8e8e93] transition hover:bg-black/[0.04]"
                >
                  <X className="h-[20px] w-[20px]" strokeWidth={2} />
                </button>
                <h2 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#111113]">
                  {isCreatingScheme ? '新增配置' : '编辑配置'}
                </h2>
                <button
                  type="button"
                  onClick={handleSaveApiScheme}
                  aria-label="保存配置"
                  className="flex h-[36px] w-[36px] items-center justify-center rounded-full text-[#4a4b50] transition hover:bg-black/[0.04]"
                >
                  <Check className="h-[20px] w-[20px]" strokeWidth={2.2} />
                </button>
              </div>

              {/* Scrollable Form */}
              <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-4">
                <div className="flex flex-col gap-3.5">
                  {/* Name */}
                  <div>
                    <label
                      htmlFor="api-cfg-name"
                      className="block text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6f75]"
                    >
                      配置名称 (Name)
                    </label>
                    <input
                      id="api-cfg-name"
                      type="text"
                      value={editingScheme.name}
                      onChange={(e) =>
                        setEditingScheme({
                          ...editingScheme,
                          name: e.target.value,
                        })
                      }
                      placeholder="例如：OpenAI 官方"
                      className="mt-1.5 h-[46px] w-full rounded-[14px] bg-[#efeff2] px-3.5 text-[calc(15px*var(--os-font-scale,1))] text-[#111113] placeholder-[#a0a1a7] focus:outline-none"
                    />
                  </div>

                  {/* Provider */}
                  <div>
                    <label
                      htmlFor="api-cfg-provider"
                      className="block text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6f75]"
                    >
                      服务商 (Provider)
                    </label>
                    <div className="relative mt-1.5">
                      <select
                        id="api-cfg-provider"
                        value={editingScheme.provider}
                        onChange={(e) => {
                          const nextProvider = e.target.value as ApiProviderType;
                          setEditingScheme({
                            ...editingScheme,
                            provider: nextProvider,
                            model:
                              PROVIDER_DEFAULT_MODELS[nextProvider]?.[0] ??
                              editingScheme.model,
                          });
                          setFetchedModels([]);
                        }}
                        className="h-[46px] w-full appearance-none rounded-[14px] bg-[#efeff2] pl-3.5 pr-9 text-[calc(15px*var(--os-font-scale,1))] text-[#111113] focus:outline-none"
                      >
                        <option value="OpenAI">OpenAI</option>
                        <option value="Gemini">Gemini</option>
                        <option value="Anthropic">Anthropic</option>
                        <option value="DeepSeek">DeepSeek</option>
                        <option value="OpenAI-compatible">
                          OpenAI-compatible
                        </option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e6f75]" />
                    </div>
                  </div>

                  {/* Base URL */}
                  <div>
                    <label
                      htmlFor="api-cfg-baseurl"
                      className="block text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6f75]"
                    >
                      Base URL （可选，留空用官方端点）
                    </label>
                    <input
                      id="api-cfg-baseurl"
                      type="text"
                      value={editingScheme.baseUrl}
                      onChange={(e) =>
                        setEditingScheme({
                          ...editingScheme,
                          baseUrl: e.target.value,
                        })
                      }
                      placeholder="默认用官方端点，留空即可"
                      className="mt-1.5 h-[46px] w-full rounded-[14px] bg-[#efeff2] px-3.5 text-[calc(15px*var(--os-font-scale,1))] text-[#111113] placeholder-[#a0a1a7] focus:outline-none"
                    />
                  </div>

                  {/* API Key */}
                  <div>
                    <label
                      htmlFor="api-cfg-key"
                      className="block text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6f75]"
                    >
                      API Key
                    </label>
                    <input
                      id="api-cfg-key"
                      type="password"
                      autoComplete="off"
                      value={editingScheme.apiKey}
                      onChange={(e) =>
                        setEditingScheme({
                          ...editingScheme,
                          apiKey: e.target.value,
                        })
                      }
                      placeholder="sk-..."
                      className="mt-1.5 h-[46px] w-full rounded-[14px] bg-[#efeff2] px-3.5 text-[calc(15px*var(--os-font-scale,1))] text-[#111113] placeholder-[#a0a1a7] focus:outline-none"
                    />
                  </div>

                    {/* Default Model Select instead of input */}
                    <div>
                      <label
                        htmlFor="api-cfg-model"
                        className="block text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6f75]"
                      >
                        选择模型 (Select Model)
                      </label>
                      <div className="relative mt-1.5">
                        <select
                          id="api-cfg-model"
                          value={editingScheme.model}
                          onChange={(e) =>
                            setEditingScheme({
                              ...editingScheme,
                              model: e.target.value,
                            })
                          }
                          className="h-[46px] w-full appearance-none rounded-[14px] bg-[#efeff2] pl-3.5 pr-9 text-[calc(15px*var(--os-font-scale,1))] text-[#111113] focus:outline-none"
                        >
                          <option value={editingScheme.model}>
                            {editingScheme.model || '未选择'}
                          </option>
                          {fetchedModels
                            .filter((m) => m !== editingScheme.model)
                            .map((modelName) => (
                              <option key={modelName} value={modelName}>
                                {modelName}
                              </option>
                            ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e6f75]" />
                      </div>
                      
                      {fetchedModels.length === 0 && (
                        <div className="mt-2 text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                          请先填写 API Key 并点击拉取模型列表，拉取成功后自动加载可用模型
                        </div>
                      )}
                    </div>

                  {/* Fetch Models & Test Connection Buttons */}
                  <div className="mt-1 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handleFetchModels}
                      className="flex h-[46px] items-center justify-center gap-2 rounded-[14px] border border-black/[0.05] bg-white text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition active:scale-[0.98]"
                    >
                      <RefreshCw className="h-[16px] w-[16px]" strokeWidth={2} />
                      <span>拉取模型列表</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleTestApiConnection}
                      disabled={isTestingConnection}
                      className="flex h-[46px] items-center justify-center gap-2 rounded-[14px] bg-[#22c55e] text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-white shadow-[0_6px_16px_rgba(34,197,94,0.28)] transition active:scale-[0.98] disabled:opacity-60"
                    >
                      <Radio className="h-[16px] w-[16px]" strokeWidth={2.1} />
                      <span>{isTestingConnection ? '测试中...' : '测试连接'}</span>
                    </button>
                  </div>

                  {apiModalFeedback && (
                    <div
                      className={`rounded-[12px] px-3.5 py-2.5 text-[calc(12.5px*var(--os-font-scale,1))] ${
                        apiModalFeedback.type === 'err'
                          ? 'bg-[#feeceb] text-[#d93025]'
                          : apiModalFeedback.type === 'ok'
                            ? 'bg-[#e8f8ee] text-[#15803d]'
                            : 'bg-[#efeff2] text-[#4a4b50]'
                      }`}
                    >
                      {apiModalFeedback.text}
                    </div>
                  )}

                  {/* Feature Toggle Cards */}
                  <div className="mt-1 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3 rounded-[18px] border border-black/[0.04] bg-white px-4 py-3.5 shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
                      <div className="min-w-0">
                        <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                          启用原生工具调用
                        </div>
                        <p className="mt-1 text-[calc(12px*var(--os-font-scale,1))] leading-relaxed text-[#8e8e93]">
                          开启后自动选择该服务商可用的原生工具格式（当前：{editingScheme.provider}-compatible）；关闭后使用文本动作协议。
                        </p>
                      </div>
                      <GreenToggle
                        checked={editingScheme.enableNativeTools}
                        onChange={(next) =>
                          setEditingScheme({
                            ...editingScheme,
                            enableNativeTools: next,
                          })
                        }
                        label="启用原生工具调用"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-[18px] border border-black/[0.04] bg-white px-4 py-3.5 shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
                      <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                        启用图像识别
                      </div>
                      <GreenToggle
                        checked={editingScheme.enableVision}
                        onChange={(next) =>
                          setEditingScheme({
                            ...editingScheme,
                            enableVision: next,
                          })
                        }
                        label="启用图像识别"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-[18px] border border-black/[0.04] bg-white px-4 py-3.5 shadow-[0_1px_6px_rgba(0,0,0,0.02)]">
                      <div className="min-w-0">
                        <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                          防胡言乱语
                        </div>
                        <p className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                          防止没有用户输入时胡言乱语
                        </p>
                      </div>
                      <GreenToggle
                        checked={editingScheme.antiGibberish}
                        onChange={(next) =>
                          setEditingScheme({
                            ...editingScheme,
                            antiGibberish: next,
                          })
                        }
                        label="防胡言乱语"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {toastMsg && (
          <div className="pointer-events-none absolute bottom-8 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#1c1c1e]/90 px-4 py-2 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-white shadow-lg">
            {toastMsg}
          </div>
        )}
      </div>
    );
  }

  if (subPage === 'notifications') {
    return (
      <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#fcfcfd] text-[#111113]">
        {renderSubPageHeader('消息推送')}

        <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 pb-10 pt-3">
          <div className="flex items-center justify-between rounded-[22px] bg-[#f2f2f4] px-4 py-3.5">
            <div>
              <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                允许消息推送
              </div>
              <div className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                开启微信及日常互动横幅提示
              </div>
            </div>
            <ToggleSwitch
              checked={settings.pushEnabled}
              onChange={(next) => updateSettings({pushEnabled: next})}
              label="允许消息推送"
            />
          </div>

          <div className="flex items-center justify-between rounded-[22px] bg-[#f2f2f4] px-4 py-3.5">
            <div>
              <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                角色主动联络提醒
              </div>
              <div className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                好友发起新话题时在桌面展示提醒
              </div>
            </div>
            <ToggleSwitch
              checked={settings.proactiveMessagePush}
              onChange={(next) => updateSettings({proactiveMessagePush: next})}
              label="角色主动联络提醒"
            />
          </div>

          <div className="flex items-center justify-between rounded-[22px] bg-[#f2f2f4] px-4 py-3.5">
            <div>
              <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                提示音反馈
              </div>
              <div className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                收到新回复时播放轻柔提示音
              </div>
            </div>
            <ToggleSwitch
              checked={settings.soundEnabled}
              onChange={(next) => updateSettings({soundEnabled: next})}
              label="提示音反馈"
            />
          </div>
        </div>
      </div>
    );
  }

  if (subPage === 'storage') {
    const totalBytes = storageDetails.reduce((s, d) => s + d.bytes, 0);
    return (
      <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#fcfcfd] text-[#111113]">
        {renderSubPageHeader('内存与储存')}

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-10 pt-3">
          <div className="rounded-[24px] bg-[#f2f2f4] p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-[calc(13px*var(--os-font-scale,1))] text-[#8e8e93]">本地已使用空间</span>
              <span className="text-[calc(20px*var(--os-font-scale,1))] font-semibold tabular-nums text-[#111113]">
                {formatBytes(totalBytes)} ({storagePercent}%)
              </span>
            </div>
            <div className="mt-3 h-[8px] w-full overflow-hidden rounded-full bg-black/[0.08]">
              <div
                className="h-full rounded-full bg-[#1c1c1e] transition-all"
                style={{width: `${Math.max(4, storagePercent)}%`}}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {storageDetails.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-[20px] bg-[#f2f2f4] px-4 py-3.5 text-[calc(14px*var(--os-font-scale,1))]"
              >
                <span className="font-medium text-[#111113]">{item.label}</span>
                <span className="tabular-nums text-[#8e8e93]">
                  {formatBytes(item.bytes)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleExportAllBackup}
              className="flex h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#1c1c1e] text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-white transition active:scale-[0.99]"
            >
              <Download className="h-4 w-4" />
              <span>导出全量本地数据备份</span>
            </button>

            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="flex h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#f2f2f4] text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#111113] transition hover:bg-[#eaeaee] active:scale-[0.99]"
            >
              <Upload className="h-4 w-4" />
              <span>从备份文件导入数据</span>
            </button>
            <input
              ref={importFileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportFileChange}
            />

            <button
              type="button"
              onClick={() => setConfirmClearModal(true)}
              className="flex h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#f2f2f4] text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#d93025] transition hover:bg-[#feeceb] active:scale-[0.99]"
            >
              <Trash2 className="h-4 w-4" />
              <span>清理临时缓存</span>
            </button>
          </div>
        </div>

        {confirmImportModal && (() => {
          const keys = Object.keys(confirmImportModal).filter((k) => k.startsWith('mini-phone-') || k === 'desktop_fullscreen_mode');
          return (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/35 px-6 backdrop-blur-[2px]">
              <div className="w-full max-w-[300px] rounded-[24px] bg-white p-5 text-center shadow-2xl">
                <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#111113]">
                  确认导入备份
                </h3>
                <p className="mt-2 text-[calc(13px*var(--os-font-scale,1))] leading-relaxed text-[#6e6f75]">
                  检测到 <span className="font-semibold text-[#111113]">{keys.length}</span> 条数据。导入将覆盖已有的同名本地数据，建议先导出当前数据作为备份。
                </p>
                <div className="mt-5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setConfirmImportModal(null)}
                    className="h-[40px] flex-1 rounded-full bg-[#f2f2f4] text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#4a4b50]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="h-[40px] flex-1 rounded-full bg-[#1c1c1e] text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-white"
                  >
                    确认导入
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {confirmClearModal && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/35 px-6 backdrop-blur-[2px]">
            <div className="w-full max-w-[300px] rounded-[24px] bg-white p-5 text-center shadow-2xl">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#111113]">
                清理临时缓存
              </h3>
              <p className="mt-2 text-[calc(13px*var(--os-font-scale,1))] leading-relaxed text-[#6e6f75]">
                将仅清理临时草稿状态，不会删除您已保存的档案、预设与世界书。
              </p>
              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmClearModal(false)}
                  className="h-[40px] flex-1 rounded-full bg-[#f2f2f4] text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#4a4b50]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleClearCaches}
                  className="h-[40px] flex-1 rounded-full bg-[#1c1c1e] text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-white"
                >
                  确认清理
                </button>
              </div>
            </div>
          </div>
        )}

        {toastMsg && (
          <div className="pointer-events-none absolute bottom-8 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#1c1c1e]/90 px-4 py-2 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-white shadow-lg">
            {toastMsg}
          </div>
        )}
      </div>
    );
  }

  if (subPage === 'privacy') {
    return (
      <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#fcfcfd] text-[#111113]">
        {renderSubPageHeader('隐私权限')}

        <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 pb-10 pt-3">
          <div className="flex items-center justify-between rounded-[22px] bg-[#f2f2f4] px-4 py-3.5">
            <div>
              <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                锁屏隐藏消息正文
              </div>
              <div className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                锁屏状态下仅显示联系人名称
              </div>
            </div>
            <ToggleSwitch
              checked={settings.hideLockDetails}
              onChange={(next) => updateSettings({hideLockDetails: next})}
              label="锁屏隐藏消息正文"
            />
          </div>

          <div className="flex items-center justify-between rounded-[22px] bg-[#f2f2f4] px-4 py-3.5">
            <div>
              <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                数据仅保存在本地设备
              </div>
              <div className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                人设档案、世界书与预设优先存储于本地浏览器
              </div>
            </div>
            <ToggleSwitch
              checked={settings.localOnlyMode}
              onChange={(next) => updateSettings({localOnlyMode: next})}
              label="数据仅保存在本地设备"
            />
          </div>

          <div className="rounded-[22px] bg-[#f2f2f4] px-4 py-3.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                  提示词查看器悬浮球
                </div>
                <div className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                  开启后在桌面生成可拖拽悬浮球，点击可查看 AI 返回内容
                </div>
              </div>
              <ToggleSwitch
                checked={Boolean(settings.promptViewerEnabled)}
                onChange={(next) => updateSettings({promptViewerEnabled: next})}
                label="提示词查看器悬浮球"
              />
            </div>

            {settings.promptViewerEnabled && (
              <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-3">
                <span className="text-[calc(13.5px*var(--os-font-scale,1))] text-[#4a4c52]">
                  悬浮球位置
                </span>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.setItem(
                        'mini-phone-floating-ball-pos',
                        JSON.stringify({x: 50, y: 50}),
                      );
                    } catch {
                      // ignore
                    }
                    window.dispatchEvent(new CustomEvent('mini-phone:reset-floating-ball-pos'));
                    showToast('已重置悬浮球到页面中央');
                  }}
                  className="rounded-full bg-white px-3.5 py-1.5 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#111113] shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition active:scale-95"
                >
                  重置到中央
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (subPage === 'about') {
    return (
      <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#fcfcfd] text-[#111113]">
        {renderSubPageHeader('关于本机')}

        <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 pb-10 pt-3">
          <div className="rounded-[24px] bg-[#f2f2f4] p-4">
            <div className="flex items-center justify-between py-1">
              <span className="text-[calc(14px*var(--os-font-scale,1))] text-[#8e8e93]">系统版本</span>
              <span className="text-[calc(14px*var(--os-font-scale,1))] font-medium tabular-nums text-[#111113]">
                v1.0
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-black/[0.05] pt-2.5">
              <span className="text-[calc(14px*var(--os-font-scale,1))] text-[#8e8e93]">运行模式</span>
              <span className="text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#111113]">
                {isInstalled ? '主屏幕应用 (PWA)' : '网页工作区'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onLock}
            className="mt-2 flex h-[52px] w-full items-center justify-between rounded-full bg-[#f2f2f4] px-4 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113] transition hover:bg-[#eaeaee] active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <Lock className="h-[18px] w-[18px] text-[#8e8e93]" />
              <span>立即锁定屏幕</span>
            </span>
            <ChevronRight className="h-[16px] w-[16px] text-[#b4b5bc]" />
          </button>

          <button
            type="button"
            onClick={onReplaySplash}
            className="flex h-[52px] w-full items-center justify-between rounded-full bg-[#f2f2f4] px-4 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113] transition hover:bg-[#eaeaee] active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <RotateCcw className="h-[18px] w-[18px] text-[#8e8e93]" />
              <span>重新预览开机加载页</span>
            </span>
            <ChevronRight className="h-[16px] w-[16px] text-[#b4b5bc]" />
          </button>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="flex h-[52px] w-full items-center justify-between rounded-full bg-[#1c1c1e] px-4 text-[calc(15px*var(--os-font-scale,1))] font-medium text-white transition active:scale-[0.99]"
            >
              <span className="flex items-center gap-3">
                <Download className="h-[18px] w-[18px]" />
                <span>安装到主屏幕</span>
              </span>
              <ChevronRight className="h-[16px] w-[16px] text-white/70" />
            </button>
          )}

          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="flex h-[52px] w-full items-center justify-between rounded-full bg-[#f2f2f4] px-4 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113] transition hover:bg-[#eaeaee] active:scale-[0.99]"
            >
              <span className="flex items-center gap-3">
                <Download className="h-[18px] w-[18px] text-[#8e8e93]" />
                <span>添加到 iPhone 主屏幕</span>
              </span>
              <ChevronRight className="h-[16px] w-[16px] text-[#b4b5bc]" />
            </button>
          )}
        </div>

        {showIOSGuide && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 px-6 backdrop-blur-[2px]">
            <div className="w-full max-w-[300px] rounded-[24px] bg-white p-5 text-center shadow-2xl">
              <h4 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#111113]">
                添加到主屏幕
              </h4>
              <p className="mt-3 text-[calc(13px*var(--os-font-scale,1))] leading-relaxed text-[#6e6f75]">
                1. 点击 Safari 底部的「分享」按钮。
                <br />
                2. 下滑并选择「添加到主屏幕」。
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 h-[40px] w-full rounded-full bg-[#1c1c1e] text-[calc(14px*var(--os-font-scale,1))] font-medium text-white"
              >
                知道了
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#fcfcfd] text-[#111113]">
      {/* Top Bar */}
      <div className="shrink-0 px-5 pt-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="返回主屏幕"
          className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#f2f2f4] text-[#1c1c1e] transition hover:bg-[#e8e8ec] active:scale-95"
        >
          <ChevronLeft className="h-[20px] w-[20px]" strokeWidth={2} />
        </button>

        <div className="mt-4">
          <div className="text-[calc(11px*var(--os-font-scale,1))] font-medium tracking-[0.16em] text-[#9b9ca2]">
            PREFERENCES
          </div>
          <h1 className="mt-0.5 text-[calc(30px*var(--os-font-scale,1))] font-bold tracking-tight text-[#111113]">
            设置
          </h1>
        </div>

        {/* Search Input Pill */}
        <div className="mt-4 flex h-[44px] items-center gap-2.5 rounded-full bg-[#f2f2f4] px-4">
          <Search className="h-[16px] w-[16px] shrink-0 text-[#9b9ca2]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索设置"
            aria-label="搜索设置"
            className="w-full bg-transparent text-[calc(14.5px*var(--os-font-scale,1))] text-[#111113] placeholder-[#9b9ca2] focus:outline-none"
          />
        </div>
      </div>

      {/* Scrollable Sections */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-10 pt-6">
        {visibleGeneral.length > 0 && (
          <section>
            <h2 className="px-1 text-[calc(11px*var(--os-font-scale,1))] font-medium tracking-[0.14em] text-[#9b9ca2]">
              GENERAL
            </h2>
            <div className="mt-2.5 flex flex-col gap-2.5">
              {visibleGeneral.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSubPage(item.id)}
                    className="flex h-[54px] w-full items-center justify-between gap-3 rounded-full bg-[#f2f2f4] px-4 text-left transition hover:bg-[#ebebee] active:scale-[0.99]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon
                        className="h-[18px] w-[18px] shrink-0 text-[#9b9ca2]"
                        strokeWidth={1.8}
                      />
                      <span className="truncate text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                        {item.label}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[calc(13.5px*var(--os-font-scale,1))] text-[#9b9ca2]">
                      {item.value && <span>{item.value}</span>}
                      <ChevronRight
                        className="h-[15px] w-[15px] text-[#b8b9c0]"
                        strokeWidth={2}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {visibleSystem.length > 0 && (
          <section className={visibleGeneral.length > 0 ? 'mt-6' : ''}>
            <h2 className="px-1 text-[calc(11px*var(--os-font-scale,1))] font-medium tracking-[0.14em] text-[#9b9ca2]">
              SYSTEM
            </h2>
            <div className="mt-2.5 flex flex-col gap-2.5">
              {visibleSystem.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSubPage(item.id)}
                    className="flex h-[54px] w-full items-center justify-between gap-3 rounded-full bg-[#f2f2f4] px-4 text-left transition hover:bg-[#ebebee] active:scale-[0.99]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon
                        className="h-[18px] w-[18px] shrink-0 text-[#9b9ca2]"
                        strokeWidth={1.8}
                      />
                      <span className="truncate text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#111113]">
                        {item.label}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[calc(13.5px*var(--os-font-scale,1))] tabular-nums text-[#9b9ca2]">
                      {item.value && <span>{item.value}</span>}
                      <ChevronRight
                        className="h-[15px] w-[15px] text-[#b8b9c0]"
                        strokeWidth={2}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {visibleGeneral.length === 0 && visibleSystem.length === 0 && (
          <div className="py-12 text-center text-[calc(14px*var(--os-font-scale,1))] text-[#9b9ca2]">
            没有找到匹配的设置项
          </div>
        )}
      </div>
    </div>
  );
};
