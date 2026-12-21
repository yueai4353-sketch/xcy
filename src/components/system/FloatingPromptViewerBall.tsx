import React, {useEffect, useRef, useState} from 'react';
import {Copy, Eye, Sparkles, Trash2, X} from 'lucide-react';
import {
  clearPromptViewerLogs,
  loadPromptViewerLogs,
  PROMPT_VIEWER_EVENT,
  PromptViewerLogItem,
} from '../../utils/promptViewerStorage';

export const FloatingPromptViewerBall: React.FC = () => {
  const [logs, setLogs] = useState<PromptViewerLogItem[]>(() =>
    loadPromptViewerLogs(),
  );
  const [isOpen, setIsOpen] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [copyHint, setCopyHint] = useState<string | null>(null);

  const [pos, setPos] = useState<{x: number; y: number}>(() => {
    try {
      const saved = localStorage.getItem('mini-phone-floating-ball-pos');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return {x: 88, y: 38};
  });

  const [isNearEdge, setIsNearEdge] = useState(false);
  const [edgeSide, setEdgeSide] = useState<'left' | 'right' | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{clientX: number; clientY: number; startX: number; startY: number}>({
    clientX: 0,
    clientY: 0,
    startX: 0,
    startY: 0,
  });
  const hasMovedRef = useRef(false);

  useEffect(() => {
    const handleUpdate = () => {
      setLogs(loadPromptViewerLogs());
    };
    const handleResetPos = () => {
      const center = {x: 50, y: 50};
      setPos(center);
      try {
        localStorage.setItem('mini-phone-floating-ball-pos', JSON.stringify(center));
      } catch {
        // ignore
      }
    };
    window.addEventListener(PROMPT_VIEWER_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    window.addEventListener('mini-phone:reset-floating-ball-pos', handleResetPos);
    return () => {
      window.removeEventListener(PROMPT_VIEWER_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('mini-phone:reset-floating-ball-pos', handleResetPos);
    };
  }, []);

  useEffect(() => {
    if (pos.x <= 8) {
      setIsNearEdge(true);
      setEdgeSide('left');
    } else if (pos.x >= 92) {
      setIsNearEdge(true);
      setEdgeSide('right');
    } else {
      setIsNearEdge(false);
      setEdgeSide(null);
    }
  }, [pos.x]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    isDraggingRef.current = true;
    hasMovedRef.current = false;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: pos.x,
      startY: pos.y,
    };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    if (Math.hypot(dx, dy) > 4) {
      hasMovedRef.current = true;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dxPct = (dx / vw) * 100;
    const dyPct = (dy / vh) * 100;

    const nextX = Math.max(2, Math.min(98, dragStartRef.current.startX + dxPct));
    const nextY = Math.max(6, Math.min(92, dragStartRef.current.startY + dyPct));

    setPos({x: nextX, y: nextY});
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);

    const finalPos = {x: pos.x, y: pos.y};
    setPos(finalPos);
    try {
      localStorage.setItem('mini-phone-floating-ball-pos', JSON.stringify(finalPos));
    } catch {
      // ignore
    }

    if (!hasMovedRef.current) {
      setIsOpen(true);
    }
  };

  const activeLog = logs.find((l) => l.id === selectedLogId) || logs[0] || null;

  const handleCopyText = (text: string) => {
    try {
      void navigator.clipboard.writeText(text);
      setCopyHint('已复制');
      setTimeout(() => setCopyHint(null), 1500);
    } catch {
      setCopyHint('复制失败');
      setTimeout(() => setCopyHint(null), 1500);
    }
  };
  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label="提示词查看器"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{left: `${pos.x}%`, top: `${pos.y}%`, touchAction: 'none'}}
        className={`fixed z-50 flex items-center justify-center select-none cursor-grab active:cursor-grabbing transition-transform duration-150 ${
          isNearEdge
            ? edgeSide === 'left'
              ? '-translate-x-[50%] -translate-y-1/2 opacity-75 hover:opacity-100'
              : 'translate-x-[50%] -translate-y-1/2 opacity-75 hover:opacity-100'
            : '-translate-x-1/2 -translate-y-1/2 opacity-90 hover:opacity-100'
        }`}
      >
        <div className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-white/85 text-[#4a6a8f] shadow-[0_4px_16px_rgba(80,115,155,0.18)] ring-1 ring-white/90 backdrop-blur-md">
          <Sparkles className="h-[17px] w-[17px] text-[#5b8fd9]" strokeWidth={2.2} />
        </div>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs animate-os-fade-in"
          onClick={() => setIsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[80vh] max-h-[580px] w-full max-w-[360px] flex-col overflow-hidden rounded-[26px] bg-[#f9f9fb] shadow-2xl"
          >
            <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-black/[0.06] bg-white px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#eef4ff] text-[#2d6fe8]">
                  <Eye className="h-4 w-4" strokeWidth={2.2} />
                </div>
                <h3 className="text-[calc(15.5px*var(--os-font-scale,1))] font-bold text-[#1c1c1e]">
                  提示词与AI响应
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {logs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearPromptViewerLogs()}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#8e8e93] hover:bg-[#f2f2f4] hover:text-[#e5484d]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#8e8e93] hover:bg-[#f2f2f4]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="custom-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto p-3.5 space-y-3">
              {logs.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-16 text-center text-[#8e8e93]">
                  <Sparkles className="mb-2.5 h-8 w-8 text-[#b8bcc4]" strokeWidth={1.5} />
                  <p className="text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#4a4c52]">
                    暂无 AI 返回内容
                  </p>
                  <p className="mt-1 max-w-[200px] text-[calc(12px*var(--os-font-scale,1))] text-[#8a8a8f]">
                    发送消息触发 AI 生成后，即可在此查看提示词与返回结果。
                  </p>
                </div>
              ) : (
                activeLog && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-[16px] bg-white px-3.5 py-2.5 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
                      <span className="text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">
                        {activeLog.title || 'AI 回复'}
                      </span>
                      <span className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8e8e93]">
                        {new Date(activeLog.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="rounded-[18px] bg-white p-3.5 shadow-[0_1px_6px_rgba(0,0,0,0.03)]">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[calc(12px*var(--os-font-scale,1))] font-semibold text-[#2d6fe8]">
                          AI 返回内容
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(activeLog.response)}
                          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[calc(11.5px*var(--os-font-scale,1))] text-[#6e6e73] hover:bg-[#f2f2f4]"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copyHint || '复制'}</span>
                        </button>
                      </div>
                      <div className="custom-scrollbar max-h-[260px] overflow-y-auto whitespace-pre-wrap break-words rounded-[12px] bg-[#f7f7f9] p-3 text-[calc(13px*var(--os-font-scale,1))] text-[#1c1c1e]">
                        {activeLog.response}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};