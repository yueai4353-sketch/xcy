import React, {useEffect, useRef, useState} from 'react';
import {MoreHorizontal, Trash2} from 'lucide-react';
import {CardSize, PhotoRatio} from './CharacterEditor';

export interface PlacedCardData {
  id: string;
  name: string;
  kind: 'character' | 'npc' | 'user';
  avatar?: string;
  photoRatio?: PhotoRatio;
  cardSize?: CardSize;
  posX: number; // percentage 0..100 inside canvas
  posY: number; // percentage 0..100 inside canvas
  rotation: number; // degrees
}

interface ArchivePolaroidCardProps {
  item: PlacedCardData;
  index: number;
  isEditing: boolean;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onOpen: () => void;
  onRequestDelete: () => void;
  onMoveEnd: (id: string, posX: number, posY: number) => void;
  onBringToFront: (id: string) => void;
  zIndex: number;
}

const getPhotoSize = (ratio: PhotoRatio = '1:1', size: CardSize = '随机') => {
  const baseMap: Record<PhotoRatio, {w: number; h: number}> = {
    '1:1': {w: 96, h: 96},
    '3:4': {w: 82, h: 109},
    '4:3': {w: 108, h: 81},
    '16:9': {w: 118, h: 66},
    '9:16': {w: 68, h: 120},
  };
  const scaleMap: Record<CardSize, number> = {
    随机: 1,
    小: 0.86,
    中: 0.98,
    大: 1.08,
  };
  const base = baseMap[ratio] ?? baseMap['1:1'];
  const scale = scaleMap[size] ?? 1;
  return {
    width: Math.round(base.w * scale),
    height: Math.round(base.h * scale),
  };
};

const BarcodeLines: React.FC<{className?: string}> = ({className = ''}) => (
  <svg
    viewBox="0 0 80 14"
    fill="currentColor"
    className={`h-[11px] w-full text-[#1f2024]/85 ${className}`}
    aria-hidden="true"
  >
    <rect x="0" y="0" width="2" height="14" />
    <rect x="4" y="0" width="1" height="14" />
    <rect x="7" y="0" width="3" height="14" />
    <rect x="12" y="0" width="1" height="14" />
    <rect x="15" y="0" width="2" height="14" />
    <rect x="19" y="0" width="1" height="14" />
    <rect x="22" y="0" width="3" height="14" />
    <rect x="27" y="0" width="1" height="14" />
    <rect x="30" y="0" width="1.5" height="14" />
    <rect x="33" y="0" width="3" height="14" />
    <rect x="38" y="0" width="1" height="14" />
    <rect x="41" y="0" width="2" height="14" />
    <rect x="45" y="0" width="1" height="14" />
    <rect x="48" y="0" width="3" height="14" />
    <rect x="53" y="0" width="1" height="14" />
    <rect x="56" y="0" width="2" height="14" />
    <rect x="60" y="0" width="1" height="14" />
    <rect x="63" y="0" width="3" height="14" />
    <rect x="68" y="0" width="1" height="14" />
    <rect x="71" y="0" width="2" height="14" />
    <rect x="75" y="0" width="1" height="14" />
    <rect x="78" y="0" width="2" height="14" />
  </svg>
);

const LONG_PRESS_MS = 260;

