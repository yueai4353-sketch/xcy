import React, {useState} from 'react';
import {ChevronLeft, ChevronRight, Trash2, User, X} from 'lucide-react';

export interface ConversationSettings {
  pinned?: boolean;
  muted?: boolean;
  remark?: string;
  onlinePresetId?: string;
  offlinePresetId?: string;
  worldbookIds?: string[];
  innerVoiceEnabled?: boolean;
  offlineMode?: boolean;
  offlineLocation?: string;
  offlineStartedAt?: number;
  offlineChatStyle?: 'narration' | 'novel';
  streamOutput?: boolean;
  offlineWriteMode?: 'char_only' | 'both';
  charPov?: 'first' | 'second' | 'third';
  userPov?: 'first' | 'second' | 'third';
  minWordCount?: number | null;
  dynamicSignatureEnabled?: boolean;
  // Generation parameters override
  temperature?: number;
  maxTokens?: number;
  contextTurns?: number;
  // AI Memory
  memoryMessageCount?: number;
  autoSummarize?: boolean;
  autoSummarizeTrigger?: number;
  memoryInjectionCount?: number;
  /** Index (exclusive) of the last summarized message in the messages array */
  summarizedUpTo?: number;
  // Chat font & color
  bubbleFontSize?: number;
  bubbleFontColor?: string;
  aiNarrationFontSize?: number;
  aiNarrationFontColor?: string;
  userNarrationFontSize?: number;
  userNarrationFontColor?: string;
  actionDescFontSize?: number;
  actionDescFontColor?: string;
  // AI Time Perception
  disableTimePerception?: boolean;
  aiTimezone?: string; // 'follow_user' | 'follow_char' | 'auto' | 'UTC+8' etc.
  customTimeEnabled?: boolean;
  customTimeValue?: number; // epoch ms
  // Work Mode (工作模式)
  workModeEnabled?: boolean;
  archivePermission?: boolean;
  worldbookPermission?: boolean;
}

export interface StoredPresetSummary {
  id: string;
  name: string;
  description?: string;
}

const PRESET_STORAGE_KEY = 'mini-phone-preset-v1';

export function loadPresetOptions(): {
  activePresetId: string;
  presets: StoredPresetSummary[];
} {
  const fallback: StoredPresetSummary[] = [
    {
      id: 'preset-default',
      name: '默认预设',
      description: '内置聊天预设，包含线上聊天所需的标准功能条目。',
    },
  ];
  try {
    const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) {
      return {activePresetId: 'preset-default', presets: fallback};
    }
    const parsed = JSON.parse(raw) as {
      activePresetId?: string;
      presets?: Array<{id?: string; name?: string; description?: string}>;
    };
    const list = Array.isArray(parsed.presets)
      ? parsed.presets
          .filter(
            (p): p is StoredPresetSummary =>
              Boolean(p && typeof p.id === 'string' && typeof p.name === 'string'),
          )
      : [];
    if (list.length === 0) {
      return {activePresetId: 'preset-default', presets: fallback};
    }
    return {
      activePresetId: parsed.activePresetId || list[0].id,
      presets: list,
    };
  } catch {
    return {activePresetId: 'preset-default', presets: fallback};
  }
}

const CHAT_SETTINGS_STORAGE_KEY = 'mini-phone-chat-settings-v1';

