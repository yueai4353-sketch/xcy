import React, {useRef, useState} from 'react';
import {Lock} from 'lucide-react';
import {CloudGlyph} from './AppIcons';
import {WallpaperBackdrop} from './WallpaperBackdrop';
import {useClock} from '../../hooks/useClock';
import {ThemePreferences} from '../../hooks/useThemePreferences';

interface LockScreenProps {
  onUnlock: () => void;
  themePrefs: ThemePreferences;
  fontFamily?: string;
  fontColor?: string;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  onUnlock,
  themePrefs,
  fontFamily,
  fontColor = '#3d4753',
}) => {
  const {dateText, timeText} = useClock();
  const [dragOffset, setDragOffset] = useState(0);
  const startYRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const fontScale = (themePrefs.fontScale || 100) / 100;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startYRef.current = e.clientY;
    isDraggingRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || startYRef.current === null) return;
    const delta = startYRef.current - e.clientY;
    if (delta > 0) {
      setDragOffset(Math.min(delta, 140));
    } else {
      setDragOffset(0);
    }
  };

  const handlePointerEnd = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    startYRef.current = null;
    if (dragOffset > 64) {
      onUnlock();
    } else {
      setDragOffset(0);
    }
  };

  const opacity = Math.max(0.2, 1 - dragOffset / 220);

  return (
    <div
      className="os-wallpaper relative flex h-full w-full cursor-pointer flex-col items-center justify-between overflow-hidden px-6 pb-8 pt-[64px]"
      style={{fontFamily}}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClick={() => {
        if (dragOffset < 10) onUnlock();
      }}
      role="button"
      tabIndex={0}
      aria-label="上滑或点击解锁主屏幕"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') {
          e.preventDefault();
          onUnlock();
        }
      }}
    >
      <WallpaperBackdrop prefs={themePrefs} />

      <div
        className="animate-os-fade-in relative z-10 flex w-full flex-col items-center transition-transform duration-200 ease-out"
        style={{
          transform: `translateY(${-dragOffset * 0.6}px)`,
          opacity,
        }}
      >
        <div
          className="mb-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/35"
          style={{color: fontColor}}
        >
          <Lock className="h-4 w-4" strokeWidth={2.2} />
        </div>

        <p
          className="font-medium tracking-[0.04em]"
          style={{color: fontColor, fontSize: `${17 * fontScale}px`}}
        >
          {dateText}
        </p>

        <div
          className="mt-1 font-semibold leading-[1] tracking-[0.01em] tabular-nums"
          style={{color: fontColor, fontSize: `${78 * fontScale}px`}}
        >
          {timeText}
        </div>

        <div className="glass-pill mt-7 flex items-center gap-2 rounded-full px-5 py-2.5">
          <span
            className="whitespace-nowrap font-medium tracking-[0.07em]"
            style={{color: fontColor, fontSize: `${12.5 * fontScale}px`}}
          >
            .*I ENJOY LIFE NOW
          </span>
          <CloudGlyph className="h-[14px] w-[20px] shrink-0" />
          <span
            className="whitespace-nowrap font-medium tracking-[0.05em] tabular-nums"
            style={{color: fontColor, fontSize: `${12.5 * fontScale}px`}}
          >
            63°.*
          </span>
        </div>
      </div>

      <div
        className="relative z-10 flex flex-col items-center gap-3 pb-2 transition-opacity duration-200"
        style={{opacity}}
      >
        <span
          className="tracking-[0.06em]"
          style={{
            color: fontColor,
            opacity: 0.85,
            fontSize: `${12.5 * fontScale}px`,
          }}
        >
          上滑或点击解锁
        </span>
        <div className="h-[5px] w-[124px] rounded-full bg-white/80 shadow-sm" />
      </div>
    </div>
  );
};
