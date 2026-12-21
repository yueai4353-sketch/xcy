import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../../hooks/usePWAInstall';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#3f4f63]/90 px-4 py-2 text-[calc(12px*var(--os-font-scale,1))] font-medium text-white shadow-lg backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>当前离线，已启用本地缓存</span>
    </div>
  );
};
