import React, {useRef, useState} from 'react';
import {ChevronLeft, Link2, X} from 'lucide-react';
import {compressImageFile} from '../../utils/archiveStorage';

export type PhotoRatio = '1:1' | '3:4' | '4:3' | '16:9' | '9:16';
export type CardSize = '随机' | '小' | '中' | '大';

export interface CharacterEditorData {
  id?: string;
  codeId: string;
  name: string;
  wechatName: string;
  avatar: string;
  wechatId: string;
  signature: string;
  updatedAt: string;
  tags: string[];
  timezone: string;
  photoRatio: PhotoRatio;
  cardSize: CardSize;
  persona: string;
  personality: string;
  briefPersona: string;
}

const FORMAT_OPTIONS: {
  ratio: PhotoRatio;
  label: string;
  widthClass: string;
  heightClass: string;
  offsetClass: string;
}[] = [
  {
    ratio: '1:1',
    label: '正方',
    widthClass: 'w-[42px]',
    heightClass: 'h-[46px]',
    offsetClass: 'mt-[6px]',
  },
  {
    ratio: '3:4',
    label: '竖版',
    widthClass: 'w-[42px]',
    heightClass: 'h-[56px]',
    offsetClass: 'mt-[2px]',
  },
  {
    ratio: '4:3',
    label: '横版',
    widthClass: 'w-[44px]',
    heightClass: 'h-[36px]',
    offsetClass: 'mt-[8px]',
  },
  {
    ratio: '16:9',
    label: '16:9',
    widthClass: 'w-[46px]',
    heightClass: 'h-[30px]',
    offsetClass: 'mt-[6px]',
  },
  {
    ratio: '9:16',
    label: '9:16',
    widthClass: 'w-[44px]',
    heightClass: 'h-[76px]',
    offsetClass: 'mt-0',
  },
];

const RATIO_OPTIONS: PhotoRatio[] = ['1:1', '3:4', '4:3', '16:9', '9:16'];
const SIZE_OPTIONS: CardSize[] = ['随机', '小', '中', '大'];

const TIMEZONE_OPTIONS = [
  {value: '系统', label: '系统'},
  {value: 'UTC+8', label: '北京时间 (UTC+8)'},
  {value: 'UTC+9', label: '东京时间 (UTC+9)'},
  {value: 'UTC+0', label: '伦敦时间 (UTC+0)'},
  {value: 'UTC-5', label: '纽约时间 (UTC-5)'},
];

const PreviewDocumentIcon: React.FC = () => (
  <svg
    viewBox="0 0 36 42"
    fill="none"
    className="h-[28px] w-[24px] text-white/90"
    aria-hidden="true"
  >
    <path
      d="M8 3H22L31 12V36C31 37.6569 29.6569 39 28 39H8C6.34315 39 5 37.6569 5 36V6C5 4.34315 6.34315 3 8 3Z"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path
      d="M22 3V11C22 11.5523 22.4477 12 23 12H31"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="18" cy="24" r="4.5" stroke="currentColor" strokeWidth="2.4" />
  </svg>
);

export const formatTodayDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
};

export const generateCharCodeId = (): string => {
  const num = Math.floor(100 + Math.random() * 900);
  return `CHAR_${num}`;
};

export const generateWechatNumber = (): string => {
  const tail = String(Math.floor(10000000 + Math.random() * 89999999));
  return `138${tail}`;
};

interface FormatSelectModalProps {
  onSelect: (ratio: PhotoRatio) => void;
  onClose: () => void;
}

