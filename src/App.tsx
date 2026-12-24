/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect, useState} from 'react';
import {AppId} from './components/system/AppIcons';
import {ArchivesApp} from './components/archives/ArchivesApp';
import {ChatApp} from './components/chat/ChatApp';
import {HomeScreen} from './components/system/HomeScreen';
import {LockScreen} from './components/system/LockScreen';
import {OfflineBanner} from './components/system/OfflineBanner';
import {PlaceholderApp} from './components/system/PlaceholderApp';
import {PresetApp} from './components/preset/PresetApp';
import {SettingsApp} from './components/settings/SettingsApp';
import {SplashScreen} from './components/system/SplashScreen';
import {FloatingPromptViewerBall} from './components/system/FloatingPromptViewerBall';
import {ThemeApp} from './components/theme/ThemeApp';
import {MemoryApp} from './components/memory/MemoryApp';
import {WorldbookApp} from './components/worldbook/WorldbookApp';
import {useThemePreferences} from './hooks/useThemePreferences';

type ScreenStage = 'splash' | 'lock' | 'home';

export default function App() {
  const [stage, setStage] = useState<ScreenStage>('splash');
  const [activeApp, setActiveApp] = useState<AppId | null>(null);
  const [promptViewerEnabled, setPromptViewerEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('mini-phone-system-settings-v1');
      if (!raw) return false;
      return Boolean(JSON.parse(raw).promptViewerEnabled);
    } catch {
      return false;
    }
  });
  const {prefs: themePrefs, updatePrefs: updateThemePrefs, activeFont} =
    useThemePreferences();

  // 启动时读取 fullscreen-mode 设置并应用到 html
  useEffect(() => {
    try {
      if (localStorage.getItem('desktop_fullscreen_mode') === 'true') {
        document.documentElement.classList.add('fullscreen-mode');
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const syncPromptViewer = () => {
      try {
        const raw = localStorage.getItem('mini-phone-system-settings-v1');
        if (raw) {
          setPromptViewerEnabled(Boolean(JSON.parse(raw).promptViewerEnabled));
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('mini-phone:system-settings-updated', syncPromptViewer);
    window.addEventListener('storage', syncPromptViewer);
    return () => {
      window.removeEventListener('mini-phone:system-settings-updated', syncPromptViewer);
      window.removeEventListener('storage', syncPromptViewer);
    };
  }, []);

  const handleLock = () => {
    setActiveApp(null);
    setStage('lock');
  };

  const handleReplaySplash = () => {
    setActiveApp(null);
    setStage('splash');
  };

  return (
    <div className="app-container relative w-full h-[100vh] flex justify-center overflow-hidden">
      {/* Background Layer - 铺满且不加安全区边距 */}
      <div
        className="absolute inset-0 z-0 pointer-events-none"
        style={{
          background: stage === 'home'
            ? (themePrefs.wallpapers.find(w => w.id === themePrefs.activeWallpaperId)?.url
              ? 'transparent'
              : 'linear-gradient(135deg, #d6e6f6 0%, #c4dbf5 100%)')
            : '#f3f3f3',
        }}
      />

      <div
        className="home-container relative z-10 w-full max-w-7xl h-full flex flex-col overflow-hidden sm:max-w-[390px]"
        style={{fontFamily: activeFont?.family}}
      >
        {stage === 'splash' && (
          <SplashScreen onComplete={() => setStage('lock')} />
        )}

        {stage === 'lock' && (
          <LockScreen
            themePrefs={themePrefs}
            fontFamily={activeFont?.family}
            fontColor={themePrefs.fontColor}
            onUnlock={() => setStage('home')}
          />
        )}

        {stage === 'home' && (
          <HomeScreen
            themePrefs={themePrefs}
            onOpenApp={(id) => setActiveApp(id)}
          />
        )}

        {stage === 'home' && activeApp === 'chat' && (
          <div className="absolute inset-0 z-20 bg-[#f3f3f4] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <ChatApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'theme' && (
          <div className="absolute inset-0 z-20 bg-[#f5f5f7] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <ThemeApp
              prefs={themePrefs}
              onUpdatePrefs={updateThemePrefs}
              onClose={() => setActiveApp(null)}
            />
          </div>
        )}

        {stage === 'home' && activeApp === 'profile' && (
          <div className="absolute inset-0 z-20 bg-[#f4f4f6] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <ArchivesApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'preset' && (
          <div className="absolute inset-0 z-20 bg-[#f5f5f7] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <PresetApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'worldbook' && (
          <div className="absolute inset-0 z-20 bg-[#f5f5f7] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <WorldbookApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'storage' && (
          <div className="absolute inset-0 z-20 bg-[#f5f5f7] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <MemoryApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'settings' && (
          <div className="absolute inset-0 z-20 bg-[#fcfcfd] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <SettingsApp
              onClose={() => setActiveApp(null)}
              onLock={handleLock}
              onReplaySplash={handleReplaySplash}
            />
          </div>
        )}

        {stage === 'home' &&
          activeApp &&
          activeApp !== 'chat' &&
          activeApp !== 'theme' &&
          activeApp !== 'profile' &&
          activeApp !== 'preset' &&
          activeApp !== 'worldbook' &&
          activeApp !== 'storage' &&
          activeApp !== 'settings' && (
            <div className="absolute inset-0 z-20 bg-[#d6e6f6] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
              <PlaceholderApp
                appId={activeApp}
                onClose={() => setActiveApp(null)}
                onLock={handleLock}
                onReplaySplash={handleReplaySplash}
              />
            </div>
          )}
      </div>

      <OfflineBanner />
      {stage === 'home' && promptViewerEnabled && <FloatingPromptViewerBall />}
    </div>
  );
}
