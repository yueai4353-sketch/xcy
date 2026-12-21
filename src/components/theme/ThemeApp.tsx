import React, {useRef, useState} from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ImagePlus,
  Link2,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {ALL_APPS, AppGlyph} from '../system/AppIcons';
import {WallpaperBackdrop} from '../system/WallpaperBackdrop';
import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_THEME_PREFERENCES,
  FontSlot,
  ThemePreferences,
  WallpaperItem,
  loadCustomFontSource,
} from '../../hooks/useThemePreferences';
import {compressImageFile} from '../../utils/archiveStorage';

interface ThemeAppProps {
  prefs: ThemePreferences;
  onUpdatePrefs: (patch: Partial<ThemePreferences>) => void;
  onClose: () => void;
}

const FONT_COLOR_SWATCHES = [
  {hex: '#3d4753', label: '默认灰'},
  {hex: '#1c1c1e', label: '曜石黑'},
  {hex: '#4e6c8e', label: '雾霾蓝'},
  {hex: '#6d574c', label: '暖棕褐'},
  {hex: '#665878', label: '烟紫色'},
  {hex: '#4c6b63', label: '松灰绿'},
  {hex: '#ffffff', label: '纯净白'},
];

const MonochromeToggle: React.FC<{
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
    className={`relative flex h-[30px] w-[52px] shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#222224]/30 ${
      checked
        ? 'border-[#d6d6db] bg-white'
        : 'border-transparent bg-[#d4d4d8]'
    }`}
  >
    <span
      className={`h-[24px] w-[24px] rounded-full shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-200 ${
        checked
          ? 'translate-x-[24px] bg-[#222224]'
          : 'translate-x-[3px] bg-white'
      }`}
    />
  </button>
);

/** Collapsed card emblem for App图标定制: tactile 2x2 squircle mosaic */
const IconCustomizeEmblem: React.FC = () => (
  <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px] border border-black/[0.04] bg-[#f2f3f6]">
    <svg viewBox="0 0 28 28" fill="none" className="h-[24px] w-[24px]" aria-hidden="true">
      <rect x="2.5" y="2.5" width="10" height="10" rx="3.2" fill="#232326" />
      <rect x="15.5" y="2.5" width="10" height="10" rx="3.2" fill="#B5B7BF" />
      <rect x="2.5" y="15.5" width="10" height="10" rx="3.2" fill="#D2D4DA" />
      <rect
        x="15.5"
        y="15.5"
        width="10"
        height="10"
        rx="3.2"
        stroke="#232326"
        strokeWidth="1.8"
      />
    </svg>
  </div>
);

/** Collapsed card emblem for 字体设置: crisp Aa monogram with active color indicator dot */
const FontSettingsEmblem: React.FC<{color: string}> = ({color}) => (
  <div className="relative flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[15px] border border-black/[0.04] bg-[#f2f3f6]">
    <span className="text-[calc(18px*var(--os-font-scale,1))] font-bold leading-none tracking-tight text-[#232326]">
      Aa
    </span>
    <span
      className="absolute bottom-[7px] right-[7px] h-[7px] w-[7px] rounded-full border border-black/15"
      style={{backgroundColor: color}}
      aria-hidden="true"
    />
  </div>
);

/** Collapsed card emblem for 壁纸设置: mini live wallpaper preview */
const WallpaperEmblem: React.FC<{activeUrl?: string}> = ({activeUrl}) => (
  <div className="os-wallpaper relative flex h-[46px] w-[46px] shrink-0 items-center justify-center overflow-hidden rounded-[15px] border border-black/[0.06]">
    {activeUrl ? (
      <img
        src={activeUrl}
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
      />
    ) : (
      <svg
        viewBox="0 0 28 28"
        fill="none"
        className="h-[22px] w-[22px] opacity-80"
        aria-hidden="true"
      >
        <circle cx="9.5" cy="9.5" r="2.6" fill="#FFFFFF" />
        <path
          d="M4 20.5L10.5 14L14.5 17.8L18.5 13.2L24 20.5H4Z"
          fill="#FFFFFF"
          fillOpacity="0.88"
        />
      </svg>
    )}
  </div>
);