export const FormatSelectModal: React.FC<FormatSelectModalProps> = ({
  onSelect,
  onClose,
}) => (
  <div
    className="absolute inset-0 z-40 flex items-end justify-center bg-black/45 px-4 pb-[90px]"
    onClick={onClose}
  >
    <div
      className="animate-os-fade-in relative w-full max-w-[332px]"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Back tilted stacked paper layer */}
      <div
        aria-hidden="true"
        className="absolute inset-0 rotate-[2.2deg] rounded-[2px] border border-black/[0.06] bg-[#ede7d7] shadow-[0_12px_28px_rgba(0,0,0,0.22)]"
      />

      {/* Front cream paper card */}
      <div className="relative rounded-[2px] border border-black/[0.05] bg-[#faf4e8] px-3.5 pb-6 pt-6 shadow-[0_16px_38px_rgba(0,0,0,0.24)]">
        {/* Top translucent tape strip */}
        <div
          aria-hidden="true"
          className="absolute -top-[9px] left-1/2 h-[18px] w-[42px] -translate-x-1/2 bg-[#e8e4da]/80 shadow-[0_1px_2px_rgba(0,0,0,0.06)] backdrop-blur-[1px]"
        />

        <h3 className="text-center font-mono text-[calc(13.5px*var(--os-font-scale,1))] font-bold tracking-[0.22em] text-[#2c2a27]">
          选择版式
        </h3>

        <div className="mt-5 flex items-start justify-between gap-1.5">
          {FORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.ratio}
              type="button"
              onClick={() => onSelect(opt.ratio)}
              className={`group flex flex-1 flex-col items-center transition active:scale-95 ${opt.offsetClass}`}
            >
              <div
                className={`${opt.widthClass} ${opt.heightClass} flex flex-col bg-white p-[3.5px] pb-[7px] shadow-[0_2px_6px_rgba(0,0,0,0.09)] transition group-hover:-translate-y-0.5 group-hover:shadow-[0_6px_12px_rgba(0,0,0,0.14)]`}
              >
                <div className="h-full w-full bg-[#e8e8ea]" />
              </div>
              <span className="mt-2 font-mono text-[calc(10.5px*var(--os-font-scale,1))] font-medium tracking-[0.04em] text-[#55524d] group-hover:text-[#1d1d1f]">
                {opt.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  </div>
);

interface CharacterEditorProps {
  initialData: CharacterEditorData;
  onCancel: () => void;
  onSave: (data: CharacterEditorData) => void;
}

const getPreviewDimensions = (ratio: PhotoRatio, size: CardSize) => {
  const scaleMap: Record<CardSize, number> = {
    随机: 1,
    小: 0.72,
    中: 0.86,
    大: 1,
  };
  const baseMap: Record<PhotoRatio, {w: number; h: number}> = {
    '1:1': {w: 122, h: 122},
    '3:4': {w: 98, h: 130},
    '4:3': {w: 128, h: 96},
    '16:9': {w: 132, h: 74},
    '9:16': {w: 76, h: 134},
  };
  const base = baseMap[ratio];
  const scale = scaleMap[size];
  return {
    width: `${Math.round(base.w * scale)}px`,
    height: `${Math.round(base.h * scale)}px`,
  };
};

