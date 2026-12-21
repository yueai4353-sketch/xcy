import React from 'react';

export type AppId =
  | 'chat'
  | 'worldbook'
  | 'music'
  | 'journal'
  | 'preset'
  | 'bookmark'
  | 'calendar'
  | 'phone'
  | 'shop'
  | 'xiaohongshu'
  | 'settings'
  | 'theme'
  | 'storage'
  | 'profile';

export interface AppItem {
  id: AppId;
  label: string;
  description: string;
  tileClass: string;
  isDock?: boolean;
}

export const UPPER_APPS: AppItem[] = [
  {
    id: 'chat',
    label: '微信',
    description: 'AI 角色对话与日常消息占位',
    tileClass: 'glass-icon-blue',
  },
  {
    id: 'worldbook',
    label: '世界书',
    description: '长期记忆、背景知识与关键词触发设定',
    tileClass: 'glass-icon-blue',
  },
  {
    id: 'journal',
    label: '天气',
    description: '实时天气、温度与生活提示占位',
    tileClass: 'glass-icon-blue',
  },
  {
    id: 'preset',
    label: '预设',
    description: '对话风格与系统预设参数占位',
    tileClass: 'glass-icon-blue',
  },
];

export const PAGE2_APPS: AppItem[] = [
  {
    id: 'music',
    label: '音乐',
    description: '陪伴歌单与音频播放器占位',
    tileClass: 'glass-icon-blue',
  },
  {
    id: 'bookmark',
    label: '收藏',
    description: '收藏内容与高光片段占位',
    tileClass: 'glass-icon-blue',
  },
];

export const LOWER_APPS: AppItem[] = [
  {
    id: 'calendar',
    label: '日程',
    description: '日程安排、纪念日与待办提醒占位',
    tileClass: 'glass-icon-mint',
  },
  {
    id: 'phone',
    label: '查手机',
    description: '虚拟设备状态与动态占位',
    tileClass: 'glass-icon-mint',
  },
  {
    id: 'shop',
    label: '购物',
    description: '礼物清单与虚拟商店占位',
    tileClass: 'glass-icon-ice',
  },
  {
    id: 'xiaohongshu',
    label: '小红书',
    description: '图文动态与分享社区占位',
    tileClass: 'glass-icon-ice',
  },
];

export const DOCK_APPS: AppItem[] = [
  {
    id: 'settings',
    label: '设置',
    description: '系统偏好、锁屏预览与 PWA 安装',
    tileClass: 'glass-dock-tile',
    isDock: true,
  },
  {
    id: 'theme',
    label: '外观',
    description: '壁纸、图标风格与字体主题占位',
    tileClass: 'glass-dock-tile',
    isDock: true,
  },
  {
    id: 'storage',
    label: '存储',
    description: '本地数据与对话记录管理占位',
    tileClass: 'glass-dock-tile',
    isDock: true,
  },
  {
    id: 'profile',
    label: '卷宗',
    description: '世界卷宗与角色档案管理',
    tileClass: 'glass-dock-tile',
    isDock: true,
  },
];

export const ALL_APPS: AppItem[] = [
  ...UPPER_APPS,
  ...LOWER_APPS,
  ...PAGE2_APPS,
  ...DOCK_APPS,
];

