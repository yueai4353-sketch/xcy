import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderPlus,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  loadWorldbookStoreAsync,
  loadWorldbookStoreSync,
  parseImportedWorldbookJson,
  saveWorldbookStore,
  WorldbookAppScope,
  WorldbookEntry,
  WorldbookItem,
  WorldbookStoreData,
  WorldbookTriggerMode,
} from '../../utils/worldbookStorage';

interface WorldbookAppProps {
  onClose: () => void;
}

export const WorldbookApp: React.FC<WorldbookAppProps> = ({onClose}) => {
  const [store, setStore] = useState<WorldbookStoreData>(() =>
    loadWorldbookStoreSync(),
  );
  const [activeGroupId, setActiveGroupId] = useState<string>('all');
  const [activeWorldbookId, setActiveWorldbookId] = useState<string | null>(
    null,
  );
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newWbName, setNewWbName] = useState('');
  const [newWbDesc, setNewWbDesc] = useState('');
  const [newWbGroupId, setNewWbGroupId] = useState<string>('');

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  const [showImportModal, setShowImportModal] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showNewEntryModal, setShowNewEntryModal] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftKeysText, setDraftKeysText] = useState('');
  const [draftTriggerMode, setDraftTriggerMode] =
    useState<WorldbookTriggerMode>('keyword');
  const [draftAppScope, setDraftAppScope] =
    useState<WorldbookAppScope>('all');
  const [draftPosition, setDraftPosition] = useState<
    'before_char' | 'after_char'
  >('before_char');
  const [draftContent, setDraftContent] = useState('');

  useEffect(() => {
    let active = true;
    void loadWorldbookStoreAsync().then((loaded) => {
      if (!active) return;
      setStore(loaded);
    });
    return () => {
      active = false;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
    }, 2000);
  };

  const commitStore = (next: WorldbookStoreData) => {
    setStore(next);
    void saveWorldbookStore(next);
  };

  const activeWorldbook = useMemo(
    () =>
      activeWorldbookId
        ? store.worldbooks.find((wb) => wb.id === activeWorldbookId) ?? null
        : null,
    [store.worldbooks, activeWorldbookId],
  );

  const filteredWorldbooks = useMemo(() => {
    if (activeGroupId === 'all') return store.worldbooks;
    if (activeGroupId === 'ungrouped') {
      return store.worldbooks.filter((wb) => !wb.groupId);
    }
    return store.worldbooks.filter((wb) => wb.groupId === activeGroupId);
  }, [store.worldbooks, activeGroupId]);

  const getGroupName = (groupId: string | null): string => {
    if (!groupId) return '未分组';
    return store.groups.find((g) => g.id === groupId)?.name || '未分组';
  };

  const handleCreateWorldbook = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newWbName.trim();
    if (!trimmed) return;
    const now = Date.now();
    const item: WorldbookItem = {
      id: `wb-${now}`,
      name: trimmed,
      description: newWbDesc.trim(),
      groupId: newWbGroupId || null,
      enabled: true,
      entries: [],
      updatedAt: now,
    };
    commitStore({
      ...store,
      worldbooks: [item, ...store.worldbooks],
    });
    setNewWbName('');
    setNewWbDesc('');
    setNewWbGroupId('');
    setShowCreateModal(false);
    setActiveWorldbookId(item.id);
    showToast('已创建世界书');
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    const newGroup = {
      id: `wb-group-${Date.now()}`,
      name: trimmed,
      createdAt: Date.now(),
    };
    commitStore({
      ...store,
      groups: [...store.groups, newGroup],
    });
    setNewGroupName('');
    setShowGroupModal(false);
    setActiveGroupId(newGroup.id);
    showToast(`已创建分组「${trimmed}」`);
  };

  const handleDeleteGroup = (groupId: string) => {
    commitStore({
      groups: store.groups.filter((g) => g.id !== groupId),
      worldbooks: store.worldbooks.map((wb) =>
        wb.groupId === groupId ? {...wb, groupId: null} : wb,
      ),
    });
    if (activeGroupId === groupId) {
      setActiveGroupId('all');
    }
    showToast('已删除分组');
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setImportError('');
    if (!importJsonText.trim()) {
      setImportError('请选择 JSON 文件或粘贴世界书内容');
      return;
    }
    try {
      const imported = parseImportedWorldbookJson(importJsonText);
      commitStore({
        ...store,
        worldbooks: [imported, ...store.worldbooks],
      });
      setImportJsonText('');
      setShowImportModal(false);
      setActiveWorldbookId(imported.id);
      showToast(`已导入「${imported.name}」`);
    } catch {
      setImportError('JSON 格式无效，请检查内容后重试');
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      try {
        const fallbackName = file.name.replace(/\.json$/i, '') || '导入的世界书';
        const imported = parseImportedWorldbookJson(reader.result, fallbackName);
        commitStore({
          ...store,
          worldbooks: [imported, ...store.worldbooks],
        });
        setImportJsonText('');
        setImportError('');
        setShowImportModal(false);
        setActiveWorldbookId(imported.id);
        showToast(`已导入「${imported.name}」`);
      } catch {
        setImportJsonText(reader.result);
        setImportError('文件解析失败，请确认是有效的世界书 JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const updateWorldbook = (
    id: string,
    updater: (wb: WorldbookItem) => WorldbookItem,
  ) => {
    commitStore({
      ...store,
      worldbooks: store.worldbooks.map((wb) =>
        wb.id === id ? {...updater(wb), updatedAt: Date.now()} : wb,
      ),
    });
  };

  const handleDeleteWorldbook = (id: string) => {
    commitStore({
      ...store,
      worldbooks: store.worldbooks.filter((wb) => wb.id !== id),
    });
    if (activeWorldbookId === id) {
      setActiveWorldbookId(null);
    }
    showToast('已删除世界书');
  };

  const handleExportWorldbook = (wb: WorldbookItem) => {
    const payload = JSON.stringify(
      {
        name: wb.name,
        description: wb.description,
        enabled: wb.enabled,
        entries: wb.entries,
      },
      null,
      2,
    );
    const blob = new Blob([payload], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${wb.name || 'worldbook'}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('已导出世界书 JSON');
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorldbook) return;
    const title = draftTitle.trim() || '新词条';
    const keys = draftKeysText
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const entry: WorldbookEntry = {
      id: `wb-entry-${Date.now()}`,
      title,
      keys,
      content: draftContent.trim(),
      enabled: true,
      triggerMode: draftTriggerMode,
      appScope: draftAppScope,
      order: activeWorldbook.entries.length + 1,
      position: draftPosition,
    };
    updateWorldbook(activeWorldbook.id, (wb) => ({
      ...wb,
      entries: [...wb.entries, entry],
    }));
    setDraftTitle('');
    setDraftKeysText('');
    setDraftTriggerMode('keyword');
    setDraftAppScope('all');
    setDraftPosition('before_char');
    setDraftContent('');
    setShowNewEntryModal(false);
    setExpandedEntryId(entry.id);
    showToast('已新增世界书词条');
  };

  const handleUpdateEntry = (
    entryId: string,
    patch: Partial<WorldbookEntry>,
  ) => {
    if (!activeWorldbook) return;
    updateWorldbook(activeWorldbook.id, (wb) => ({
      ...wb,
      entries: wb.entries.map((item) =>
        item.id === entryId ? {...item, ...patch} : item,
      ),
    }));
  };

  const handleMoveEntry = (entryId: string, dir: -1 | 1) => {
    if (!activeWorldbook) return;
    const list = [...activeWorldbook.entries];
    const idx = list.findIndex((item) => item.id === entryId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(target, 0, moved);
    const reordered = list.map((item, i) => ({...item, order: i + 1}));
    updateWorldbook(activeWorldbook.id, (wb) => ({
      ...wb,
      entries: reordered,
    }));
  };

  const handleDeleteEntry = (entryId: string) => {
    if (!activeWorldbook) return;
    updateWorldbook(activeWorldbook.id, (wb) => ({
      ...wb,
      entries: wb.entries.filter((item) => item.id !== entryId),
    }));
    if (expandedEntryId === entryId) setExpandedEntryId(null);
    showToast('已删除词条');
  };

  const openCreateModal = () => {
    setNewWbGroupId(
      activeGroupId !== 'all' && activeGroupId !== 'ungrouped'
        ? activeGroupId
        : '',
    );
    setShowCreateModal(true);
  };

  const renderDetailView = (wb: WorldbookItem) => (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f5f5f7] text-[#1c1c1e] px-5 pb-7 pt-11">
      <header className="relative z-20 flex h-[48px] shrink-0 items-center justify-between border-b border-black/[0.04] bg-white/85 px-4 backdrop-blur-md -mx-5 -mt-11 pt-11 mb-2">
        <button
          type="button"
          onClick={() => {
            setActiveWorldbookId(null);
            setExpandedEntryId(null);
          }}
          aria-label="返回世界书列表"
          className="glass-surface flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/75 active:scale-95"
        >
          <ChevronLeft className="h-[16px] w-[16px]" strokeWidth={2.2} />
          <span>返回</span>
        </button>

        <h1 className="max-w-[160px] truncate text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
          {wb.name}
        </h1>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleExportWorldbook(wb)}
            aria-label="导出世界书"
            className="flex min-h-[38px] items-center gap-1 rounded-full bg-[#f2f2f5] px-3 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#e8e8ec] active:scale-95"
          >
            <Download className="h-[14px] w-[14px]" />
            <span>导出</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewEntryModal(true)}
            className="flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-full bg-[#111113] px-3.5 text-[calc(12.5px*var(--os-font-scale,1))] font-semibold text-white shadow-sm transition active:scale-95"
          >
            <Plus className="h-[14px] w-[14px]" />
            <span>新增词条</span>
          </button>
        </div>
      </header>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-4">
        {/* Basic Worldbook Info Card */}
        <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="wb-name-input"
                className="block text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#8e8e93]"
              >
                世界书名称
              </label>
              <input
                id="wb-name-input"
                type="text"
                value={wb.name}
                onChange={(e) =>
                  updateWorldbook(wb.id, (prev) => ({
                    ...prev,
                    name: e.target.value,
                  }))
                }
                className="mt-1 w-full bg-transparent text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e] focus:outline-none"
              />
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={wb.enabled}
              aria-label="启用该世界书"
              onClick={() =>
                updateWorldbook(wb.id, (prev) => ({
                  ...prev,
                  enabled: !prev.enabled,
                }))
              }
              className={`relative h-[28px] w-[48px] shrink-0 rounded-full transition-colors ${
                wb.enabled ? 'bg-[#34c759]' : 'bg-[#d1d1d6]'
              }`}
            >
              <span
                className={`absolute top-[2px] h-[24px] w-[24px] rounded-full bg-white shadow transition-transform ${
                  wb.enabled ? 'left-[22px]' : 'left-[2px]'
                }`}
              />
            </button>
          </div>

          <textarea
            value={wb.description}
            onChange={(e) =>
              updateWorldbook(wb.id, (prev) => ({
                ...prev,
                description: e.target.value,
              }))
            }
            rows={2}
            placeholder="添加世界书简介或适用背景说明..."
            className="mt-3 w-full resize-none rounded-[12px] bg-[#f5f5f7] px-3 py-2.5 text-[calc(13px*var(--os-font-scale,1))] text-[#3a3b40] placeholder-[#a0a1a7] focus:outline-none"
          />

          <div className="mt-3 flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2 text-[calc(13px*var(--os-font-scale,1))] text-[#6e6f75]">
              <span>所属分组</span>
              <select
                value={wb.groupId ?? ''}
                onChange={(e) =>
                  updateWorldbook(wb.id, (prev) => ({
                    ...prev,
                    groupId: e.target.value || null,
                  }))
                }
                aria-label="所属分组"
                className="rounded-[10px] bg-[#f2f2f5] px-2.5 py-1.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
              >
                <option value="">未分组</option>
                {store.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleDeleteWorldbook(wb.id)}
              className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#d93025] transition hover:bg-[#feeceb]"
            >
              <Trash2 className="h-[13.5px] w-[13.5px]" />
              <span>删除</span>
            </button>
          </div>
        </section>

        {/* Entries Header */}
        <div className="mt-5 flex items-center justify-between px-1">
          <h2 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
            设定词条（{wb.entries.length}）
          </h2>
          <span className="text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
            {wb.enabled ? '已全局开启' : '当前已暂停'}
          </span>
        </div>

        {/* Entries List */}
        {wb.entries.length === 0 ? (
          <div className="mt-3 flex flex-col items-center rounded-[22px] bg-white px-6 py-10 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
            <BookOpen className="h-7 w-7 text-[#9a9ba1]" strokeWidth={1.7} />
            <p className="mt-3 text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#4a4b50]">
              暂无设定词条
            </p>
            <p className="mt-1 text-[calc(12.5px*var(--os-font-scale,1))] text-[#8e8e93]">
              添加触发关键词与背景知识，AI 对话命中词汇时将自动注入。
            </p>
            <button
              type="button"
              onClick={() => setShowNewEntryModal(true)}
              className="mt-4 flex h-[40px] items-center gap-1.5 rounded-[12px] bg-[#434345] px-5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-white transition active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>添加第一个词条</span>
            </button>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-2.5">
            {wb.entries.map((entry, idx) => {
              const isExpanded = expandedEntryId === entry.id;
              return (
                <div
                  key={entry.id}
                  className="overflow-hidden rounded-[20px] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
                >
                  <div className="flex items-center justify-between gap-2.5 px-3.5 py-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedEntryId((prev) =>
                          prev === entry.id ? null : entry.id,
                        )
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <ChevronRight
                          className={`h-[14px] w-[14px] shrink-0 text-[#8e8e93] transition-transform ${
                            isExpanded ? 'rotate-90' : ''
                          }`}
                        />
                        <span className="truncate text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                          {entry.title}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 pl-[19px] text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
                        <span>
                          {entry.triggerMode === 'constant'
                            ? '常驻激活'
                            : entry.keys.length > 0
                              ? `关键词: ${entry.keys.slice(0, 3).join('、')}`
                              : '未设关键词'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.appScope === 'wechat'
                            ? '微信'
                            : entry.appScope === 'xiaohongshu'
                              ? '小红书'
                              : '全部 App'}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={entry.enabled}
                      aria-label={`开关 ${entry.title}`}
                      onClick={() =>
                        handleUpdateEntry(entry.id, {enabled: !entry.enabled})
                      }
                      className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors ${
                        entry.enabled ? 'bg-[#34c759]' : 'bg-[#d1d1d6]'
                      }`}
                    >
                      <span
                        className={`absolute top-[2px] h-[22px] w-[22px] rounded-full bg-white shadow transition-transform ${
                          entry.enabled ? 'left-[20px]' : 'left-[2px]'
                        }`}
                      />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-dashed border-black/[0.08] px-3.5 pb-4 pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={entry.title}
                          onChange={(e) =>
                            handleUpdateEntry(entry.id, {title: e.target.value})
                          }
                          placeholder="词条名称"
                          className="min-w-0 flex-1 bg-transparent text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveEntry(entry.id, -1)}
                            aria-label="上移"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#f4f4f6] text-[#55575d] disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === wb.entries.length - 1}
                            onClick={() => handleMoveEntry(entry.id, 1)}
                            aria-label="下移"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#f4f4f6] text-[#55575d] disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(entry.id)}
                            aria-label="删除词条"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#feeceb] text-[#d93025]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-[14px] bg-[#f5f5f7] p-3">
                        <div>
                          <label className="block text-[calc(11.5px*var(--os-font-scale,1))] text-[#8e8e93]">
                            触发模式
                          </label>
                          <select
                            value={entry.triggerMode}
                            onChange={(e) =>
                              handleUpdateEntry(entry.id, {
                                triggerMode: e.target
                                  .value as WorldbookTriggerMode,
                              })
                            }
                            className="mt-1 w-full bg-transparent text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                          >
                            <option value="keyword">关键词触发</option>
                            <option value="constant">常驻激活</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[calc(11.5px*var(--os-font-scale,1))] text-[#8e8e93]">
                            适用范围
                          </label>
                          <select
                            value={entry.appScope}
                            onChange={(e) =>
                              handleUpdateEntry(entry.id, {
                                appScope: e.target.value as WorldbookAppScope,
                              })
                            }
                            className="mt-1 w-full bg-transparent text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                          >
                            <option value="all">全部 App</option>
                            <option value="wechat">微信</option>
                            <option value="xiaohongshu">小红书</option>
                          </select>
                        </div>

                        {entry.triggerMode === 'keyword' && (
                          <div className="col-span-2">
                            <label className="block text-[calc(11.5px*var(--os-font-scale,1))] text-[#8e8e93]">
                              触发关键词（用逗号分隔）
                            </label>
                            <input
                              type="text"
                              value={entry.keys.join(', ')}
                              onChange={(e) =>
                                handleUpdateEntry(entry.id, {
                                  keys: e.target.value
                                    .split(/[,，]/)
                                    .map((k) => k.trim())
                                    .filter(Boolean),
                                })
                              }
                              placeholder="例如：咖啡店, 图书馆, 雨夜"
                              className="mt-1 w-full rounded-[10px] bg-white px-2.5 py-1.5 text-[calc(13px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
                            />
                          </div>
                        )}
                      </div>

                      <textarea
                        value={entry.content}
                        onChange={(e) =>
                          handleUpdateEntry(entry.id, {content: e.target.value})
                        }
                        rows={4}
                        placeholder="输入当该词条触发时插入给 AI 的世界观设定或记忆内容..."
                        className="mt-3 w-full resize-none rounded-[14px] bg-[#f5f5f7] p-3 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const isEmptyAll =
    store.worldbooks.length === 0 && store.groups.length === 0;

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f5f5f7] text-[#1c1c1e] px-5 pb-7 pt-11">
      {activeWorldbook ? (
        renderDetailView(activeWorldbook)
      ) : (
        <>
          {/* Top Navigation Bar matching IMG_6166 */}
          <header className="relative z-20 flex h-[48px] shrink-0 items-center justify-between border-b border-black/[0.04] bg-white/85 px-4 backdrop-blur-md -mx-5 -mt-11 pt-11 mb-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="返回主屏幕"
              className="glass-surface flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/75 active:scale-95"
            >
              <ChevronLeft className="h-[16px] w-[16px]" strokeWidth={2.2} />
              <span>返回</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setImportError('');
                  setShowImportModal(true);
                }}
                className="flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] shadow-[0_3px_12px_rgba(0,0,0,0.06)] transition hover:bg-[#fafafa] active:scale-95"
              >
                <Upload className="h-[15px] w-[15px] shrink-0" strokeWidth={2} />
                <span>导入世界书</span>
              </button>

              <button
                type="button"
                onClick={openCreateModal}
                className="flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0d0d0f] px-4 text-[calc(13.5px*var(--os-font-scale,1))] font-semibold text-white shadow-[0_6px_18px_rgba(0,0,0,0.22)] transition hover:bg-[#1f1f23] active:scale-95"
              >
                <Plus className="h-[15px] w-[15px] shrink-0" strokeWidth={2.3} />
                <span>新建世界书</span>
              </button>
            </div>
          </header>

          {/* Title & New Group Row */}
          <div className="flex shrink-0 items-center justify-between px-4 pb-2 pt-3">
            <h1 className="text-[calc(26px*var(--os-font-scale,1))] font-bold italic tracking-tight text-[#0c0c0e]">
              Worldbooks
            </h1>

            <button
              type="button"
              onClick={() => setShowGroupModal(true)}
              className="flex h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full border border-black/[0.06] bg-white px-3.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition hover:bg-[#fafafa] active:scale-95"
            >
              <FolderPlus
                className="h-[15px] w-[15px] shrink-0 text-[#4a4b50]"
                strokeWidth={1.9}
              />
              <span>新建分组</span>
            </button>
          </div>

          {/* Group Filter Tabs (when groups exist) */}
          {store.groups.length > 0 && (
            <div className="no-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto px-4 pb-2 pt-1">
              <button
                type="button"
                onClick={() => setActiveGroupId('all')}
                className={`h-[32px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[calc(12.5px*var(--os-font-scale,1))] font-medium transition ${
                  activeGroupId === 'all'
                    ? 'bg-[#1c1c1e] text-white'
                    : 'bg-white text-[#55575d] shadow-[0_1px_4px_rgba(0,0,0,0.04)]'
                }`}
              >
                全部 ({store.worldbooks.length})
              </button>

              {store.groups.map((group) => (
                <div key={group.id} className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveGroupId(group.id)}
                    className={`h-[32px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[calc(12.5px*var(--os-font-scale,1))] font-medium transition ${
                      activeGroupId === group.id
                        ? 'bg-[#1c1c1e] text-white'
                        : 'bg-white text-[#55575d] shadow-[0_1px_4px_rgba(0,0,0,0.04)]'
                    }`}
                  >
                    {group.name}
                  </button>
                  {activeGroupId === group.id && (
                    <button
                      type="button"
                      onClick={() => handleDeleteGroup(group.id)}
                      aria-label={`删除分组 ${group.name}`}
                      className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-white text-[#8e8e93] shadow-sm hover:text-[#d93025]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={() => setActiveGroupId('ungrouped')}
                className={`h-[32px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[calc(12.5px*var(--os-font-scale,1))] font-medium transition ${
                  activeGroupId === 'ungrouped'
                    ? 'bg-[#1c1c1e] text-white'
                    : 'bg-white text-[#55575d] shadow-[0_1px_4px_rgba(0,0,0,0.04)]'
                }`}
              >
                未分组
              </button>
            </div>
          )}

          {/* Main Body */}
          {isEmptyAll || filteredWorldbooks.length === 0 ? (
            <main className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
              <div className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-[#e6e6ea]">
                <BookOpen
                  className="h-[28px] w-[28px] text-[#3c3d42]"
                  strokeWidth={1.8}
                />
              </div>

              <h2 className="mt-4 text-[calc(16px*var(--os-font-scale,1))] font-medium text-[#4a4b50]">
                {store.worldbooks.length === 0
                  ? '没有世界书'
                  : '该分组下暂无世界书'}
              </h2>

              <p className="mt-2.5 max-w-[268px] text-[calc(13px*var(--os-font-scale,1))] leading-[1.6] text-[#8e8e93]">
                世界书用于为 AI 提供长期记忆和背景知识，当触发特定词汇时自动插入设定。
              </p>

              <button
                type="button"
                onClick={openCreateModal}
                className="mt-6 flex h-[44px] items-center justify-center gap-1.5 rounded-[14px] bg-[#434345] px-6 text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-white shadow-[0_6px_18px_rgba(0,0,0,0.14)] transition hover:bg-[#353537] active:scale-95"
              >
                <Plus className="h-[16px] w-[16px]" strokeWidth={2.2} />
                <span>新建世界书</span>
              </button>
            </main>
          ) : (
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-2">
              <div className="flex flex-col gap-3">
                {filteredWorldbooks.map((wb) => (
                  <div
                    key={wb.id}
                    className="flex items-center justify-between gap-3 rounded-[22px] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
                  >
                    <button
                      type="button"
                      role="switch"
                      aria-checked={wb.enabled}
                      aria-label={`开关 ${wb.name}`}
                      onClick={() =>
                        updateWorldbook(wb.id, (prev) => ({
                          ...prev,
                          enabled: !prev.enabled,
                        }))
                      }
                      className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors ${
                        wb.enabled ? 'bg-[#34c759]' : 'bg-[#d1d1d6]'
                      }`}
                    >
                      <span
                        className={`absolute top-[2px] h-[22px] w-[22px] rounded-full bg-white shadow transition-transform ${
                          wb.enabled ? 'left-[20px]' : 'left-[2px]'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveWorldbookId(wb.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                        {wb.name}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#8e8e93]">
                        <span className="tabular-nums">
                          {wb.entries.length} 条设定
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">
                          {getGroupName(wb.groupId)}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveWorldbookId(wb.id)}
                      aria-label={`打开 ${wb.name}`}
                      className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full text-[#8e8e93] transition hover:bg-black/[0.04]"
                    >
                      <ChevronRight className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Worldbook Modal */}
      {showCreateModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/35 px-5 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateWorldbook}
            className="w-full max-w-[330px] rounded-[26px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                新建世界书
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="关闭"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f4f6] text-[#55575d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <div>
                <label className="block text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6f75]">
                  世界书名称
                </label>
                <input
                  type="text"
                  required
                  value={newWbName}
                  onChange={(e) => setNewWbName(e.target.value)}
                  placeholder="例如：都市异能设定集"
                  className="mt-1.5 h-[42px] w-full rounded-[12px] bg-[#f4f4f6] px-3 text-[calc(14px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6f75]">
                  分组（可选）
                </label>
                <select
                  value={newWbGroupId}
                  onChange={(e) => setNewWbGroupId(e.target.value)}
                  className="mt-1.5 h-[42px] w-full rounded-[12px] bg-[#f4f4f6] px-3 text-[calc(14px*var(--os-font-scale,1))] text-[#1c1c1e] focus:outline-none"
                >
                  <option value="">未分组</option>
                  {store.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#6e6f75]">
                  简介说明（可选）
                </label>
                <textarea
                  rows={2}
                  value={newWbDesc}
                  onChange={(e) => setNewWbDesc(e.target.value)}
                  placeholder="简要描述世界书包含的背景知识..."
                  className="mt-1.5 w-full resize-none rounded-[12px] bg-[#f4f4f6] p-3 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="h-[42px] flex-1 rounded-[12px] bg-[#f2f2f5] text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#4a4b50]"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-[42px] flex-1 rounded-[12px] bg-[#1c1c1e] text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                创建
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Group Modal */}
      {showGroupModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/35 px-5 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateGroup}
            className="w-full max-w-[310px] rounded-[26px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                新建分组
              </h3>
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                aria-label="关闭"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f4f6] text-[#55575d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="输入分组名称，如：现代日常"
              className="mt-4 h-[42px] w-full rounded-[12px] bg-[#f4f4f6] px-3 text-[calc(14px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
            />

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="h-[42px] flex-1 rounded-[12px] bg-[#f2f2f5] text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#4a4b50]"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-[42px] flex-1 rounded-[12px] bg-[#1c1c1e] text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                确认创建
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Worldbook Modal */}
      {showImportModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/35 px-5 backdrop-blur-[2px]">
          <form
            onSubmit={handleImportSubmit}
            className="w-full max-w-[336px] rounded-[26px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                导入世界书
              </h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                aria-label="关闭"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f4f6] text-[#55575d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 flex h-[44px] w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-black/15 bg-[#f7f7f9] text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] transition hover:bg-[#efefef]"
            >
              <Upload className="h-4 w-4" />
              <span>从本地选择 JSON 文件</span>
            </button>

            <label className="mt-3 block text-[calc(12px*var(--os-font-scale,1))] text-[#8e8e93]">
              或直接粘贴世界书 JSON（支持酒馆 Lorebook 格式）
            </label>
            <textarea
              rows={5}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder='{"name": "世界书名称", "entries": [...]}'
              className="mt-1.5 w-full resize-none rounded-[12px] bg-[#f4f4f6] p-3 font-mono text-[calc(12px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
            />

            {importError && (
              <p className="mt-2 text-[calc(12px*var(--os-font-scale,1))] text-[#d93025]">{importError}</p>
            )}

            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="h-[42px] flex-1 rounded-[12px] bg-[#f2f2f5] text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#4a4b50]"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-[42px] flex-1 rounded-[12px] bg-[#1c1c1e] text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                导入
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Worldbook Entry Modal */}
      {showNewEntryModal && activeWorldbook && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/35 px-5 backdrop-blur-[2px]">
          <form
            onSubmit={handleAddEntry}
            className="w-full max-w-[336px] rounded-[26px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                新增世界书词条
              </h3>
              <button
                type="button"
                onClick={() => setShowNewEntryModal(false)}
                aria-label="关闭"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f4f6] text-[#55575d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <input
                type="text"
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="词条标题，如：街角咖啡馆"
                className="h-[42px] w-full rounded-[12px] bg-[#f4f4f6] px-3 text-[calc(14px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={draftTriggerMode}
                  onChange={(e) =>
                    setDraftTriggerMode(e.target.value as WorldbookTriggerMode)
                  }
                  className="h-[40px] rounded-[12px] bg-[#f4f4f6] px-2.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                >
                  <option value="keyword">关键词触发</option>
                  <option value="constant">常驻激活</option>
                </select>

                <select
                  value={draftAppScope}
                  onChange={(e) =>
                    setDraftAppScope(e.target.value as WorldbookAppScope)
                  }
                  className="h-[40px] rounded-[12px] bg-[#f4f4f6] px-2.5 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
                >
                  <option value="all">全部 App</option>
                  <option value="wechat">微信</option>
                  <option value="xiaohongshu">小红书</option>
                </select>
              </div>

              {draftTriggerMode === 'keyword' && (
                <input
                  type="text"
                  value={draftKeysText}
                  onChange={(e) => setDraftKeysText(e.target.value)}
                  placeholder="触发关键词（逗号分隔，如：咖啡, 拿铁）"
                  className="h-[40px] w-full rounded-[12px] bg-[#f4f4f6] px-3 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
                />
              )}

              <select
                value={draftPosition}
                onChange={(e) =>
                  setDraftPosition(
                    e.target.value as 'before_char' | 'after_char',
                  )
                }
                className="h-[40px] rounded-[12px] bg-[#f4f4f6] px-3 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e] focus:outline-none"
              >
                <option value="before_char">注入位置：角色设定前</option>
                <option value="after_char">注入位置：角色设定后</option>
              </select>

              <textarea
                rows={4}
                required
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                placeholder="输入词条触发时补充给 AI 的设定内容..."
                className="w-full resize-none rounded-[12px] bg-[#f4f4f6] p-3 text-[calc(13.5px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#a0a1a7] focus:outline-none"
              />
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowNewEntryModal(false)}
                className="h-[42px] flex-1 rounded-[12px] bg-[#f2f2f5] text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#4a4b50]"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-[42px] flex-1 rounded-[12px] bg-[#1c1c1e] text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                添加
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Toast Feedback */}
      {toastText && (
        <div className="pointer-events-none absolute bottom-8 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#1c1c1e]/90 px-4 py-2 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-white shadow-lg">
          {toastText}
        </div>
      )}
    </div>
  );
};