export const ThemeApp: React.FC<ThemeAppProps> = ({
  prefs,
  onUpdatePrefs,
  onClose,
}) => {
  // Cards default to collapsed
  const [wallpaperSectionOpen, setWallpaperSectionOpen] = useState(false);
  const [iconSectionOpen, setIconSectionOpen] = useState(false);
  const [fontSectionOpen, setFontSectionOpen] = useState(false);

  // Fullscreen mode toggle
  const [fullscreenMode, setFullscreenMode] = useState(() => {
    try {
      return localStorage.getItem('desktop_fullscreen_mode') === 'true';
    } catch {
      return false;
    }
  });

  // Wallpaper import state
  const [wallpaperUrlInput, setWallpaperUrlInput] = useState('');
  const [wallpaperStatus, setWallpaperStatus] = useState<{
    type: 'error' | 'ok';
    message: string;
  } | null>(null);
  const [isLoadingWallpaper, setIsLoadingWallpaper] = useState(false);
  const wallpaperFileInputRef = useRef<HTMLInputElement | null>(null);

  // Font import state
  const [selectedImportSlot, setSelectedImportSlot] = useState<number>(1);
  const [fontUrlName, setFontUrlName] = useState('');
  const [fontUrl, setFontUrl] = useState('');
  const [importStatus, setImportStatus] = useState<{
    type: 'error' | 'ok';
    message: string;
  } | null>(null);
  const [isLoadingFont, setIsLoadingFont] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const glyphColor = prefs.whiteIcons ? '#FFFFFF' : '#3d4753';
  const cutoutColor = prefs.whiteIcons ? '#BBD8F6' : '#F3F4F6';
  const previewScale = prefs.adaptiveSize
    ? 44
    : Math.max(36, Math.min(54, Math.round(prefs.iconSize * 0.78)));

  const activeFont =
    prefs.fontSlots[prefs.activeFontSlot] &&
    !prefs.fontSlots[prefs.activeFontSlot].isEmpty
      ? prefs.fontSlots[prefs.activeFontSlot]
      : prefs.fontSlots[0];

  const activeWallpaper = prefs.wallpapers.find(
    (item) => item.id === prefs.activeWallpaperId,
  );

  const wallpaperSummary = activeWallpaper
    ? `${activeWallpaper.name} · 透明度 ${prefs.wallpaperOpacity}%`
    : `默认壁纸 · 共 ${prefs.wallpapers.length + 1} 张可选`;

  const iconSummary = [
    prefs.adaptiveSize ? '自适应' : `固定 ${prefs.iconSize}px`,
    prefs.whiteIcons ? '白色图标' : '深色图标',
    prefs.lightFrosted ? '浅色磨砂' : '透明玻璃',
  ].join(' · ');

  const fontSummary = `${activeFont.name} · ${prefs.fontScale}% · ${prefs.fontColor.toUpperCase()}`;

  const handleFullscreenToggle = (next: boolean) => {
    setFullscreenMode(next);
    localStorage.setItem('desktop_fullscreen_mode', next.toString());
    if (next) {
      document.documentElement.classList.add('fullscreen-mode');
    } else {
      document.documentElement.classList.remove('fullscreen-mode');
    }
  };

  const getTargetSlotIndex = (): number => {
    if (
      selectedImportSlot >= 1 &&
      selectedImportSlot <= 3 &&
      prefs.fontSlots[selectedImportSlot]?.isEmpty
    ) {
      return selectedImportSlot;
    }
    const firstEmpty = prefs.fontSlots.findIndex((s) => s.isEmpty);
    if (firstEmpty >= 1) return firstEmpty;
    return selectedImportSlot >= 1 && selectedImportSlot <= 3
      ? selectedImportSlot
      : 1;
  };

  const commitImportedFont = (slotIdx: number, name: string, family: string, source: string) => {
    const nextSlots: FontSlot[] = prefs.fontSlots.map((slot, idx) =>
      idx === slotIdx
        ? {
            slotIndex: slotIdx,
            name,
            family,
            source,
            isEmpty: false,
            isDefault: false,
          }
        : slot,
    );
    onUpdatePrefs({
      fontSlots: nextSlots,
      activeFontSlot: slotIdx,
    });
    setImportStatus({
      type: 'ok',
      message: `已导入到卡槽 ${slotIdx + 1}：${name}`,
    });
  };

  const handleFontFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validExt = /\.(ttf|otf|woff2?)$/i.test(file.name);
    if (!validExt) {
      setImportStatus({
        type: 'error',
        message: '仅支持 .ttf、.otf、.woff、.woff2 字体文件',
      });
      return;
    }

    const slotIdx = getTargetSlotIndex();
    const baseName = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').trim() || `字体 ${slotIdx + 1}`;
    const familyName = `MiniPhoneCustomFont_${slotIdx}_${Date.now()}`;

    setIsLoadingFont(true);
    setImportStatus(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('读取失败'));
        };
        reader.onerror = () => reject(new Error('读取失败'));
        reader.readAsDataURL(file);
      });

      await loadCustomFontSource(familyName, dataUrl);
      commitImportedFont(slotIdx, baseName.slice(0, 14), `'${familyName}', ${DEFAULT_FONT_FAMILY}`, dataUrl);
    } catch {
      setImportStatus({
        type: 'error',
        message: '字体加载失败，请确认文件未损坏',
      });
    } finally {
      setIsLoadingFont(false);
    }
  };

  const handleImportFontUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = fontUrl.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      setImportStatus({
        type: 'error',
        message: '请输入以 http:// 或 https:// 开头的字体链接',
      });
      return;
    }

    const slotIdx = getTargetSlotIndex();
    const customName =
      fontUrlName.trim() ||
      (url.match(/family=([^:&]+)/i)?.[1]?.replace(/\+/g, ' ') ??
        `网络字体 ${slotIdx + 1}`);

    const isCssLink =
      url.includes('fonts.googleapis.com') || url.toLowerCase().endsWith('.css');
    const familyName = isCssLink
      ? customName
      : `MiniPhoneUrlFont_${slotIdx}_${Date.now()}`;

    setIsLoadingFont(true);
    setImportStatus(null);
    try {
      await loadCustomFontSource(familyName, url);
      commitImportedFont(
        slotIdx,
        customName.slice(0, 14),
        `'${familyName}', ${DEFAULT_FONT_FAMILY}`,
        url,
      );
      setFontUrl('');
      setFontUrlName('');
    } catch {
      setImportStatus({
        type: 'error',
        message: '链接加载失败，请检查地址或跨域权限',
      });
    } finally {
      setIsLoadingFont(false);
    }
  };

  const handleClearSlot = (slotIdx: number) => {
    if (slotIdx === 0) return;
    const nextSlots = prefs.fontSlots.map((slot, idx) =>
      idx === slotIdx
        ? {
            slotIndex: idx,
            name: `空卡槽 ${idx + 1}`,
            family: '',
            isEmpty: true,
          }
        : slot,
    );
    const nextActive = prefs.activeFontSlot === slotIdx ? 0 : prefs.activeFontSlot;
    onUpdatePrefs({
      fontSlots: nextSlots,
      activeFontSlot: nextActive,
    });
    setSelectedImportSlot(slotIdx);
    setImportStatus(null);
  };

  const handleWallpaperFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setWallpaperStatus({
        type: 'error',
        message: '请选择图片格式文件（JPG、PNG、WEBP 等）',
      });
      return;
    }

    setIsLoadingWallpaper(true);
    setWallpaperStatus(null);
    try {
      const dataUrl = await compressImageFile(file, 1280, 0.86);
      const baseName =
        file.name.replace(/\.[^.]+$/, '').trim().slice(0, 16) ||
        `壁纸 ${prefs.wallpapers.length + 1}`;
      const newItem: WallpaperItem = {
        id: `wp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: baseName,
        url: dataUrl,
        createdAt: Date.now(),
      };
      onUpdatePrefs({
        wallpapers: [newItem, ...prefs.wallpapers],
        activeWallpaperId: newItem.id,
      });
      setWallpaperStatus({
        type: 'ok',
        message: `已上传并应用：${newItem.name}`,
      });
    } catch {
      setWallpaperStatus({
        type: 'error',
        message: '图片读取失败，请更换一张重试',
      });
    } finally {
      setIsLoadingWallpaper(false);
    }
  };

  const handleAddWallpaperUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const url = wallpaperUrlInput.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      setWallpaperStatus({
        type: 'error',
        message: '请输入以 http:// 或 https:// 开头的图片链接',
      });
      return;
    }
    const newItem: WallpaperItem = {
      id: `wp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: `网络壁纸 ${prefs.wallpapers.length + 1}`,
      url,
      createdAt: Date.now(),
    };
    onUpdatePrefs({
      wallpapers: [newItem, ...prefs.wallpapers],
      activeWallpaperId: newItem.id,
    });
    setWallpaperUrlInput('');
    setWallpaperStatus({
      type: 'ok',
      message: '已添加并应用网络壁纸',
    });
  };

  const handleDeleteWallpaper = (id: string) => {
    const remaining = prefs.wallpapers.filter((item) => item.id !== id);
    const nextActiveId =
      prefs.activeWallpaperId === id ? null : prefs.activeWallpaperId;
    onUpdatePrefs({
      wallpapers: remaining,
      activeWallpaperId: nextActiveId,
    });
    setWallpaperStatus(null);
  };

  const handleResetWallpaperAdjustments = () => {
    onUpdatePrefs({
      wallpaperOpacity: DEFAULT_THEME_PREFERENCES.wallpaperOpacity,
      wallpaperBlur: DEFAULT_THEME_PREFERENCES.wallpaperBlur,
      wallpaperScale: DEFAULT_THEME_PREFERENCES.wallpaperScale,
      wallpaperOffsetX: DEFAULT_THEME_PREFERENCES.wallpaperOffsetX,
      wallpaperOffsetY: DEFAULT_THEME_PREFERENCES.wallpaperOffsetY,
    });
  };

  const wallpaperSliders = [
    {
      key: 'wallpaperOpacity' as const,
      label: '透明度',
      min: 0,
      max: 100,
      value: prefs.wallpaperOpacity,
      display: `${prefs.wallpaperOpacity}`,
    },
    {
      key: 'wallpaperBlur' as const,
      label: '模糊度',
      min: 0,
      max: 24,
      value: prefs.wallpaperBlur,
      display: `${prefs.wallpaperBlur}`,
    },
    {
      key: 'wallpaperScale' as const,
      label: '缩放度',
      min: 50,
      max: 200,
      value: prefs.wallpaperScale,
      display: `${prefs.wallpaperScale}%`,
    },
    {
      key: 'wallpaperOffsetX' as const,
      label: 'X 偏移',
      min: 0,
      max: 100,
      value: prefs.wallpaperOffsetX,
      display: `${prefs.wallpaperOffsetX}%`,
    },
    {
      key: 'wallpaperOffsetY' as const,
      label: 'Y 偏移',
      min: 0,
      max: 100,
      value: prefs.wallpaperOffsetY,
      display: `${prefs.wallpaperOffsetY}%`,
    },
  ];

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
          主题
        </h1>
        <div className="w-[40px]" aria-hidden="true" />
      </header>

      {/* Scrollable Settings Body */}
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-4 pb-10 pt-4">
        {/* Card: 顶部全屏模式 */}
        <section className="shrink-0 overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.025)]">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0">
              <div className="text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-tight text-[#1d1d1f]">
                顶部全屏
              </div>
              <p className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                桌面内容突破安全区，完全铺满屏幕
              </p>
            </div>
            <MonochromeToggle
              checked={fullscreenMode}
              onChange={handleFullscreenToggle}
              label="顶部全屏模式"
            />
          </div>
        </section>

        {/* Card 0: Collapsible 壁纸设置 */}
        <section className="shrink-0 overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.025)]">
          <button
            type="button"
            aria-expanded={wallpaperSectionOpen}
            onClick={() => setWallpaperSectionOpen((v) => !v)}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f4f4f6]"
          >
            <WallpaperEmblem activeUrl={activeWallpaper?.url} />
            <div className="min-w-0 flex-1">
              <div className="text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-tight text-[#1d1d1f]">
                壁纸设置
              </div>
              <p className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                {wallpaperSummary}
              </p>
            </div>
            <ChevronDown
              className={`h-[19px] w-[19px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                wallpaperSectionOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>

          {wallpaperSectionOpen && (
            <div className="flex flex-col gap-3.5 border-t border-black/[0.04] px-3.5 pb-4 pt-3.5">
              {/* Upload & URL Actions */}
              <div className="flex flex-col gap-2">
                <input
                  ref={wallpaperFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleWallpaperFileChange}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLoadingWallpaper}
                    onClick={() => wallpaperFileInputRef.current?.click()}
                    className="flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-[#1d1d1f] px-3 text-[calc(13px*var(--os-font-scale,1))] font-medium text-white transition hover:bg-[#2c2c2f] active:scale-[0.98] disabled:opacity-50"
                  >
                    <ImagePlus className="h-[15px] w-[15px]" />
                    <span>
                      {isLoadingWallpaper ? '正在导入…' : '上传本地壁纸'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetWallpaperAdjustments}
                    className="flex h-[38px] shrink-0 items-center justify-center gap-1 rounded-[12px] border border-black/[0.08] bg-[#fafafa] px-3 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#3a3a3c] transition hover:bg-[#f1f1f4] active:scale-95"
                  >
                    <RotateCcw className="h-[13.5px] w-[13.5px]" />
                    <span>重置调节</span>
                  </button>
                </div>

                <form
                  onSubmit={handleAddWallpaperUrl}
                  className="flex items-center gap-2"
                >
                  <div className="flex h-[36px] flex-1 items-center gap-1.5 rounded-[10px] border border-black/[0.06] bg-[#fafafa] px-3">
                    <Link2 className="h-[13px] w-[13px] shrink-0 text-[#9a9aa0]" />
                    <input
                      type="url"
                      value={wallpaperUrlInput}
                      onChange={(e) => setWallpaperUrlInput(e.target.value)}
                      placeholder="粘贴图片链接（http/https）"
                      className="w-full bg-transparent text-[calc(12.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!wallpaperUrlInput.trim()}
                    className="h-[36px] shrink-0 rounded-[10px] border border-black/[0.08] bg-white px-3 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#1d1d1f] transition hover:bg-[#f2f2f4] active:scale-95 disabled:opacity-40"
                  >
                    添加
                  </button>
                </form>

                {wallpaperStatus && (
                  <p
                    className={`px-0.5 text-[calc(12px*var(--os-font-scale,1))] ${
                      wallpaperStatus.type === 'error'
                        ? 'text-[#dc2626]'
                        : 'text-[#3a5c4a]'
                    }`}
                  >
                    {wallpaperStatus.message}
                  </p>
                )}
              </div>

              {/* 5-Slider Adjustment Card matching screenshot */}
              <div className="rounded-[18px] border border-black/[0.05] bg-[#fafafa] px-4 py-3.5">
                <div className="flex flex-col gap-3.5">
                  {wallpaperSliders.map((slider) => (
                    <div key={slider.key} className="flex items-center gap-3">
                      <span className="w-[48px] shrink-0 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#6e6e73]">
                        {slider.label}
                      </span>
                      <input
                        type="range"
                        min={slider.min}
                        max={slider.max}
                        step={1}
                        value={slider.value}
                        aria-label={slider.label}
                        onChange={(e) =>
                          onUpdatePrefs({
                            [slider.key]: Number(e.target.value),
                          } as Partial<ThemePreferences>)
                        }
                        className="theme-slider"
                      />
                      <span className="w-[44px] shrink-0 text-right text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#4a4a4f] tabular-nums">
                        {slider.display}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 9:16 Live Small Thumbnail Preview Grid */}
              <div className="grid grid-cols-2 gap-3">
                {/* Custom Uploaded / URL Wallpapers */}
                {prefs.wallpapers.map((item) => {
                  const isActive = prefs.activeWallpaperId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => onUpdatePrefs({activeWallpaperId: item.id})}
                      role="button"
                      tabIndex={0}
                      aria-label={`选择壁纸 ${item.name}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onUpdatePrefs({activeWallpaperId: item.id});
                        }
                      }}
                      className={`os-wallpaper group relative aspect-[9/16] w-full cursor-pointer overflow-hidden rounded-[18px] transition-all active:scale-[0.98] ${
                        isActive
                          ? 'border-2 border-[#232326] shadow-[0_6px_18px_rgba(0,0,0,0.12)]'
                          : 'border border-black/[0.08] hover:border-black/20'
                      }`}
                    >
                      {isActive ? (
                        <WallpaperBackdrop prefs={prefs} />
                      ) : (
                        <img
                          src={item.url}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      )}

                      {/* Delete Button */}
                      <button
                        type="button"
                        aria-label={`删除壁纸 ${item.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteWallpaper(item.id);
                        }}
                        className="absolute right-2 top-2 z-10 flex h-[24px] w-[24px] items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/65 active:scale-90"
                      >
                        <X className="h-[13px] w-[13px]" strokeWidth={2.3} />
                      </button>

                      {/* Active Badge */}
                      {isActive && (
                        <div className="absolute bottom-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1 text-[calc(11px*var(--os-font-scale,1))] font-medium tracking-wide text-white backdrop-blur-sm">
                          使用中
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Built-in Default Pastel Wallpaper Card */}
                <div
                  onClick={() => onUpdatePrefs({activeWallpaperId: null})}
                  role="button"
                  tabIndex={0}
                  aria-label="选择默认壁纸"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onUpdatePrefs({activeWallpaperId: null});
                    }
                  }}
                  className={`os-wallpaper relative flex aspect-[9/16] w-full cursor-pointer flex-col items-center justify-between overflow-hidden rounded-[18px] p-3 transition-all active:scale-[0.98] ${
                    prefs.activeWallpaperId === null
                      ? 'border-2 border-[#232326] shadow-[0_6px_18px_rgba(0,0,0,0.12)]'
                      : 'border border-black/[0.08] hover:border-black/20'
                  }`}
                >
                  <div className="mt-3 flex flex-col items-center">
                    <span className="text-[calc(20px*var(--os-font-scale,1))] font-semibold leading-none text-[#3d4753]/85 tabular-nums">
                      07:18
                    </span>
                    <span className="mt-1 text-[calc(10px*var(--os-font-scale,1))] font-medium text-[#3d4753]/70">
                      默认梦幻渐变
                    </span>
                  </div>
                  <div className="glass-pill rounded-full px-2.5 py-1 text-[calc(9.5px*var(--os-font-scale,1))] font-medium text-[#3d4753]/80">
                    .*I ENJOY LIFE.*
                  </div>
                  <div className="h-[18px]" aria-hidden="true" />

                  {prefs.activeWallpaperId === null && (
                    <div className="absolute bottom-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1 text-[calc(11px*var(--os-font-scale,1))] font-medium tracking-wide text-white backdrop-blur-sm">
                      使用中
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Card 1: Collapsible App图标定制 (Default Collapsed) */}
        <section className="shrink-0 overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.025)]">
          <button
            type="button"
            aria-expanded={iconSectionOpen}
            onClick={() => setIconSectionOpen((v) => !v)}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f4f4f6]"
          >
            <IconCustomizeEmblem />
            <div className="min-w-0 flex-1">
              <div className="text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-tight text-[#1d1d1f]">
                App图标定制
              </div>
              <p className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                {iconSummary}
              </p>
            </div>
            <ChevronDown
              className={`h-[19px] w-[19px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                iconSectionOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>

          {iconSectionOpen && (
            <div className="border-t border-black/[0.04] px-3.5 pb-4 pt-3.5">
              {/* Adaptive Size Sub-Card + Slider */}
              <div className="rounded-[16px] border border-black/[0.05] bg-[#fafafa] px-3.5 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                      自适应图标大小
                    </div>
                    <p className="mt-1 text-[calc(12px*var(--os-font-scale,1))] leading-[1.4] text-[#8a8a8f]">
                      关闭后固定桌面与底栏所有 App 图标为统一尺寸
                    </p>
                  </div>
                  <MonochromeToggle
                    checked={prefs.adaptiveSize}
                    onChange={(next) => onUpdatePrefs({adaptiveSize: next})}
                    label="自适应图标大小"
                  />
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <span className="shrink-0 text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#9a9aa0]">
                    小
                  </span>
                  <input
                    type="range"
                    min={44}
                    max={76}
                    step={1}
                    value={prefs.iconSize}
                    aria-label="图标尺寸"
                    onChange={(e) =>
                      onUpdatePrefs({
                        adaptiveSize: false,
                        iconSize: Number(e.target.value),
                      })
                    }
                    className={`theme-slider transition-opacity duration-200 ${
                      prefs.adaptiveSize ? 'opacity-50' : 'opacity-100'
                    }`}
                  />
                  <span className="shrink-0 text-[calc(19px*var(--os-font-scale,1))] font-medium leading-none text-[#9a9aa0]">
                    大
                  </span>
                  <span className="w-[46px] shrink-0 text-right text-[calc(14px*var(--os-font-scale,1))] font-bold text-[#1d1d1f] tabular-nums">
                    {prefs.iconSize}px
                  </span>
                </div>
              </div>

              {/* White Icons Toggle Row */}
              <div className="flex items-center justify-between gap-3 border-b border-black/[0.04] px-1 py-4">
                <div className="min-w-0">
                  <div className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    白色图标
                  </div>
                  <p className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    桌面App图标图案变为白色
                  </p>
                </div>
                <MonochromeToggle
                  checked={prefs.whiteIcons}
                  onChange={(next) => onUpdatePrefs({whiteIcons: next})}
                  label="白色图标"
                />
              </div>

              {/* Light Frosted Toggle Row */}
              <div className="flex items-center justify-between gap-3 px-1 py-4">
                <div className="min-w-0">
                  <div className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    浅色磨砂
                  </div>
                  <p className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    桌面图标背景板变为浅白磨砂
                  </p>
                </div>
                <MonochromeToggle
                  checked={prefs.lightFrosted}
                  onChange={(next) => onUpdatePrefs({lightFrosted: next})}
                  label="浅色磨砂"
                />
              </div>

              {/* Live Preview Grid */}
              <div className="mt-1 grid grid-cols-4 gap-2.5">
                {ALL_APPS.map((app) => {
                  const tileStyleClass = prefs.lightFrosted
                    ? app.isDock
                      ? 'glass-dock-tile'
                      : app.tileClass
                    : app.isDock
                      ? 'glass-dock-tile-clear'
                      : 'glass-icon-clear';

                  return (
                    <div
                      key={app.id}
                      className="flex flex-col items-center rounded-[16px] border border-black/[0.05] bg-white px-1.5 py-3 shadow-[0_1px_4px_rgba(0,0,0,0.02)]"
                    >
                      <div className="flex h-[54px] w-full items-center justify-center">
                        <div
                          className={`os-wallpaper flex items-center justify-center rounded-[22%] transition-all duration-150 ${tileStyleClass}`}
                          style={{
                            width: `${previewScale}px`,
                            height: `${previewScale}px`,
                          }}
                        >
                          <AppGlyph
                            id={app.id}
                            className="h-[52%] w-[52%]"
                            color={glyphColor}
                            cutoutColor={cutoutColor}
                          />
                        </div>
                      </div>
                      <span className="mt-2 w-full truncate text-center text-[calc(11.5px*var(--os-font-scale,1))] font-medium text-[#3a3a3c]">
                        {app.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Card 2: Collapsible 字体设置 (Default Collapsed) */}
        <section className="shrink-0 overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.025)]">
          <button
            type="button"
            aria-expanded={fontSectionOpen}
            onClick={() => setFontSectionOpen((v) => !v)}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#fafafa] active:bg-[#f4f4f6]"
          >
            <FontSettingsEmblem color={prefs.fontColor} />
            <div className="min-w-0 flex-1">
              <div className="text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-tight text-[#1d1d1f]">
                字体设置
              </div>
              <p className="mt-0.5 truncate text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                {fontSummary}
              </p>
            </div>
            <ChevronDown
              className={`h-[19px] w-[19px] shrink-0 text-[#8a8a8f] transition-transform duration-200 ${
                fontSectionOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>

          {fontSectionOpen && (
            <div className="flex flex-col gap-4 border-t border-black/[0.04] px-3.5 pb-4 pt-3.5">
              {/* 1. 字体预览 */}
              <div>
                <div className="mb-2 px-0.5 text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                  字体预览
                </div>
                <div
                  className="os-wallpaper rounded-[16px] border border-black/[0.05] px-4 py-4 transition-all"
                  style={{
                    fontFamily: activeFont.family,
                    color: prefs.fontColor,
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className="font-semibold leading-none tabular-nums"
                      style={{fontSize: `${(28 * prefs.fontScale) / 100}px`}}
                    >
                      07:18
                    </span>
                    <span
                      className="font-medium opacity-85"
                      style={{fontSize: `${(12.5 * prefs.fontScale) / 100}px`}}
                    >
                      12月19日 周六
                    </span>
                  </div>
                  <p
                    className="mt-2.5 font-medium leading-relaxed"
                    style={{fontSize: `${(14.5 * prefs.fontScale) / 100}px`}}
                  >
                    晚风轻轻吹过窗台，记录今天的每一刻。
                  </p>
                  <p
                    className="mt-0.5 tracking-[0.04em] opacity-80"
                    style={{fontSize: `${(12 * prefs.fontScale) / 100}px`}}
                  >
                    .*I enjoy life now · 63°.*
                  </p>
                </div>
              </div>

              {/* 1.5 字体大小 */}
              <div className="rounded-[16px] border border-black/[0.05] bg-[#fafafa] px-3.5 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    字体大小
                  </span>
                  <div className="flex items-center gap-2">
                    {prefs.fontScale !== 100 && (
                      <button
                        type="button"
                        onClick={() => onUpdatePrefs({fontScale: 100})}
                        className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[calc(11px*var(--os-font-scale,1))] font-medium text-[#5a5a60] transition hover:bg-black/[0.1]"
                      >
                        重置
                      </button>
                    )}
                    <span className="w-[42px] text-right text-[calc(13px*var(--os-font-scale,1))] font-bold text-[#1d1d1f] tabular-nums">
                      {prefs.fontScale}%
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <span className="shrink-0 text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#9a9aa0]">
                    小
                  </span>
                  <input
                    type="range"
                    min={80}
                    max={130}
                    step={1}
                    value={prefs.fontScale}
                    aria-label="字体大小"
                    onChange={(e) =>
                      onUpdatePrefs({fontScale: Number(e.target.value)})
                    }
                    className="theme-slider"
                  />
                  <span className="shrink-0 text-[calc(17px*var(--os-font-scale,1))] font-medium leading-none text-[#9a9aa0]">
                    大
                  </span>
                </div>
              </div>

              {/* 2. 字体卡槽（4 个） */}
              <div>
                <div className="mb-2 flex items-center justify-between px-0.5">
                  <span className="text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    字体卡槽
                  </span>
                  <span className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f] tabular-nums">
                    {prefs.fontSlots.filter((s) => !s.isEmpty).length} / 4
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {prefs.fontSlots.map((slot, idx) => {
                    const isActive =
                      !slot.isEmpty && prefs.activeFontSlot === idx;
                    const isImportTarget =
                      slot.isEmpty && selectedImportSlot === idx;

                    return (
                      <div
                        key={slot.slotIndex}
                        className={`relative flex min-h-[58px] items-center rounded-[14px] border px-3 py-2.5 transition ${
                          isActive
                            ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                            : isImportTarget
                              ? 'border-[#1d1d1f]/60 border-dashed bg-[#f8f8fa] text-[#1d1d1f]'
                              : slot.isEmpty
                                ? 'border-dashed border-black/15 bg-[#fafafa] text-[#8a8a8f]'
                                : 'border-black/[0.08] bg-[#fafafa] text-[#1d1d1f]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (slot.isEmpty) {
                              setSelectedImportSlot(idx);
                            } else {
                              onUpdatePrefs({activeFontSlot: idx});
                            }
                          }}
                          className="flex min-w-0 flex-1 flex-col text-left focus-visible:outline-none"
                        >
                          <span
                            className={`text-[calc(11px*var(--os-font-scale,1))] tabular-nums ${
                              isActive ? 'text-white/70' : 'text-[#8a8a8f]'
                            }`}
                          >
                            卡槽 {idx + 1}
                          </span>
                          <span
                            className="mt-0.5 truncate text-[calc(13.5px*var(--os-font-scale,1))] font-medium"
                            style={
                              !slot.isEmpty
                                ? {fontFamily: slot.family}
                                : undefined
                            }
                          >
                            {slot.name}
                          </span>
                        </button>

                        {!slot.isEmpty && !slot.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleClearSlot(idx)}
                            aria-label={`清空卡槽 ${idx + 1}`}
                            className={`ml-1.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full transition ${
                              isActive
                                ? 'text-white/70 hover:bg-white/15 hover:text-white'
                                : 'text-[#8a8a8f] hover:bg-black/5 hover:text-[#1d1d1f]'
                            }`}
                          >
                            <X className="h-[13px] w-[13px]" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. 字体导入 */}
              <div className="rounded-[16px] border border-black/[0.05] bg-[#fafafa] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    字体导入
                  </span>
                  <span className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f] tabular-nums">
                    目标：卡槽 {getTargetSlotIndex() + 1}
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2"
                  onChange={handleFontFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isLoadingFont}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-2.5 flex h-[38px] w-full items-center justify-center gap-2 rounded-[12px] border border-black/[0.08] bg-white text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1d1d1f] transition hover:bg-[#f2f2f4] active:scale-[0.98] disabled:opacity-50"
                >
                  <Upload className="h-[14px] w-[14px]" />
                  <span>
                    {isLoadingFont
                      ? '正在加载字体…'
                      : '上传字体文件（ttf / otf / woff2）'}
                  </span>
                </button>

                <form
                  onSubmit={handleImportFontUrl}
                  className="mt-2.5 flex flex-col gap-2"
                >
                  <input
                    type="text"
                    value={fontUrlName}
                    onChange={(e) => setFontUrlName(e.target.value)}
                    placeholder="字体名称（可选）"
                    className="h-[36px] w-full rounded-[10px] border border-black/[0.06] bg-white px-3 text-[calc(12.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <div className="flex h-[36px] flex-1 items-center gap-1.5 rounded-[10px] border border-black/[0.06] bg-white px-3">
                      <Link2 className="h-[13px] w-[13px] shrink-0 text-[#9a9aa0]" />
                      <input
                        type="url"
                        value={fontUrl}
                        onChange={(e) => setFontUrl(e.target.value)}
                        placeholder="粘贴字体链接或 CSS 地址"
                        className="w-full bg-transparent text-[calc(12.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isLoadingFont || !fontUrl.trim()}
                      className="h-[36px] shrink-0 rounded-[10px] bg-[#1d1d1f] px-3.5 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-white transition hover:bg-[#2c2c2f] active:scale-95 disabled:opacity-40"
                    >
                      导入
                    </button>
                  </div>
                </form>

                {importStatus && (
                  <p
                    className={`mt-2 text-[calc(12px*var(--os-font-scale,1))] ${
                      importStatus.type === 'error'
                        ? 'text-[#dc2626]'
                        : 'text-[#3a5c4a]'
                    }`}
                  >
                    {importStatus.message}
                  </p>
                )}
              </div>

              {/* 4. 字体颜色 */}
              <div>
                <div className="mb-2.5 flex items-center justify-between px-0.5">
                  <span className="text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                    字体颜色
                  </span>
                  <span className="font-mono text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#6e6e73] tabular-nums">
                    {prefs.fontColor.toUpperCase()}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-[16px] border border-black/[0.05] bg-[#fafafa] px-3 py-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {FONT_COLOR_SWATCHES.map((swatch) => {
                      const active =
                        prefs.fontColor.toLowerCase() ===
                        swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          title={swatch.label}
                          aria-label={`选择字体颜色 ${swatch.label}`}
                          onClick={() => onUpdatePrefs({fontColor: swatch.hex})}
                          className={`h-[26px] w-[26px] rounded-full border transition-transform active:scale-90 ${
                            active
                              ? 'scale-110 ring-2 ring-[#1d1d1f] ring-offset-2'
                              : 'border-black/15 hover:scale-105'
                          }`}
                          style={{backgroundColor: swatch.hex}}
                        />
                      );
                    })}
                  </div>

                  <label
                    title="自定义颜色"
                    className="relative flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-black/15 shadow-inner"
                    style={{
                      background:
                        'conic-gradient(from 0deg, #f87171, #facc15, #4ade80, #60a5fa, #a78bfa, #f87171)',
                    }}
                  >
                    <input
                      type="color"
                      aria-label="自定义字体颜色"
                      value={prefs.fontColor}
                      onChange={(e) =>
                        onUpdatePrefs({fontColor: e.target.value})
                      }
                      className="h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
