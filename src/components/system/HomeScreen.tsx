import React, {useRef, useState} from 'react';
import {
  AppGlyph,
  AppId,
  AppItem,
  DOCK_APPS,
  LOWER_APPS,
  PAGE2_APPS,
  UPPER_APPS,
} from './AppIcons';
import {CloudGlyph} from './AppIcons';
import {WallpaperBackdrop} from './WallpaperBackdrop';
import {useClock} from '../../hooks/useClock';

import {ThemePreferences} from '../../hooks/useThemePreferences';

interface HomeScreenProps {
  onOpenApp: (appId: AppId) => void;
  themePrefs: ThemePreferences;
}

const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'];
const TOTAL_PAGES = 3;

const AppTileButton: React.FC<{
  app: AppItem;
  onClick: () => void;
  showLabel?: boolean;
  themePrefs: ThemePreferences;
}> = ({app, onClick, showLabel = true, themePrefs}) => {
  const tileClass = themePrefs.lightFrosted
    ? app.tileClass
    : app.isDock
      ? 'glass-dock-tile-clear'
      : 'glass-icon-clear';
  const glyphColor = themePrefs.whiteIcons ? '#FFFFFF' : '#3d4753';
  const cutoutColor = themePrefs.whiteIcons
    ? app.isDock
      ? '#DCECF8'
      : '#BBD8F6'
    : '#EAF2FA';
  const sizeStyle = themePrefs.adaptiveSize
    ? undefined
    : {
        width: `${themePrefs.iconSize}px`,
      };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={app.label}
      className="group flex flex-col items-center justify-center focus-visible:outline-none"
    >
      <div
        style={sizeStyle}
        className={`${tileClass} ${
          themePrefs.adaptiveSize
            ? 'aspect-square w-full max-w-[58px] sm:max-w-[60px]'
            : 'aspect-square max-w-full shrink-0'
        } flex items-center justify-center rounded-[22%] transition-all duration-150 ease-out group-active:scale-95 group-hover:scale-[1.03] group-focus-visible:ring-2 group-focus-visible:ring-white/90`}
      >
        <AppGlyph
          id={app.id}
          color={glyphColor}
          cutoutColor={cutoutColor}
          className="h-[52%] w-[52%] max-h-[34px] max-w-[34px]"
        />
      </div>
      {showLabel && (
        <span
          className="mt-[5px] font-medium leading-none tracking-[0.02em] sm:mt-[7px]"
          style={{
            color: themePrefs.fontColor,
            fontSize: `${(12 * (themePrefs.fontScale || 100)) / 100}px`,
          }}
        >
          {app.label}
        </span>
      )}
    </button>
  );
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenApp,
  themePrefs,
}) => {
  const {dateText, timeText, monthTitle, todayEnText, calendarCells} =
    useClock();
  const [page, setPage] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const prevXRef = useRef(0);
  const prevTimeRef = useRef(0);
  const draggingHorizRef = useRef(false);
  const suppressClickRef = useRef(false);

  const activeFont =
    themePrefs.fontSlots[themePrefs.activeFontSlot] &&
    !themePrefs.fontSlots[themePrefs.activeFontSlot].isEmpty
      ? themePrefs.fontSlots[themePrefs.activeFontSlot]
      : themePrefs.fontSlots[0];
  const fontColor = themePrefs.fontColor;
  const fontScale = (themePrefs.fontScale || 100) / 100;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lastXRef.current = e.clientX;
    prevXRef.current = e.clientX;
    const now = performance.now();
    lastTimeRef.current = now;
    prevTimeRef.current = now;
    draggingHorizRef.current = false;
    suppressClickRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (!draggingHorizRef.current) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        pointerIdRef.current = null;
        return;
      }
      if (Math.abs(dx) < 6) return;
      draggingHorizRef.current = true;
      suppressClickRef.current = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic events
      }
    }

    const now = performance.now();
    if (now - lastTimeRef.current > 12) {
      prevXRef.current = lastXRef.current;
      prevTimeRef.current = lastTimeRef.current;
      lastXRef.current = e.clientX;
      lastTimeRef.current = now;
    }

    const atLeftEdge = page === 0 && dx > 0;
    const atRightEdge = page === TOTAL_PAGES - 1 && dx < 0;
    const damped = atLeftEdge || atRightEdge ? dx * 0.28 : dx;
    setDragOffset(damped);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;

    if (!draggingHorizRef.current) return;
    draggingHorizRef.current = false;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release failures
    }

    const dx = e.clientX - startXRef.current;
    const dt = Math.max(1, performance.now() - prevTimeRef.current);
    const velocity = (e.clientX - prevXRef.current) / dt; // px per ms
    const width = viewportRef.current?.clientWidth || 360;
    const threshold = width * 0.24;

    let nextPage = page;
    if (
      page < TOTAL_PAGES - 1 &&
      (dx < -threshold || (velocity < -0.32 && dx < -18))
    ) {
      nextPage = page + 1;
    } else if (
      page > 0 &&
      (dx > threshold || (velocity > 0.32 && dx > 18))
    ) {
      nextPage = page - 1;
    }

    setPage(nextPage);
    setIsDragging(false);
    setDragOffset(0);

    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 60);
  };

  return (
    <div
      className="os-wallpaper animate-os-fade-in relative flex h-full w-full flex-col justify-between overflow-hidden px-[22px] pb-[24px] pt-[50px] sm:px-[24px] sm:pb-[28px] sm:pt-[56px]"
      style={{fontFamily: activeFont?.family}}
    >
      <WallpaperBackdrop prefs={themePrefs} />

      {/* Swipeable Sticky Pages Area */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClickRef.current = false;
          }
        }}
        className="no-scrollbar relative z-10 -mx-[22px] flex min-h-0 flex-1 touch-pan-y select-none flex-col overflow-hidden sm:-mx-[24px]"
      >
        <div
          className={`flex h-full w-full will-change-transform ${
            isDragging
              ? 'transition-none'
              : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{
            transform: `translate3d(calc(${-page * 100}% + ${dragOffset}px), 0, 0)`,
          }}
        >
          {/* Page 1 */}
          <div className="flex h-full w-full shrink-0 flex-col justify-evenly gap-[10px] px-[22px] sm:justify-between sm:gap-0 sm:px-[24px]">
            {/* Top Time & Date Widget */}
            <div className="flex flex-col items-center">
              <div
                className="font-medium tracking-[0.05em]"
                style={{color: fontColor, fontSize: `${17.5 * fontScale}px`}}
              >
                {dateText}
              </div>
              <div
                className="mt-0.5 font-semibold leading-[1.02] tracking-[0.015em] tabular-nums"
                style={{color: fontColor, fontSize: `${74 * fontScale}px`}}
              >
                {timeText}
              </div>
              <span
                className="mt-[8px] font-normal tracking-[0.01em] sm:mt-[16px]"
                style={{
                  color: fontColor,
                  opacity: 0.9,
                  fontSize: `${12.5 * fontScale}px`,
                }}
              >
                widgets
              </span>
            </div>

            {/* Weather & Mood Capsule Widget */}
            <div className="my-0 flex flex-col items-center py-0 sm:my-auto sm:py-2">
              <div className="glass-pill flex items-center gap-[8px] rounded-full px-[22px] py-[10px]">
                <span
                  className="whitespace-nowrap font-medium tracking-[0.07em]"
                  style={{color: fontColor, fontSize: `${13 * fontScale}px`}}
                >
                  .*I ENJOY LIFE NOW
                </span>
                <CloudGlyph className="h-[14px] w-[20px] shrink-0" />
                <span
                  className="whitespace-nowrap font-medium tracking-[0.05em] tabular-nums"
                  style={{color: fontColor, fontSize: `${13 * fontScale}px`}}
                >
                  63°.*
                </span>
              </div>
              <span
                className="mt-[8px] font-normal tracking-[0.01em] sm:mt-[14px]"
                style={{
                  color: fontColor,
                  opacity: 0.9,
                  fontSize: `${12.5 * fontScale}px`,
                }}
              >
                widgets
              </span>
            </div>

            {/* Primary Widget + App Grid */}
            <div className="flex flex-col gap-[12px] sm:gap-[20px]">
              {/* Top Section: 2x2 Calendar Widget (left) + 2x2 Apps (right) */}
              <div className="grid grid-cols-4 gap-x-[16px] gap-y-[12px] sm:gap-y-[16px]">
                {/* 2x2 Calendar Widget */}
                <div className="col-span-2 row-span-2 flex flex-col items-center justify-end">
                  <div className="glass-calendar flex min-h-[132px] w-full max-w-[140px] flex-col justify-between rounded-[20px] px-[9px] py-[8px]">
                    <div>
                      <div
                        className="inline-flex rounded-full bg-[#c9dbf0]/55 px-[8px] py-[1.5px] font-semibold leading-[1.3] tracking-[0.01em]"
                        style={{
                          color: fontColor,
                          fontSize: `${9.5 * fontScale}px`,
                        }}
                      >
                        {monthTitle}
                      </div>

                      <div
                        className="mt-[4px] grid grid-cols-7 text-center font-medium leading-[1.15] text-[#798b9e]"
                        style={{fontSize: `${8.5 * fontScale}px`}}
                      >
                        {WEEKDAY_HEADERS.map((wd) => (
                          <span key={wd}>{wd}</span>
                        ))}
                      </div>

                      <div
                        className="mt-[2.5px] grid grid-cols-7 gap-y-[1px] text-center leading-[1.15] tabular-nums"
                        style={{
                          color: fontColor,
                          fontSize: `${9 * fontScale}px`,
                        }}
                      >
                        {calendarCells.map((cell, idx) => (
                          <div
                            key={idx}
                            className="flex h-[14px] items-center justify-center"
                          >
                            {cell.day !== null && (
                              <span
                                className={
                                  cell.isToday
                                    ? 'flex h-[14px] w-[14px] items-center justify-center rounded-full bg-[#f4ccd4] font-semibold text-[#3d4652]'
                                    : ''
                                }
                              >
                                {cell.day}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div
                      className="text-right font-medium leading-[1.15] tracking-[0.01em] text-[#7a8ca0]"
                      style={{fontSize: `${8.5 * fontScale}px`}}
                    >
                      {todayEnText}
                    </div>
                  </div>
                  <span
                    className="mt-[5px] font-medium leading-none tracking-[0.01em] sm:mt-[7px]"
                    style={{
                      color: fontColor,
                      opacity: 0.9,
                      fontSize: `${12 * fontScale}px`,
                    }}
                  >
                    widgets
                  </span>
                </div>

                {/* Right 2x2 App Icons */}
                {UPPER_APPS.map((app) => (
                  <AppTileButton
                    key={app.id}
                    app={app}
                    themePrefs={themePrefs}
                    onClick={() => onOpenApp(app.id)}
                  />
                ))}
              </div>

              {/* Lower 4-App Row */}
              <div className="grid grid-cols-4 gap-x-[16px]">
                {LOWER_APPS.map((app) => (
                  <AppTileButton
                    key={app.id}
                    app={app}
                    themePrefs={themePrefs}
                    onClick={() => onOpenApp(app.id)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Page 2 */}
          <div className="flex h-full w-full shrink-0 flex-col px-[22px] pt-[8px] sm:px-[24px]">
            <div className="grid grid-cols-4 gap-x-[16px] gap-y-[22px]">
              {PAGE2_APPS.map((app) => (
                <AppTileButton
                  key={app.id}
                  app={app}
                  themePrefs={themePrefs}
                  onClick={() => onOpenApp(app.id)}
                />
              ))}
            </div>
          </div>

          {/* Page 3 */}
          <div className="flex h-full w-full shrink-0 flex-col items-center justify-center px-[22px] text-center sm:px-[24px]">
            <div className="glass-surface flex flex-col items-center rounded-[28px] px-8 py-9">
              <p className="text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#3d4753]">
                第 3 页桌面
              </p>
              <p className="mt-2 text-[calc(12.5px*var(--os-font-scale,1))] text-[#6a7c90]">
                空白占位页面，可左右滑动返回首页
              </p>
              <button
                type="button"
                onClick={() => setPage(0)}
                className="mt-5 rounded-full bg-white/75 px-5 py-2 text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#3d4753] shadow-sm transition hover:bg-white/95 active:scale-95"
              >
                返回首页
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Page Indicator Dots (Pinned to bottom and hidden so Dock stays anchored at bottom) */}
      <div
        className="pointer-events-none absolute bottom-0 left-0 right-0 z-0 flex h-0 items-center justify-center gap-[10px] overflow-hidden opacity-0"
        role="tablist"
        aria-label="桌面分页"
        aria-hidden="true"
      >
        {Array.from({length: TOTAL_PAGES}).map((_, idx) => (
          <button
            key={idx}
            type="button"
            role="tab"
            tabIndex={-1}
            aria-selected={page === idx}
            aria-label={`第 ${idx + 1} 页`}
            onClick={() => setPage(idx)}
            className={`h-[7px] w-[7px] rounded-full transition-opacity duration-200 ${
              page === idx ? 'bg-white/95' : 'bg-white/40 hover:bg-white/65'
            }`}
          />
        ))}
      </div>

      {/* Bottom Frosted Dock */}
      <nav
        aria-label="常用应用栏"
        className="glass-dock relative z-10 mt-[12px] grid shrink-0 grid-cols-4 gap-x-[16px] rounded-[28px] p-[12px] sm:mt-[16px]"
      >
        {DOCK_APPS.map((app) => (
          <AppTileButton
            key={app.id}
            app={app}
            showLabel={false}
            themePrefs={themePrefs}
            onClick={() => onOpenApp(app.id)}
          />
        ))}
      </nav>
    </div>
  );
};