export function loadAllChatSettings(): Record<string, ConversationSettings> {
  try {
    const raw = window.localStorage.getItem(CHAT_SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ConversationSettings>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAllChatSettings(
  settings: Record<string, ConversationSettings>,
): void {
  try {
    window.localStorage.setItem(
      CHAT_SETTINGS_STORAGE_KEY,
      JSON.stringify(settings),
    );
  } catch {
    // Ignore storage errors
  }
}

interface ChatSettingsPageProps {
  contactName: string;
  contactAvatar: string;
  wechatId?: string;
  signature?: string;
  settings: ConversationSettings;
  onUpdateSettings: (patch: Partial<ConversationSettings>) => void;
  onClearMessages: () => void;
  onDeleteFriend?: () => void;
  onBack: () => void;
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  label: string;
  onToggle: () => void;
}> = ({checked, label, onToggle}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onToggle}
    className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-200 ${
      checked ? 'bg-[#1f1f1f]' : 'bg-[#e5e5ea]'
    }`}
  >
    <span
      className={`absolute top-[3px] h-[24px] w-[24px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${
        checked ? 'left-[23px]' : 'left-[3px]'
      }`}
    />
  </button>
);

export const ChatSettingsPage: React.FC<ChatSettingsPageProps> = ({
  contactName,
  contactAvatar,
  wechatId,
  signature,
  settings,
  onUpdateSettings,
  onClearMessages,
  onDeleteFriend,
  onBack,
}) => {
  const [showRemarkModal, setShowRemarkModal] = useState(false);
  const [remarkDraft, setRemarkDraft] = useState(settings.remark || '');
  const [confirmAction, setConfirmAction] = useState<'clear' | 'delete' | null>(
    null,
  );

  const handleSaveRemark = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({remark: remarkDraft.trim() || undefined});
    setShowRemarkModal(false);
  };

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f3f3f4] text-[#1c1c1e]">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between px-4 pb-3 pt-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回聊天"
          className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition hover:bg-[#fafafa] active:scale-95"
        >
          <ChevronLeft className="h-[20px] w-[20px]" strokeWidth={2.2} />
        </button>

        <h1 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">个人主页</h1>

        <div className="h-[40px] w-[40px]" aria-hidden="true" />
      </header>

      {/* Scrollable Body */}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-10 pt-2 custom-scrollbar">
        {/* Contact Card */}
        <section className="flex items-center gap-3.5 rounded-[24px] bg-white p-4 shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
          {contactAvatar ? (
            <img
              src={contactAvatar}
              alt={contactName}
              referrerPolicy="no-referrer"
              className="h-[56px] w-[56px] shrink-0 rounded-full bg-[#f2f2f4] object-cover"
            />
          ) : (
            <div className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-full bg-[#ececef] text-[#6e6e73]">
              <User className="h-[26px] w-[26px]" strokeWidth={1.8} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
              {settings.remark || contactName}
            </div>
            {settings.remark && (
              <div className="mt-0.5 truncate text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                微信昵称：{contactName}
              </div>
            )}
            {wechatId && (
              <div className="mt-0.5 truncate text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f] tabular-nums">
                微信号：{wechatId}
              </div>
            )}
            {signature && (
              <div className="mt-0.5 truncate text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">
                个性签名：{signature}
              </div>
            )}
          </div>
        </section>

        {/* Remark Card */}
        <section className="mt-3.5 overflow-hidden rounded-[22px] bg-white shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
          <button
            type="button"
            onClick={() => {
              setRemarkDraft(settings.remark || '');
              setShowRemarkModal(true);
            }}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f2f2f4]"
          >
            <span className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
              设置备注
            </span>
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="max-w-[140px] truncate text-[calc(14px*var(--os-font-scale,1))] text-[#8a8a8f]">
                {settings.remark || '未设置'}
              </span>
              <ChevronRight
                className="h-[17px] w-[17px] shrink-0 text-[#c7c7cc]"
                strokeWidth={2.2}
              />
            </div>
          </button>
        </section>

        {/* Toggles Card */}
        <section className="mt-3.5 divide-y divide-[#f0f0f2] overflow-hidden rounded-[22px] bg-white shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <span className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
              置顶聊天
            </span>
            <ToggleSwitch
              checked={Boolean(settings.pinned)}
              label="置顶聊天"
              onToggle={() => onUpdateSettings({pinned: !settings.pinned})}
            />
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <span className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
              消息免打扰
            </span>
            <ToggleSwitch
              checked={Boolean(settings.muted)}
              label="消息免打扰"
              onToggle={() => onUpdateSettings({muted: !settings.muted})}
            />
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <span className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">
                心声卡片
              </span>
              <div className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                开启后角色回复附带内心想法
              </div>
            </div>
            <ToggleSwitch
              checked={settings.innerVoiceEnabled !== false}
              label="心声卡片"
              onToggle={() => onUpdateSettings({innerVoiceEnabled: !(settings.innerVoiceEnabled !== false)})}
            />
          </div>
        </section>

        {/* Actions Card */}
        <section className="mt-3.5 divide-y divide-[#f0f0f2] overflow-hidden rounded-[22px] bg-white shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
          <button
            type="button"
            onClick={() => setConfirmAction('clear')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f2f2f4]"
          >
            <span className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#e04f44]">
              清空聊天记录
            </span>
            <Trash2 className="h-[17px] w-[17px] text-[#e04f44]/80" />
          </button>

          {onDeleteFriend && (
            <button
              type="button"
              onClick={() => setConfirmAction('delete')}
              className="flex w-full items-center justify-center px-4 py-3.5 text-center transition hover:bg-[#fff5f5] active:bg-[#feecec]"
            >
              <span className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#e04f44]">
                删除联系人
              </span>
            </button>
          )}
        </section>
      </main>

      {/* Edit Remark Modal */}
      {showRemarkModal && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-5 backdrop-blur-[2px]"
          onClick={() => setShowRemarkModal(false)}
        >
          <form
            onSubmit={handleSaveRemark}
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[290px] rounded-[22px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                设置备注
              </h3>
              <button
                type="button"
                onClick={() => setShowRemarkModal(false)}
                aria-label="关闭"
                className="text-[#8a8a8f] hover:text-[#1c1c1e]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={remarkDraft}
              onChange={(e) => setRemarkDraft(e.target.value)}
              placeholder={`留空则显示「${contactName}」`}
              className="mt-3.5 h-[42px] w-full rounded-[14px] bg-[#f3f3f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1c1c1e] placeholder-[#8e8e93] focus:outline-none"
            />
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowRemarkModal(false)}
                className="flex-1 rounded-[12px] bg-[#f3f3f4] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="submit"
                className="flex-1 rounded-[12px] bg-[#1f1f1f] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                保存
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Clear / Delete Modal */}
      {confirmAction && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-[2px]"
          onClick={() => setConfirmAction(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[280px] rounded-[22px] bg-white px-5 pb-4 pt-5 text-center shadow-2xl"
          >
            <h3 className="text-[calc(16.5px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
              {confirmAction === 'clear' ? '清空聊天记录' : '删除联系人'}
            </h3>
            <p className="mt-2 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#6b6d74]">
              {confirmAction === 'clear'
                ? '确定要清空与该联系人的全部聊天记录吗？'
                : `确定要删除联系人「${settings.remark || contactName}」吗？`}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="flex-1 rounded-[12px] bg-[#f2f2f5] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmAction;
                  setConfirmAction(null);
                  if (action === 'clear') {
                    onClearMessages();
                  } else {
                    onDeleteFriend?.();
                  }
                }}
                className="flex-1 rounded-[12px] bg-[#e04f44] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white active:scale-[0.98]"
              >
                {confirmAction === 'clear' ? '清空' : '删除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