export const CharacterEditor: React.FC<CharacterEditorProps> = ({
  initialData,
  onCancel,
  onSave,
}) => {
  const [name, setName] = useState(initialData.name);
  const [wechatName, setWechatName] = useState(initialData.wechatName);
  const [avatar, setAvatar] = useState(initialData.avatar);
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [wechatId, setWechatId] = useState(initialData.wechatId);
  const [signature, setSignature] = useState(initialData.signature || '');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(initialData.tags);
  const [timezone, setTimezone] = useState(initialData.timezone || '系统');
  const [photoRatio, setPhotoRatio] = useState<PhotoRatio>(
    initialData.photoRatio,
  );
  const [cardSize, setCardSize] = useState<CardSize>(initialData.cardSize);
  const [persona, setPersona] = useState(initialData.persona);
  const [personality, setPersonality] = useState(initialData.personality);
  const [briefPersona, setBriefPersona] = useState(initialData.briefPersona);
  const [briefHint, setBriefHint] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 512, 0.82);
      setAvatar(compressed);
    } catch {
      // Ignore invalid image read errors
    }
  };

  const handleApplyUrl = () => {
    const trimmed = avatarUrlInput.trim();
    if (trimmed) {
      setAvatar(trimmed);
      setShowUrlInput(false);
    }
  };

  const handleAddTag = () => {
    const trimmed = tagInput.trim();
    if (!trimmed) return;
    if (!tags.includes(trimmed)) {
      setTags((prev) => [...prev, trimmed]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const handleGenerateBrief = () => {
    setBriefHint('');
    const parts: string[] = [];
    if (name.trim()) parts.push(name.trim());
    if (tags.length > 0) parts.push(`标签：${tags.join('、')}`);
    if (personality.trim()) parts.push(`性格：${personality.trim()}`);
    if (persona.trim()) parts.push(persona.trim());

    if (parts.length === 0 || (!persona.trim() && !personality.trim())) {
      setBriefHint('请先填写人设背景或性格特征，再点击生成简介。');
      return;
    }

    const combined = parts.join('；').replace(/\s+/g, ' ').trim();
    const condensed =
      combined.length > 180 ? `${combined.slice(0, 177)}...` : combined;
    setBriefPersona(condensed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: initialData.id,
      codeId: initialData.codeId,
      name: name.trim() || '未命名角色',
      wechatName: wechatName.trim(),
      avatar,
      wechatId: wechatId.trim(),
      signature: signature.trim(),
      updatedAt: formatTodayDate(),
      tags,
      timezone,
      photoRatio,
      cardSize,
      persona: persona.trim(),
      personality: personality.trim(),
      briefPersona: briefPersona.trim(),
    });
  };

  const previewStyle = getPreviewDimensions(photoRatio, cardSize);

  return (
    <form
      onSubmit={handleSubmit}
      className="animate-os-app-open absolute inset-0 z-50 flex flex-col overflow-hidden bg-[#f4f4f6] text-[#1d1d1f]"
    >
      {/* Top Bar */}
      <header className="flex h-[54px] shrink-0 items-center bg-[#f4f4f6] px-4">
        <button
          type="button"
          onClick={onCancel}
          aria-label="返回角色卷宗"
          className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[#e9eaee] text-[#6d6f75] transition hover:bg-[#dfe0e5] active:scale-95"
        >
          <ChevronLeft className="h-[19px] w-[19px]" strokeWidth={2.2} />
        </button>
      </header>

      {/* Scrollable Archive Sheet */}
      <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-4 pb-6 pt-4">
        {/* Document Header + ID Badge + Stamp */}
        <div className="relative flex items-start justify-between border-b border-[#e6e7eb] pb-4">
          <div className="min-w-0 pr-2">
            <h1 className="text-[calc(22px*var(--os-font-scale,1))] font-extrabold leading-tight tracking-[0.04em] text-[#282b30]">
              编辑档案
            </h1>
            <p className="mt-1 font-mono text-[calc(10.5px*var(--os-font-scale,1))] tracking-[0.14em] text-[#8d9096]">
              角色情报档案库
            </p>
          </div>

          <div className="relative shrink-0 pt-2">
            <div className="rounded-[2px] bg-[#262b33] px-2.5 py-1 font-mono text-[calc(10.5px*var(--os-font-scale,1))] font-semibold tracking-[0.05em] text-white">
              编号：{initialData.codeId}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[19px] right-[-4px] rotate-[10deg] rounded-[2px] border-[1.5px] border-[#ea7a74] bg-white/80 px-2.5 py-[2px] text-[calc(11px*var(--os-font-scale,1))] font-bold tracking-[0.18em] text-[#e56862] shadow-[0_0_0_1px_rgba(234,122,116,0.2)]"
            >
              机密档案
            </div>
          </div>
        </div>

        {/* Photo & Identity Block */}
        <div className="flex border-b border-[#e6e7eb]">
          {/* Left Photo Column */}
          <div className="flex w-[108px] shrink-0 flex-col border-r border-[#e6e7eb] py-3 pr-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative flex h-[126px] w-full flex-col items-center justify-center overflow-hidden rounded-[2px] bg-[#52565e] text-white transition hover:bg-[#494d54]"
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt={name || '角色头像'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <>
                  <PreviewDocumentIcon />
                  <span className="mt-2 text-[calc(11px*var(--os-font-scale,1))] font-medium text-white/95">
                    更换照片
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowUrlInput((v) => !v)}
              className="mt-2.5 flex h-[30px] w-full items-center justify-center rounded-full bg-[#111214] text-[calc(11px*var(--os-font-scale,1))] font-semibold tracking-[0.02em] text-white transition hover:bg-[#23252a] active:scale-95"
            >
              图片链接
            </button>
          </div>

          {/* Right Name + WeChat Name + Metadata Column */}
          <div className="flex min-w-0 flex-1 flex-col pl-3 pt-3">
            <label
              htmlFor="char-archive-name"
              className="text-[calc(10.5px*var(--os-font-scale,1))] font-medium tracking-[0.08em] text-[#8a8d94]"
            >
              角色姓名
            </label>
            <input
              id="char-archive-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="输入角色姓名"
              className="mt-1 h-[36px] w-full rounded-[2px] border border-dashed border-[#a6a9b0] bg-transparent px-2.5 text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1f2329] placeholder-[#9c9fa6] focus:border-[#4b5059] focus:outline-none"
            />

            <label
              htmlFor="char-archive-wechat-name"
              className="mt-2 text-[calc(10.5px*var(--os-font-scale,1))] font-medium tracking-[0.08em] text-[#8a8d94]"
            >
              微信名称
            </label>
            <input
              id="char-archive-wechat-name"
              type="text"
              value={wechatName}
              onChange={(e) => setWechatName(e.target.value)}
              placeholder="输入微信名称"
              className="mt-1 h-[34px] w-full rounded-[2px] border border-dashed border-[#a6a9b0] bg-transparent px-2.5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1f2329] placeholder-[#9c9fa6] focus:border-[#4b5059] focus:outline-none"
            />

            <label
              htmlFor="char-archive-signature"
              className="mt-2 text-[calc(10.5px*var(--os-font-scale,1))] font-medium tracking-[0.08em] text-[#8a8d94]"
            >
              个性签名
            </label>
            <input
              id="char-archive-signature"
              type="text"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="输入个性签名"
              className="mt-1 h-[34px] w-full rounded-[2px] border border-dashed border-[#a6a9b0] bg-transparent px-2.5 text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1f2329] placeholder-[#9c9fa6] focus:border-[#4b5059] focus:outline-none"
            />

            {/* Status / Wechat / Update Strip */}
            <div className="mt-3 grid grid-cols-3 border-t border-[#e6e7eb] pt-2 pb-2.5">
              <div className="border-r border-[#e6e7eb] pr-1.5">
                <div className="text-[calc(9.5px*var(--os-font-scale,1))] tracking-[0.06em] text-[#8f9299]">
                  状态
                </div>
                <div className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] font-bold text-[#25282d]">
                  {initialData.id ? '编辑中' : '新建中'}
                </div>
              </div>
              <div className="border-r border-[#e6e7eb] px-1.5">
                <div className="text-[calc(9.5px*var(--os-font-scale,1))] tracking-[0.06em] text-[#8f9299]">
                  微信号
                </div>
                <input
                  type="text"
                  aria-label="微信号"
                  value={wechatId}
                  onChange={(e) => setWechatId(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[calc(11px*var(--os-font-scale,1))] font-bold tabular-nums text-[#25282d] focus:outline-none"
                />
              </div>
              <div className="pl-1.5">
                <div className="text-[calc(9.5px*var(--os-font-scale,1))] tracking-[0.06em] text-[#8f9299]">
                  更新日期
                </div>
                <div className="mt-0.5 truncate text-[calc(11px*var(--os-font-scale,1))] font-bold tabular-nums text-[#25282d]">
                  {initialData.updatedAt}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Inline Image URL Drawer */}
        {showUrlInput && (
          <div className="flex items-center gap-2 border-b border-[#e6e7eb] bg-[#f8f9fb] px-1 py-2.5">
            <Link2 className="h-[15px] w-[15px] shrink-0 text-[#6c6f76]" />
            <input
              type="url"
              value={avatarUrlInput}
              onChange={(e) => setAvatarUrlInput(e.target.value)}
              placeholder="粘贴图片 URL..."
              className="h-[34px] min-w-0 flex-1 rounded-[2px] border border-dashed border-[#b0b3ba] bg-white px-2.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9c9fa6] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleApplyUrl}
              className="h-[34px] shrink-0 rounded-[2px] bg-[#2a2d33] px-3 text-[calc(12px*var(--os-font-scale,1))] font-semibold text-white"
            >
              确定
            </button>
          </div>
        )}

        {/* Tags & Timezone Row */}
        <div className="grid grid-cols-[1.5fr_1fr] border-b border-[#e6e7eb]">
          <div className="border-r border-[#e6e7eb] py-3 pr-2.5">
            <label
              htmlFor="char-tag-input"
              className="block text-[calc(10.5px*var(--os-font-scale,1))] font-medium tracking-[0.08em] text-[#8a8d94]"
            >
              标签
            </label>
            <div className="mt-1.5 flex gap-1.5">
              <input
                id="char-tag-input"
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="添加标签..."
                className="h-[34px] min-w-0 flex-1 rounded-[2px] border border-dashed border-[#a6a9b0] bg-transparent px-2.5 text-[calc(12.5px*var(--os-font-scale,1))] text-[#1f2329] placeholder-[#9c9fa6] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="h-[34px] shrink-0 rounded-[2px] bg-[#3b3932] px-3 text-[calc(11px*var(--os-font-scale,1))] font-semibold tracking-[0.04em] text-white transition hover:bg-[#2a2924]"
              >
                添加
              </button>
            </div>
            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-[2px] bg-[#f1f2f4] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] text-[#3a3d42]"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={`移除标签 ${tag}`}
                      className="text-[#8a8d94] hover:text-[#1d1d1f]"
                    >
                      <X className="h-[10px] w-[10px]" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="py-3 pl-2.5">
            <label
              htmlFor="char-timezone"
              className="block text-[calc(10.5px*var(--os-font-scale,1))] font-medium tracking-[0.08em] text-[#8a8d94]"
            >
              时区
            </label>
            <select
              id="char-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="mt-1.5 h-[34px] w-full rounded-[2px] border border-dashed border-[#a6a9b0] bg-transparent px-2 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#282b30] focus:outline-none"
            >
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Photo Wall Ratio & Card Size + Live Preview */}
        <div className="flex items-center gap-3 border-b border-dashed border-[#cfd2d8] py-4">
          <div className="min-w-0 flex-1">
            <div className="text-[calc(10.5px*var(--os-font-scale,1))] font-medium tracking-[0.08em] text-[#8a8d94]">
              照片墙比例
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {RATIO_OPTIONS.map((ratio) => {
                const active = photoRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setPhotoRatio(ratio)}
                    className={`rounded-[3px] px-2 py-1 text-[calc(11px*var(--os-font-scale,1))] font-medium transition ${
                      active
                        ? 'bg-[#7d828a] text-white'
                        : 'bg-[#f1f2f4] text-[#7c8087] hover:bg-[#e7e8ec]'
                    }`}
                  >
                    {ratio}
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 text-[calc(10.5px*var(--os-font-scale,1))] font-medium tracking-[0.08em] text-[#8a8d94]">
              卡片尺寸
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SIZE_OPTIONS.map((size) => {
                const active = cardSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setCardSize(size)}
                    className={`rounded-[3px] px-2.5 py-1 text-[calc(11px*var(--os-font-scale,1))] font-medium transition ${
                      active
                        ? 'bg-[#7d828a] text-white'
                        : 'bg-[#f1f2f4] text-[#7c8087] hover:bg-[#e7e8ec]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Live Ratio Preview Box */}
          <div className="flex h-[138px] w-[134px] shrink-0 items-center justify-center">
            <div
              style={previewStyle}
              className="flex items-center justify-center overflow-hidden bg-[#6d7179] text-white transition-all duration-200"
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt="比例预览"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-[calc(24px*var(--os-font-scale,1))] font-bold text-white/95">?</span>
              )}
            </div>
          </div>
        </div>

        {/* Persona / Background */}
        <div className="border-b border-dashed border-[#cfd2d8] py-4">
          <label
            htmlFor="char-persona"
            className="inline-block bg-[#232934] px-2.5 py-1 text-[calc(11px*var(--os-font-scale,1))] font-bold tracking-[0.08em] text-white"
          >
            人设 / 背景
          </label>
          <textarea
            id="char-persona"
            value={persona}
            onChange={(e) => setPersona(e.target.value)}
            placeholder="描述角色的背景故事、人设特征..."
            className="mt-3 h-[126px] w-full resize-none rounded-[2px] border border-dashed border-[#a6a9b0] bg-transparent p-3 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#1f2329] placeholder-[#9c9fa6] focus:border-[#4b5059] focus:outline-none"
          />
        </div>

        {/* Personality */}
        <div className="border-b border-dashed border-[#cfd2d8] py-4">
          <label
            htmlFor="char-personality"
            className="inline-block bg-[#232934] px-2.5 py-1 text-[calc(11px*var(--os-font-scale,1))] font-bold tracking-[0.08em] text-white"
          >
            性格特征
          </label>
          <textarea
            id="char-personality"
            value={personality}
            onChange={(e) => setPersonality(e.target.value)}
            placeholder="填写角色的性格特点..."
            className="mt-3 h-[80px] w-full resize-none rounded-[2px] border border-dashed border-[#a6a9b0] bg-transparent p-3 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#1f2329] placeholder-[#9c9fa6] focus:border-[#4b5059] focus:outline-none"
          />
        </div>

        {/* Brief Persona */}
        <div className="pt-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="char-brief-persona"
              className="inline-block bg-[#232934] px-2.5 py-1 text-[calc(11px*var(--os-font-scale,1))] font-bold tracking-[0.08em] text-white"
            >
              简量人设
            </label>
            <button
              type="button"
              onClick={handleGenerateBrief}
              className="rounded-full bg-[#111214] px-3.5 py-1 text-[calc(11.5px*var(--os-font-scale,1))] font-semibold text-white transition hover:bg-[#2a2d33] active:scale-95"
            >
              AI 生成
            </button>
          </div>
          <p className="mt-2 text-[calc(11.5px*var(--os-font-scale,1))] leading-[1.45] text-[#8f9299]">
            会注入给同世界与 TA 有关系的角色，帮助对方提到 TA 时不 OOC。
          </p>
          <textarea
            id="char-brief-persona"
            value={briefPersona}
            onChange={(e) => setBriefPersona(e.target.value)}
            placeholder="点「AI 生成」自动压缩人设，或手写 100~200 字简介..."
            className="mt-2.5 h-[84px] w-full resize-none rounded-[2px] border border-dashed border-[#a6a9b0] bg-transparent p-3 text-[calc(13px*var(--os-font-scale,1))] leading-relaxed text-[#1f2329] placeholder-[#9c9fa6] focus:border-[#4b5059] focus:outline-none"
          />
          {briefHint && (
            <p className="mt-1.5 text-[calc(11.5px*var(--os-font-scale,1))] text-[#e04f44]">{briefHint}</p>
          )}
        </div>
      </main>

      {/* Bottom Sticky Actions: 取消 / 保存 */}
      <footer className="flex shrink-0 gap-3 border-t border-[#e6e7eb] bg-white px-4 pb-5 pt-3">
        <button
          type="button"
          onClick={onCancel}
          className="h-[44px] flex-1 rounded-[3px] border border-[#ee867f] bg-white text-[calc(13.5px*var(--os-font-scale,1))] font-semibold tracking-[0.08em] text-[#e04f44] transition hover:bg-[#fff5f4] active:scale-[0.99]"
        >
          取消
        </button>
        <button
          type="submit"
          className="h-[44px] flex-1 rounded-[3px] border border-[#2d3036] bg-white text-[calc(13.5px*var(--os-font-scale,1))] font-semibold tracking-[0.08em] text-[#1d1d1f] transition hover:bg-[#f4f4f6] active:scale-[0.99]"
        >
          保存
        </button>
      </footer>
    </form>
  );
};
