import React from 'react';
import {ThemePreferences} from '../../hooks/useThemePreferences';

interface WallpaperBackdropProps {
  prefs: ThemePreferences;
}

export const WallpaperBackdrop: React.FC<WallpaperBackdropProps> = ({prefs}) => {
  const activeWallpaper = prefs.wallpapers.find(
    (item) => item.id === prefs.activeWallpaperId,
  );

  if (!activeWallpaper || !activeWallpaper.url) {
    return null;
  }

  const opacity = Math.max(0, Math.min(100, prefs.wallpaperOpacity)) / 100;
  const blur = Math.max(0, Math.min(24, prefs.wallpaperBlur));
  const scale = Math.max(50, Math.min(200, prefs.wallpaperScale)) / 100;
  const offsetX = Math.max(0, Math.min(100, prefs.wallpaperOffsetX));
  const offsetY = Math.max(0, Math.min(100, prefs.wallpaperOffsetY));

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <img
        src={activeWallpaper.url}
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full select-none object-cover transition-[opacity,filter] duration-150"
        style={{
          opacity,
          filter: blur > 0 ? `blur(${blur}px)` : undefined,
          objectPosition: `${offsetX}% ${offsetY}%`,
          transform: `scale(${scale})`,
          transformOrigin: `${offsetX}% ${offsetY}%`,
        }}
      />
    </div>
  );
};
