import {useEffect, useState} from 'react';

export interface FontSlot {
  slotIndex: number;
  name: string;
  family: string;
  source?: string;
  isDefault?: boolean;
  isEmpty?: boolean;
}

export interface WallpaperItem {
  id: string;
  name: string;
  url: string;
  createdAt: number;
}

export interface ThemePreferences {
  adaptiveSize: boolean;
  iconSize: number;
  whiteIcons: boolean;
  lightFrosted: boolean;
  fontSlots: FontSlot[];
  activeFontSlot: number;
  fontColor: string;
  fontScale: number;
  wallpapers: WallpaperItem[];
  activeWallpaperId: string | null;
  wallpaperOpacity: number;
  wallpaperBlur: number;
  wallpaperScale: number;
  wallpaperOffsetX: number;
  wallpaperOffsetY: number;
}

export const DEFAULT_FONT_FAMILY =
  "'Plus Jakarta Sans', 'PingFang SC', 'Noto Sans SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";

export const DEFAULT_FONT_COLOR = '#3d4753';

export const DEFAULT_FONT_SLOTS: FontSlot[] = [
  {
    slotIndex: 0,
    name: '默认圆体',
    family: DEFAULT_FONT_FAMILY,
    isDefault: true,
    isEmpty: false,
  },
  {slotIndex: 1, name: '空卡槽 2', family: '', isEmpty: true},
  {slotIndex: 2, name: '空卡槽 3', family: '', isEmpty: true},
  {slotIndex: 3, name: '空卡槽 4', family: '', isEmpty: true},
];

export const DEFAULT_THEME_PREFERENCES: ThemePreferences = {
  adaptiveSize: true,
  iconSize: 54,
  whiteIcons: true,
  lightFrosted: true,
  fontSlots: DEFAULT_FONT_SLOTS,
  activeFontSlot: 0,
  fontColor: DEFAULT_FONT_COLOR,
  fontScale: 100,
  wallpapers: [],
  activeWallpaperId: null,
  wallpaperOpacity: 100,
  wallpaperBlur: 0,
  wallpaperScale: 100,
  wallpaperOffsetX: 50,
  wallpaperOffsetY: 50,
};

const STORAGE_KEY = 'mini-phone-theme-prefs';
const IDB_NAME = 'mini-phone-db';
const IDB_STORE = 'kv';

function openThemeDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbReadTheme(): Promise<Partial<ThemePreferences> | null> {
  const db = await openThemeDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(STORAGE_KEY);
      req.onsuccess = () =>
        resolve(
          req.result && typeof req.result === 'object'
            ? (req.result as Partial<ThemePreferences>)
            : null,
        );
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbWriteTheme(prefs: ThemePreferences): Promise<void> {
  const db = await openThemeDb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(prefs, STORAGE_KEY);
  } catch {
    // Ignore IDB errors
  }
}

const loadedFontCache = new Set<string>();

export async function loadCustomFontSource(
  family: string,
  source: string,
): Promise<void> {
  const key = `${family}::${source.slice(0, 64)}`;
  if (loadedFontCache.has(key)) return;

  // Handle Google Fonts or external CSS stylesheets
  if (
    /^https?:\/\//i.test(source) &&
    (source.includes('fonts.googleapis.com') || source.toLowerCase().endsWith('.css'))
  ) {
    const existing = document.querySelector(`link[data-font-key="${family}"]`);
    if (!existing) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = source;
      link.dataset.fontKey = family;
      document.head.appendChild(link);
    }
    loadedFontCache.add(key);
    return;
  }

  // Binary font file (data URL or direct woff2/ttf/otf URL)
  const face = new FontFace(family, `url("${source}")`);
  const loaded = await face.load();
  document.fonts.add(loaded);
  loadedFontCache.add(key);
}

function normalizeSlots(raw: unknown): FontSlot[] {
  if (!Array.isArray(raw) || raw.length !== 4) {
    return DEFAULT_FONT_SLOTS;
  }
  return raw.map((item, idx) => {
    if (idx === 0) {
      return DEFAULT_FONT_SLOTS[0];
    }
    const candidate = item as Partial<FontSlot> | null;
    if (
      candidate &&
      !candidate.isEmpty &&
      typeof candidate.name === 'string' &&
      typeof candidate.family === 'string' &&
      candidate.family.trim()
    ) {
      return {
        slotIndex: idx,
        name: candidate.name,
        family: candidate.family,
        source: typeof candidate.source === 'string' ? candidate.source : undefined,
        isEmpty: false,
      };
    }
    return {slotIndex: idx, name: `空卡槽 ${idx + 1}`, family: '', isEmpty: true};
  });
}

