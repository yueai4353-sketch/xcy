/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useState} from 'react';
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
import {ThemeApp} from './components/theme/ThemeApp';
import {WorldbookApp} from './components/worldbook/WorldbookApp';
import {useThemePreferences} from './hooks/useThemePreferences';

type ScreenStage = 'splash' | 'lock' | 'home';

export default function App() {
  const [stage, setStage] = useState<ScreenStage>('splash');
  const [activeApp, setActiveApp] = useState<AppId | null>(null);
  const {prefs: themePrefs, updatePrefs: updateThemePrefs, activeFont} =
    useThemePreferences();

  const handleLock = () => {
    setActiveApp(null);
    setStage('lock');
  };

  const handleReplaySplash = () => {
    setActiveApp(null);
    setStage('splash');
  };

  return (
    <div className="studio-backdrop flex h-[100vh] w-full items-center justify-center overflow-hidden sm:p-4">
      <div
        className="relative h-full w-full overflow-hidden bg-[#d6e6f6] sm:h-[min(calc(100vh-32px),844px)] sm:min-h-0 sm:w-[min(calc(100vw-32px),390px)] sm:rounded-[44px] sm:shadow-[0_24px_70px_-20px_rgba(92,126,172,0.38),0_0_0_1px_rgba(255,255,255,0.75)]"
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
          <div className="absolute inset-0 z-20">
            <ChatApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'theme' && (
          <div className="absolute inset-0 z-20">
            <ThemeApp
              prefs={themePrefs}
              onUpdatePrefs={updateThemePrefs}
              onClose={() => setActiveApp(null)}
            />
          </div>
        )}

        {stage === 'home' && activeApp === 'profile' && (
          <div className="absolute inset-0 z-20">
            <ArchivesApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'preset' && (
          <div className="absolute inset-0 z-20">
            <PresetApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'worldbook' && (
          <div className="absolute inset-0 z-20">
            <WorldbookApp onClose={() => setActiveApp(null)} />
          </div>
        )}

        {stage === 'home' && activeApp === 'settings' && (
          <div className="absolute inset-0 z-20">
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
          activeApp !== 'settings' && (
            <div className="absolute inset-0 z-20">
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
    </div>
  );
}