export const ArchivePolaroidCard: React.FC<ArchivePolaroidCardProps> = ({
  item,
  index,
  isEditing,
  canvasRef,
  onOpen,
  onRequestDelete,
  onMoveEnd,
  onBringToFront,
  zIndex,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragPos, setDragPos] = useState<{x: number; y: number} | null>(null);

  const timerRef = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startClientRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const startPosRef = useRef<{x: number; y: number}>({x: item.posX, y: item.posY});
  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const cardElRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const computeClampedPercent = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return {x: item.posX, y: item.posY};
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return {x: item.posX, y: item.posY};
    }

    const dxPct = ((clientX - startClientRef.current.x) / rect.width) * 100;
    const dyPct = ((clientY - startClientRef.current.y) / rect.height) * 100;

    return {
      x: Math.max(14, Math.min(86, startPosRef.current.x + dxPct)),
      y: Math.max(14, Math.min(84, startPosRef.current.y + dyPct)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();

    pointerIdRef.current = e.pointerId;
    startClientRef.current = {x: e.clientX, y: e.clientY};
    startPosRef.current = {x: item.posX, y: item.posY};
    draggingRef.current = false;
    movedRef.current = false;

    clearTimer();
    timerRef.current = window.setTimeout(() => {
      draggingRef.current = true;
      setIsDragging(true);
      onBringToFront(item.id);
      try {
        cardElRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic pointers
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(12);
      }
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const dx = e.clientX - startClientRef.current.x;
    const dy = e.clientY - startClientRef.current.y;
    const dist = Math.hypot(dx, dy);

    if (!draggingRef.current) {
      if (dist > 8) {
        clearTimer();
        movedRef.current = true;
      }
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    const next = computeClampedPercent(e.clientX, e.clientY);
    setDragPos(next);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    clearTimer();

    if (draggingRef.current) {
      const finalPos = computeClampedPercent(e.clientX, e.clientY);
      draggingRef.current = false;
      setIsDragging(false);
      setDragPos(null);
      try {
        cardElRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      onMoveEnd(item.id, finalPos.x, finalPos.y);
    } else if (!movedRef.current && !isEditing) {
      onOpen();
    }

    pointerIdRef.current = null;
  };

  const photoSize = getPhotoSize(item.photoRatio, item.cardSize);
  const currentX = dragPos ? dragPos.x : item.posX;
  const currentY = dragPos ? dragPos.y : item.posY;
  const badgeNum = String(index + 1).padStart(2, '0');
  const firstGlyph = (item.name || '角').trim().charAt(0) || '角';
  const isUser = item.kind === 'user';
  const isNpc = item.kind === 'npc';
  const kindLabel = isUser ? 'USER' : isNpc ? '配角' : 'CHAR';

  return (
    <div
      ref={cardElRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      style={{
        left: `${currentX}%`,
        top: `${currentY}%`,
        zIndex: isDragging ? 35 : zIndex,
        transform: `translate(-50%, -50%) rotate(${item.rotation}deg) scale(${
          isDragging ? 1.06 : 1
        })`,
        touchAction: isDragging ? 'none' : 'pan-y',
      }}
      className={`absolute select-none transition-[box-shadow,transform] duration-150 ${
        isDragging ? 'cursor-grabbing duration-0' : 'cursor-grab'
      }`}
    >
      {/* Decorative subtle tilted evidence papers behind the Polaroid (smaller scale matching Figure 2 vibe) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2"
      >
        {/* Top-left coordinate grid card */}
        <div
          className="absolute -left-[88px] -top-[78px] w-[104px] -rotate-[12deg] border border-black/[0.06] bg-white p-1.5 shadow-[0_3px_10px_rgba(0,0,0,0.08)]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px)',
            backgroundSize: '6px 6px',
          }}
        >
          <div className="font-mono text-[calc(6.5px*var(--os-font-scale,1))] tracking-[0.06em] text-[#5c5f66]">
            坐标记录
          </div>
          <div className="mt-0.5 font-mono text-[calc(7px*var(--os-font-scale,1))] font-semibold text-[#23252a]">
            [33 N, 179 W]
          </div>
          <BarcodeLines className="mt-1 opacity-75" />
        </div>

        {/* Top-right soft yellow memo slip */}
        <div className="absolute -top-[58px] left-[2px] h-[54px] w-[76px] rotate-[10deg] border border-black/[0.05] bg-[#fbf3b5] p-1.5 shadow-[0_3px_8px_rgba(0,0,0,0.08)]">
          <div className="font-mono text-[calc(6px*var(--os-font-scale,1))] font-bold tracking-[0.05em] text-[#5d5530]">
            备注：
          </div>
          <div className="mt-1 h-[2px] w-[75%] bg-[#8f834c]/40" />
          <div className="mt-1 h-[2px] w-[55%] bg-[#8f834c]/30" />
        </div>

        {/* Bottom-left lined dossier slip */}
        <div
          className="absolute -left-[104px] -top-[8px] h-[88px] w-[74px] rotate-[14deg] border border-black/[0.06] bg-[#fdfdfd] p-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.09)]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0px, transparent 10px, rgba(0,0,0,0.06) 10px, rgba(0,0,0,0.06) 11px)',
          }}
        >
          <div className="font-mono text-[calc(5.5px*var(--os-font-scale,1))] font-bold tracking-[0.08em] text-[#282a2e]">
            机密卷宗
          </div>
          <BarcodeLines className="mt-1 h-[8px] opacity-80" />
          <div className="mt-1.5 text-[calc(5px*var(--os-font-scale,1))] leading-[1.35] text-[#6d7077]">
            档案已归档
          </div>
        </div>
      </div>

      {/* Main Polaroid Frame */}
      <div
        className={`relative p-[5px] pb-[22px] ${
          isUser
            ? 'border border-[#f5cbd9] bg-[#fce7ef]'
            : 'bg-white'
        } ${
          isDragging
            ? 'shadow-[0_18px_36px_rgba(0,0,0,0.26)]'
            : 'shadow-[0_7px_20px_rgba(0,0,0,0.14)]'
        }`}
      >
        {/* Top translucent tape strip */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-[7px] left-1/2 h-[14px] w-[30px] -translate-x-1/2 shadow-[0_1px_2px_rgba(0,0,0,0.08)] ${
            isUser ? 'bg-[#fff2f6]/85' : 'bg-[#e8e7e2]/75'
          }`}
        />

        {/* Top-left dossier index label */}
        <div
          className={`pointer-events-none absolute -left-[7px] -top-[9px] z-10 -rotate-[5deg] rounded-[1px] px-1.5 py-[2px] font-mono text-[calc(8px*var(--os-font-scale,1))] font-bold tracking-[0.06em] text-white shadow-sm ${
            isUser
              ? 'bg-[#d47492]'
              : isNpc
                ? 'bg-[#4b5059]'
                : 'bg-[#242934]'
          }`}
        >
          {badgeNum} {kindLabel}
        </div>

        {/* Photo Inner Container */}
        <div
          style={{width: `${photoSize.width}px`, height: `${photoSize.height}px`}}
          className={`relative flex items-center justify-center overflow-hidden ${
            isUser ? 'bg-[#dca8ba]' : 'bg-[#6d7179]'
          }`}
        >
          {item.avatar ? (
            <img
              src={item.avatar}
              alt={item.name}
              draggable={false}
              referrerPolicy="no-referrer"
              className="pointer-events-none h-full w-full object-cover"
            />
          ) : (
            <span className="pointer-events-none text-[calc(26px*var(--os-font-scale,1))] font-extrabold text-white/95">
              {firstGlyph}
            </span>
          )}

          {/* Top-right ••• menu button or Delete button in edit mode */}
          {isEditing ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onRequestDelete();
              }}
              aria-label={`删除 ${item.name}`}
              className="absolute right-1 top-1 z-20 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#e04f44] text-white shadow-sm transition hover:bg-[#c83d33] active:scale-90"
            >
              <Trash2 className="h-[11px] w-[11px]" strokeWidth={2.2} />
            </button>
          ) : (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onRequestDelete();
              }}
              aria-label={`${item.name} 更多操作`}
              className="absolute right-1 top-1 z-20 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-black/32 text-white/95 backdrop-blur-[2px] transition hover:bg-black/50 active:scale-90"
            >
              <MoreHorizontal className="h-[13px] w-[13px]" strokeWidth={2.2} />
            </button>
          )}
        </div>

        {/* Bottom Caption */}
        <div
          className={`pointer-events-none mt-[5px] max-w-full truncate px-0.5 text-center text-[calc(11px*var(--os-font-scale,1))] font-bold leading-none ${
            isUser ? 'text-[#5b3543]' : 'text-[#1e2024]'
          }`}
        >
          {item.name}
        </div>
      </div>
    </div>
  );
};