function parseSavedTheme(
  parsed: Partial<ThemePreferences> | null | undefined,
): ThemePreferences {
  if (!parsed) return DEFAULT_THEME_PREFERENCES;
  const fontSlots = normalizeSlots(parsed.fontSlots);
  const activeIdx =
    typeof parsed.activeFontSlot === 'number' &&
    parsed.activeFontSlot >= 0 &&
    parsed.activeFontSlot < 4 &&
    !fontSlots[parsed.activeFontSlot]?.isEmpty
      ? parsed.activeFontSlot
      : 0;

  const wallpapers: WallpaperItem[] = Array.isArray(parsed.wallpapers)
    ? parsed.wallpapers.filter(
        (w): w is WallpaperItem =>
          Boolean(
            w &&
              typeof w.id === 'string' &&
              typeof w.url === 'string' &&
              w.url.trim(),
          ),
      )
    : [];

  const activeWallpaperId =
    typeof parsed.activeWallpaperId === 'string' &&
    wallpapers.some((w) => w.id === parsed.activeWallpaperId)
      ? parsed.activeWallpaperId
      : null;

  const clampNum = (val: unknown, min: number, max: number, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(min, Math.min(max, Math.round(val)))
      : fallback;

  return {
    adaptiveSize:
      typeof parsed.adaptiveSize === 'boolean'
        ? parsed.adaptiveSize
        : DEFAULT_THEME_PREFERENCES.adaptiveSize,
    iconSize: clampNum(
      parsed.iconSize,
      44,
      76,
      DEFAULT_THEME_PREFERENCES.iconSize,
    ),
    whiteIcons:
      typeof parsed.whiteIcons === 'boolean'
        ? parsed.whiteIcons
        : DEFAULT_THEME_PREFERENCES.whiteIcons,
    lightFrosted:
      typeof parsed.lightFrosted === 'boolean'
        ? parsed.lightFrosted
        : DEFAULT_THEME_PREFERENCES.lightFrosted,
    fontSlots,
    activeFontSlot: activeIdx,
    fontColor:
      typeof parsed.fontColor === 'string' &&
      /^#[0-9a-fA-F]{6}$/.test(parsed.fontColor)
        ? parsed.fontColor
        : DEFAULT_FONT_COLOR,
    fontScale: clampNum(
      parsed.fontScale,
      80,
      130,
      DEFAULT_THEME_PREFERENCES.fontScale,
    ),
    wallpapers,
    activeWallpaperId,
    wallpaperOpacity: clampNum(
      parsed.wallpaperOpacity,
      0,
      100,
      DEFAULT_THEME_PREFERENCES.wallpaperOpacity,
    ),
    wallpaperBlur: clampNum(
      parsed.wallpaperBlur,
      0,
      24,
      DEFAULT_THEME_PREFERENCES.wallpaperBlur,
    ),
    wallpaperScale: clampNum(
      parsed.wallpaperScale,
      50,
      200,
      DEFAULT_THEME_PREFERENCES.wallpaperScale,
    ),
    wallpaperOffsetX: clampNum(
      parsed.wallpaperOffsetX,
      0,
      100,
      DEFAULT_THEME_PREFERENCES.wallpaperOffsetX,
    ),
    wallpaperOffsetY: clampNum(
      parsed.wallpaperOffsetY,
      0,
      100,
      DEFAULT_THEME_PREFERENCES.wallpaperOffsetY,
    ),
  };
}

export function useThemePreferences() {
  const [prefs, setPrefs] = useState<ThemePreferences>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return parseSavedTheme(
          JSON.parse(saved) as Partial<ThemePreferences>,
        );
      }
    } catch {
      // Ignore storage errors and use defaults
    }
    return DEFAULT_THEME_PREFERENCES;
  });

  // Hydrate from IndexedDB on mount if wallpapers/fonts exceeded localStorage quota
  useEffect(() => {
    let active = true;
    void idbReadTheme().then((idbPrefs) => {
      if (!active || !idbPrefs) return;
      const normalized = parseSavedTheme(idbPrefs);
      setPrefs((prev) => {
        if (
          normalized.wallpapers.length > prev.wallpapers.length ||
          (normalized.activeWallpaperId && !prev.activeWallpaperId)
        ) {
          return normalized;
        }
        return prev;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // Apply global font scale CSS variable on root element
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty(
        '--os-font-scale',
        String((prefs.fontScale || 100) / 100),
      );
    }
  }, [prefs.fontScale]);

  // Restore any saved custom fonts into document.fonts on mount
  useEffect(() => {
    prefs.fontSlots.forEach((slot) => {
      if (!slot.isEmpty && !slot.isDefault && slot.source) {
        loadCustomFontSource(slot.family, slot.source).catch(() => {
          // Ignore unreachable saved URLs
        });
      }
    });
  }, [prefs.fontSlots]);

  useEffect(() => {
    void idbWriteTheme(prefs);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // If a huge font/wallpaper data URL exceeded localStorage quota, save compact mirror
      try {
        const compact: ThemePreferences = {
          ...prefs,
          fontSlots: prefs.fontSlots.map((slot) =>
            slot.source?.startsWith('data:')
              ? {...slot, source: undefined}
              : slot,
          ),
          wallpapers: prefs.wallpapers.filter(
            (w) => !w.url.startsWith('data:'),
          ),
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
      } catch {
        // Ignore storage errors
      }
    }
  }, [prefs]);

  const updatePrefs = (patch: Partial<ThemePreferences>) => {
    setPrefs((prev) => ({...prev, ...patch}));
  };

  const activeFont =
    prefs.fontSlots[prefs.activeFontSlot] && !prefs.fontSlots[prefs.activeFontSlot].isEmpty
      ? prefs.fontSlots[prefs.activeFontSlot]
      : prefs.fontSlots[0];

  return {prefs, updatePrefs, activeFont};
}
