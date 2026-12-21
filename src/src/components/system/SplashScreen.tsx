import React, {useEffect} from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({onComplete}) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 1450);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <button
      type="button"
      onClick={onComplete}
      aria-label="进入锁屏界面"
      className="os-wallpaper relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-8 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
    >
      <div className="animate-os-fade-in flex flex-col items-center">
        <div className="glass-calendar animate-os-pulse-soft flex h-[92px] w-[92px] items-center justify-center rounded-[28px]">
          <svg
            viewBox="0 0 40 40"
            fill="none"
            className="h-[46px] w-[46px]"
            aria-hidden="true"
          >
            <rect
              x="10"
              y="4.5"
              width="20"
              height="31"
              rx="5.5"
              stroke="#FFFFFF"
              strokeWidth="2.8"
            />
            <line
              x1="16"
              y1="30.5"
              x2="24"
              y2="30.5"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <h1 className="mt-6 text-[calc(22px*var(--os-font-scale,1))] font-semibold tracking-[0.06em] text-[#3d4753]">
          海燕月
        </h1>
        <p className="mt-1.5 text-[calc(13px*var(--os-font-scale,1))] tracking-[0.04em] text-[#607083]">
          正在启动桌面
        </p>

        <div className="mt-8 h-[4px] w-[148px] overflow-hidden rounded-full bg-white/45">
          <div className="animate-os-progress h-full w-full rounded-full bg-white/95" />
        </div>
      </div>
    </button>
  );
};
