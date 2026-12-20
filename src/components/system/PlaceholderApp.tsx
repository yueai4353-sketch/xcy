import React, {useState} from 'react';
import {ChevronLeft, Download, Lock, RotateCcw} from 'lucide-react';
import {ALL_APPS, AppGlyph, AppId} from './AppIcons';
import {usePWAInstall} from '../../hooks/usePWAInstall';

interface PlaceholderAppProps {
  appId: AppId;
  onClose: () => void;
  onLock: () => void;
  onReplaySplash: () => void;
}

export const PlaceholderApp: React.FC<PlaceholderAppProps> = ({
  appId,
  onClose,
  onLock,
  onReplaySplash,
}) => {
  const app = ALL_APPS.find((item) => item.id === appId) ?? ALL_APPS[0];
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <div className="os-wallpaper animate-os-app-open relative flex h-full w-full flex-col overflow-hidden px-5 pb-7 pt-11">
      {/* Compact Navigation Bar */}
      <header className="flex h-[48px] items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          className="glass-surface flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/75 active:scale-95"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>返回</span>
        </button>
        <h2 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#3d4753]">
          {app.label}
        </h2>
        <div className="w-[68px]" aria-hidden="true" />
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col items-center justify-center px-2">
        <div className="glass-surface flex w-full max-w-[320px] flex-col items-center rounded-[28px] px-6 py-8 text-center">
          <div
            className={`${app.tileClass} flex h-[76px] w-[76px] items-center justify-center rounded-[22px]`}
          >
            <AppGlyph id={app.id} className="h-[38px] w-[38px]" />
          </div>

          <h3 className="mt-5 text-[calc(19px*var(--os-font-scale,1))] font-semibold text-[#3d4753]">
            {app.label}
          </h3>
          <p className="mt-2 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#5c6d80]">
            {app.description}
          </p>

          {appId === 'settings' && (
            <div className="mt-6 flex w-full flex-col gap-2.5 text-left">
              <button
                type="button"
                onClick={onLock}
                className="flex min-h-[46px] w-full items-center justify-between rounded-[16px] bg-white/60 px-4 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/85 active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-[#617894]" />
                  锁定屏幕
                </span>
              </button>

              <button
                type="button"
                onClick={onReplaySplash}
                className="flex min-h-[46px] w-full items-center justify-between rounded-[16px] bg-white/60 px-4 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/85 active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <RotateCcw className="h-4 w-4 text-[#617894]" />
                  重新预览加载页
                </span>
              </button>

              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="flex min-h-[46px] w-full items-center justify-between rounded-[16px] bg-[#7aa8e2] px-4 text-[calc(14px*var(--os-font-scale,1))] font-medium text-white shadow-sm transition hover:bg-[#6999d6] active:scale-[0.98]"
                >
                  <span className="flex items-center gap-2.5">
                    <Download className="h-4 w-4" />
                    安装到主屏幕
                  </span>
                </button>
              )}

              {!isInstalled && !isInstallable && isIOS && (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(true)}
                  className="flex min-h-[46px] w-full items-center justify-between rounded-[16px] bg-white/60 px-4 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/85 active:scale-[0.98]"
                >
                  <span className="flex items-center gap-2.5">
                    <Download className="h-4 w-4 text-[#617894]" />
                    添加到 iPhone 主屏幕
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Home Indicator */}
      <button
        type="button"
        onClick={onClose}
        aria-label="返回主屏幕"
        className="mx-auto mt-4 flex h-6 w-36 items-center justify-center focus-visible:outline-none"
      >
        <div className="h-[5px] w-[124px] rounded-full bg-white/85 shadow-sm" />
      </button>

      {/* iOS Safari Install Guide Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#32455c]/30 p-6 backdrop-blur-sm">
          <div className="glass-surface w-full max-w-[300px] rounded-[26px] p-6 text-center">
            <h4 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#3d4753]">
              添加到主屏幕
            </h4>
            <p className="mt-3 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#556679]">
              1. 点击 Safari 底部的「分享」按钮。
              <br />
              2. 下滑并选择「添加到主屏幕」。
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-[14px] bg-white/80 py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