/** Crisp solid glyphs faithfully matching Figure 1, supporting white or dark slate tones */
export const AppGlyph: React.FC<{
  id: AppId;
  className?: string;
  color?: string;
  cutoutColor?: string;
}> = ({
  id,
  className = 'w-[30px] h-[30px]',
  color = '#FFFFFF',
  cutoutColor,
}) => {
  const isWhite = color.toLowerCase() === '#ffffff' || color.toLowerCase() === 'white';
  const defaultCutout = isWhite ? '#BBD8F6' : '#F4F6F9';
  const hole = cutoutColor ?? defaultCutout;

  switch (id) {
    case 'chat':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 9.5C5 7.567 6.567 6 8.5 6H23.5C25.433 6 27 7.567 27 9.5V19.5C27 21.433 25.433 23 23.5 23H13.4L7.4 27.2C6.8 27.6 6 27.18 6 26.45V22.7C5.38 22.02 5 21.12 5 20.1V9.5Z"
            fill={color}
          />
          <circle cx="11.5" cy="14.5" r="1.45" fill={hole} />
          <circle cx="16" cy="14.5" r="1.45" fill={hole} />
          <circle cx="20.5" cy="14.5" r="1.45" fill={hole} />
        </svg>
      );
    case 'worldbook':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Hardcover tome body */}
          <rect x="6.5" y="4.5" width="19" height="23" rx="3.2" fill={color} />
          {/* Spine fold groove */}
          <rect x="10" y="5.6" width="1.6" height="15.8" rx="0.8" fill={hole} />
          {/* Bottom page block cutout */}
          <rect x="9.2" y="22.4" width="14.4" height="2.6" rx="1.3" fill={hole} />
          {/* World globe emblem on cover */}
          <circle cx="18.1" cy="13.6" r="4.4" fill={hole} />
          <ellipse
            cx="18.1"
            cy="13.6"
            rx="1.85"
            ry="3.9"
            stroke={color}
            strokeWidth="1.25"
          />
          <line
            x1="14"
            y1="13.6"
            x2="22.2"
            y2="13.6"
            stroke={color}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'music':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M24.5 5.4L12.5 8.1C11.62 8.3 11 9.08 11 9.98V21.05C10.22 20.56 9.25 20.32 8.22 20.48C6.31 20.77 4.9 22.25 5.01 23.86C5.13 25.55 6.82 26.75 8.8 26.55C10.75 26.35 12.25 24.92 12.25 23.22V13.4L23.5 10.85V18.85C22.72 18.36 21.75 18.12 20.72 18.28C18.81 18.57 17.4 20.05 17.51 21.66C17.63 23.35 19.32 24.55 21.3 24.35C23.25 24.15 24.75 22.72 24.75 21.02V6.35C24.75 5.75 24.2 5.28 24.5 5.4Z"
            fill={color}
          />
          <path
            d="M11.6 10.2L24.75 7.2V10.6L11.6 13.6V10.2Z"
            fill={color}
          />
        </svg>
      );
    case 'journal':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Minimal sun peeking behind a soft cloud */}
          <circle cx="20.8" cy="11.2" r="4.8" fill={color} opacity={isWhite ? 0.72 : 0.45} />
          <path
            d="M9.6 23.6H21.2C23.85 23.6 26 21.52 26 18.95C26 16.58 24.18 14.62 21.84 14.34C20.94 11.78 18.49 9.95 15.6 9.95C12.36 9.95 9.67 12.3 9.1 15.42C6.75 15.72 4.95 17.71 4.95 20.12C4.95 22.05 6.53 23.6 9.6 23.6Z"
            fill={color}
          />
        </svg>
      );
    case 'preset':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="7.8" width="22" height="3.2" rx="1.6" fill={color} />
          <circle cx="11.5" cy="9.4" r="3.4" fill={color} />
          <circle cx="11.5" cy="9.4" r="1.45" fill={hole} />
          <rect x="5" y="14.4" width="22" height="3.2" rx="1.6" fill={color} />
          <circle cx="20.5" cy="16" r="3.4" fill={color} />
          <circle cx="20.5" cy="16" r="1.45" fill={hole} />
          <rect x="5" y="21" width="22" height="3.2" rx="1.6" fill={color} />
          <circle cx="13.5" cy="22.6" r="3.4" fill={color} />
          <circle cx="13.5" cy="22.6" r="1.45" fill={hole} />
        </svg>
      );
    case 'bookmark':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M9 6.5C9 5.395 9.895 4.5 11 4.5H21C22.105 4.5 23 5.395 23 6.5V26.3C23 27.08 22.12 27.54 21.48 27.09L16 23.25L10.52 27.09C9.88 27.54 9 27.08 9 26.3V6.5Z"
            fill={color}
          />
        </svg>
      );
    case 'calendar':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="10.2" y="4.5" width="2.4" height="5" rx="1.2" fill={color} />
          <rect x="19.4" y="4.5" width="2.4" height="5" rx="1.2" fill={color} />
          <rect x="5" y="7.8" width="22" height="19" rx="4.2" fill={color} />
          <rect x="5" y="13.2" width="22" height="11.8" rx="2.5" fill={color} />
          <line x1="5" y1="13" x2="27" y2="13" stroke={hole} strokeWidth="1.6" />
          <circle cx="10.5" cy="17.2" r="1.4" fill={hole} />
          <circle cx="16" cy="17.2" r="1.4" fill={hole} />
          <circle cx="21.5" cy="17.2" r="1.4" fill={hole} />
          <circle cx="10.5" cy="21.8" r="1.4" fill={hole} />
          <circle cx="16" cy="21.8" r="1.4" fill={hole} />
        </svg>
      );
    case 'phone':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect
            x="9"
            y="4.5"
            width="14"
            height="23"
            rx="3.4"
            stroke={color}
            strokeWidth="2.8"
          />
          <line x1="13.5" y1="23.5" x2="18.5" y2="23.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'shop':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M11.5 11.2V9.5C11.5 7.015 13.515 5 16 5C18.485 5 20.5 7.015 20.5 9.5V11.2"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M6.8 11.6C6.95 10.68 7.74 10 8.67 10H23.33C24.26 10 25.05 10.68 25.2 11.6L26.75 23.6C26.94 24.95 25.89 26.15 24.53 26.15H7.47C6.11 26.15 5.06 24.95 5.25 23.6L6.8 11.6Z"
            fill={color}
          />
          <circle cx="12.2" cy="14" r="1.25" fill={hole} />
          <circle cx="19.8" cy="14" r="1.25" fill={hole} />
        </svg>
      );
    case 'xiaohongshu':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Open 3D box/package icon matching Figure 1 */}
          <path
            d="M16 5.5L26 10.5L16 15.5L6 10.5L16 5.5Z"
            stroke={color}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M6 10.5V21.2L16 26.4L26 21.2V10.5"
            stroke={color}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M16 15.5V26.4"
            stroke={color}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M16 15.5L12.6 19.6L4.2 15.1L6 10.5"
            fill={isWhite ? 'rgba(255,255,255,0.45)' : 'rgba(61,71,83,0.18)'}
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M16 15.5L19.4 19.6L27.8 15.1L26 10.5"
            fill={isWhite ? 'rgba(255,255,255,0.88)' : 'rgba(61,71,83,0.34)'}
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'settings':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M14.2 4.5H17.8L18.45 7.42C19.32 7.72 20.13 8.19 20.82 8.78L23.68 7.82L25.48 10.94L23.22 12.92C23.38 13.82 23.38 14.76 23.22 15.66L25.48 17.64L23.68 20.76L20.82 19.8C20.13 20.39 19.32 20.86 18.45 21.16L17.8 24.08H14.2L13.55 21.16C12.68 20.86 11.87 20.39 11.18 19.8L8.32 20.76L6.52 17.64L8.78 15.66C8.62 14.76 8.62 13.82 8.78 12.92L6.52 10.94L8.32 7.82L11.18 8.78C11.87 8.19 12.68 7.72 13.55 7.42L14.2 4.5Z"
            transform="translate(0 1.7)"
            fill={color}
          />
          <circle cx="16" cy="16" r="3.8" fill={hole} />
        </svg>
      );
    case 'theme':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 5.5C9.925 5.5 5 10.225 5 16.05C5 21.875 9.925 26.5 16 26.5C17.66 26.5 19 25.16 19 23.5C19 22.74 18.71 22.05 18.24 21.52C17.78 21.01 17.5 20.34 17.5 19.6C17.5 18.02 18.78 16.75 20.35 16.75H23.1C25.25 16.75 27 15 27 12.85C27 8.79 22.075 5.5 16 5.5Z"
            fill={color}
          />
          <circle cx="10.5" cy="16" r="1.75" fill={hole} />
          <circle cx="12.2" cy="11.2" r="1.75" fill={hole} />
          <circle cx="17.2" cy="9.8" r="1.75" fill={hole} />
          <circle cx="21.8" cy="12" r="1.75" fill={hole} />
        </svg>
      );
    case 'storage':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <ellipse cx="16" cy="9.2" rx="8.5" ry="3.6" fill={color} />
          <path
            d="M7.5 12.6V16.4C7.5 18.4 11.3 20 16 20C20.7 20 24.5 18.4 24.5 16.4V12.6C22.4 14.1 19.4 14.9 16 14.9C12.6 14.9 9.6 14.1 7.5 12.6Z"
            fill={color}
          />
          <path
            d="M7.5 19.2V22.8C7.5 24.8 11.3 26.4 16 26.4C20.7 26.4 24.5 24.8 24.5 22.8V19.2C22.4 20.7 19.4 21.5 16 21.5C12.6 21.5 9.6 20.7 7.5 19.2Z"
            fill={color}
          />
        </svg>
      );
    case 'profile':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="11.2" r="4.8" fill={color} />
          <path
            d="M6.8 24.8C7.6 20.6 11.4 17.8 16 17.8C20.6 17.8 24.4 20.6 25.2 24.8C25.35 25.55 24.75 26.2 24 26.2H8C7.25 26.2 6.65 25.55 6.8 24.8Z"
            fill={color}
          />
        </svg>
      );
  }
};

/** Soft fluffy cloud icon for the weather capsule widget */
export const CloudGlyph: React.FC<{className?: string}> = ({
  className = 'w-[22px] h-[15px]',
}) => (
  <svg viewBox="0 0 28 18" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="cloudGrad" x1="14" y1="2" x2="14" y2="17" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#DCE8F5" />
      </linearGradient>
    </defs>
    <path
      d="M7.5 16.5H20.8C23.67 16.5 26 14.22 26 11.4C26 8.81 24.04 6.66 21.5 6.35C20.53 3.45 17.8 1.35 14.58 1.35C10.95 1.35 7.94 4.02 7.39 7.5C4.36 7.77 2 10.26 2 13.3C2 15.07 3.42 16.5 5.18 16.5H7.5Z"
      fill="url(#cloudGrad)"
    />
  </svg>
);
