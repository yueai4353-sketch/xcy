import React, {useRef, useState} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronsUpDown,
  Link2,
  User,
} from 'lucide-react';
import {
  compressImageFile,
  loadUserProfileAsync,
  loadUserProfileSync,
  loadWorldsAsync,
  loadWorldsSync,
  SAVED_USER_PROFILE_KEY,
  saveUserProfileStorage,
  saveWorldsStorage,
} from '../../utils/archiveStorage';

export interface StoredUserProfile {
  id: string;
  name: string;
  kind: 'user';
  role: string;
  bio: string;
  createdAt: number;
  avatar?: string;
  gender?: string;
  age?: string;
  occupation?: string;
  customSettings?: string;
  wechatId?: string;
  nickname?: string;
  signature?: string;
  phone?: string;
}

export {SAVED_USER_PROFILE_KEY};

interface StoredArchiveWorld {
  id: string;
  name: string;
  characters: Array<Record<string, unknown>>;
}

function findUserInWorlds(
  worlds: StoredArchiveWorld[] | null,
): StoredUserProfile | null {
  if (!Array.isArray(worlds)) return null;
  for (const world of worlds) {
    if (!Array.isArray(world.characters)) continue;
    const found = world.characters.find((c) => c && c.kind === 'user');
    if (found) {
      return found as unknown as StoredUserProfile;
    }
  }
  return null;
}

export function loadActiveUserProfile(): StoredUserProfile | null {
  const fromWorlds = findUserInWorlds(loadWorldsSync<StoredArchiveWorld>());
  if (fromWorlds) return fromWorlds;
  return loadUserProfileSync<StoredUserProfile>();
}

export async function loadActiveUserProfileAsync(): Promise<StoredUserProfile | null> {
  const worlds = await loadWorldsAsync<StoredArchiveWorld>();
  const fromWorlds = findUserInWorlds(worlds);
  if (fromWorlds) return fromWorlds;
  return loadUserProfileAsync<StoredUserProfile>();
}

export function saveActiveUserProfile(profile: StoredUserProfile): void {
  void saveUserProfileStorage(profile);

  const syncIntoWorlds = (worlds: StoredArchiveWorld[] | null) => {
    if (!Array.isArray(worlds)) return;
    let updated = false;
    const nextWorlds = worlds.map((world) => {
      if (!Array.isArray(world.characters)) return world;
      return {
        ...world,
        characters: world.characters.map((char) => {
          if (char && char.id === profile.id) {
            updated = true;
            return {
              ...char,
              ...profile,
            };
          }
          return char;
        }),
      };
    });

    if (updated) {
      void saveWorldsStorage(nextWorlds);
    }
  };

  const syncWorlds = loadWorldsSync<StoredArchiveWorld>();
  if (syncWorlds) {
    syncIntoWorlds(syncWorlds);
  } else {
    void loadWorldsAsync<StoredArchiveWorld>().then(syncIntoWorlds);
  }
}

interface UserProfilePageProps {
  initialProfile: StoredUserProfile | null;
  onBack: () => void;
  onSaved: (profile: StoredUserProfile) => void;
}

export const UserProfilePage: React.FC<UserProfilePageProps> = ({
  initialProfile,
  onBack,
  onSaved,
}) => {
  const initialAvatar = initialProfile?.avatar || '';
  const isUrlAvatar =
    initialAvatar.startsWith('http://') ||
    initialAvatar.startsWith('https://');

  const [avatar, setAvatar] = useState(isUrlAvatar ? '' : initialAvatar);
  const [avatarUrl, setAvatarUrl] = useState(isUrlAvatar ? initialAvatar : '');
  const [name, setName] = useState(initialProfile?.name || '新身份');
  const [gender, setGender] = useState(initialProfile?.gender || '保密');
  const [age, setAge] = useState(initialProfile?.age || '');
  const [occupation, setOccupation] = useState(
    initialProfile?.occupation || '',
  );
  const [nickname, setNickname] = useState(initialProfile?.nickname || '');
  const [wechatId, setWechatId] = useState(initialProfile?.wechatId || '');
  const [phone, setPhone] = useState(initialProfile?.phone || '');
  const [signature, setSignature] = useState(initialProfile?.signature || '');
  const [bio, setBio] = useState(
    initialProfile?.bio === '自定义用户身份' ? '' : initialProfile?.bio || '',
  );
  const [customSettings, setCustomSettings] = useState(
    initialProfile?.customSettings || '',
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 512, 0.82);
      setAvatar(compressed);
      setAvatarUrl('');
    } catch {
      // Ignore invalid image read errors
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName =
      name.trim() || nickname.trim() || wechatId.trim() || '新身份';
    const resolvedAvatar = avatar || avatarUrl.trim() || undefined;

    const saved: StoredUserProfile = {
      id: initialProfile?.id || `user-${Date.now()}`,
      name: displayName,
      kind: 'user',
      role: occupation.trim() || '用户身份',
      bio: bio.trim() || signature.trim() || '自定义用户身份',
      avatar: resolvedAvatar,
      gender,
      age: age.trim() || undefined,
      occupation: occupation.trim() || undefined,
      customSettings: customSettings.trim() || undefined,
      wechatId: wechatId.trim() || undefined,
      nickname: nickname.trim() || undefined,
      signature: signature.trim() || undefined,
      phone: phone.trim() || undefined,
      createdAt: initialProfile?.createdAt || Date.now(),
    };

    saveActiveUserProfile(saved);
    onSaved(saved);
  };

  const previewAvatar = avatar || avatarUrl.trim();

  return (
    <form
      onSubmit={handleSubmit}
      className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f3f3f4] text-[#1c1c1e] px-5 pb-7 pt-11"
    >
      {/* Top Bar */}
      <header className="flex h-[48px] shrink-0 items-center justify-between px-4 -mx-5 -mt-11 pt-11 mb-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回微信主页"
          className="glass-surface flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/75 active:scale-95"
        >
          <ChevronLeft className="h-[16px] w-[16px]" strokeWidth={2.2} />
          <span>返回</span>
        </button>

        <h1 className="text-[calc(17px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">用户信息</h1>

        <button
          type="submit"
          aria-label="保存用户信息"
          className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white text-[#1c1c1e] shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition hover:bg-[#fafafa] active:scale-95"
        >
          <Check className="h-[20px] w-[20px]" strokeWidth={2.2} />
        </button>
      </header>

      {/* Scrollable Form Body */}
      <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-10 pt-2">
        <div className="rounded-[26px] bg-white px-5 pb-6 pt-5 shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
          {/* Avatar Upload Circle */}
          <div className="flex flex-col items-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="上传头像"
              className="relative flex h-[86px] w-[86px] flex-col items-center justify-center overflow-hidden rounded-full bg-[#fce7ef] text-[#b46982] transition hover:bg-[#f9dce6]"
            >
              {previewAvatar ? (
                <img
                  src={previewAvatar}
                  alt="用户头像"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <>
                  <User className="h-[24px] w-[24px]" strokeWidth={1.8} />
                  <span className="mt-1 text-[calc(11px*var(--os-font-scale,1))] font-medium">
                    点击上传
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Paste Image URL */}
          <div className="mt-4 flex items-center gap-2.5">
            <Link2
              className="h-[17px] w-[17px] shrink-0 text-[#6e6e73]"
              strokeWidth={1.8}
            />
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => {
                setAvatarUrl(e.target.value);
                if (e.target.value.trim()) setAvatar('');
              }}
              placeholder="或粘贴图片URL..."
              className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
            />
          </div>

          <div className="mt-5 flex flex-col gap-4">
            {/* 名字 + 性别 */}
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="wc-user-name"
                  className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                >
                  名字 (Name)
                </label>
                <input
                  id="wc-user-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="新身份"
                  className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(15px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                />
              </div>
              <div className="w-[96px] shrink-0">
                <label
                  htmlFor="wc-user-gender"
                  className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                >
                  性别
                </label>
                <div className="relative flex h-[44px] items-center rounded-[12px] bg-[#f1f2f4]">
                  <select
                    id="wc-user-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="h-full w-full appearance-none bg-transparent pl-3.5 pr-7 text-[calc(15px*var(--os-font-scale,1))] text-[#1d1d1f] focus:outline-none"
                  >
                    <option value="保密">保密</option>
                    <option value="女">女</option>
                    <option value="男">男</option>
                    <option value="其他">其他</option>
                  </select>
                  <ChevronsUpDown
                    className="pointer-events-none absolute right-2.5 h-[14px] w-[14px] text-[#4e5056]"
                    strokeWidth={2}
                  />
                </div>
              </div>
            </div>

            {/* 年龄 + 职业 */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="wc-user-age"
                  className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                >
                  年龄 (Age)
                </label>
                <input
                  id="wc-user-age"
                  type="text"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="例如：24, 未知"
                  className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="wc-user-occupation"
                  className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                >
                  职业 (Occupation)
                </label>
                <input
                  id="wc-user-occupation"
                  type="text"
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  placeholder="例如：学生, 自由职业"
                  className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                />
              </div>
            </div>

            {/* 微信昵称 + 微信号 */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="wc-user-nickname"
                  className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                >
                  微信昵称
                </label>
                <input
                  id="wc-user-nickname"
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="输入微信昵称"
                  className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="wc-user-wechat-id"
                  className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
                >
                  微信号
                </label>
                <input
                  id="wc-user-wechat-id"
                  type="text"
                  value={wechatId}
                  onChange={(e) => setWechatId(e.target.value)}
                  placeholder="输入微信号"
                  className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                />
              </div>
            </div>

            {/* 电话号码 */}
            <div>
              <label
                htmlFor="wc-user-phone"
                className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
              >
                电话号码
              </label>
              <input
                id="wc-user-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="输入电话号码"
                className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] tabular-nums focus:outline-none"
              />
            </div>

            {/* 个性签名 */}
            <div>
              <label
                htmlFor="wc-user-signature"
                className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
              >
                个性签名
              </label>
              <input
                id="wc-user-signature"
                type="text"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder="写一句个性签名..."
                className="h-[44px] w-full rounded-[12px] bg-[#f1f2f4] px-3.5 text-[calc(14.5px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
              />
            </div>

            {/* 简介 */}
            <div>
              <label
                htmlFor="wc-user-bio"
                className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
              >
                简介 (Bio)
              </label>
              <textarea
                id="wc-user-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="简单描述一下自己，这会作为AI了解您的基础背景..."
                className="h-[88px] w-full resize-none rounded-[12px] bg-[#f1f2f4] px-3.5 py-3 text-[calc(14.5px*var(--os-font-scale,1))] leading-relaxed text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
              />
            </div>

            {/* 自定义设定 */}
            <div>
              <label
                htmlFor="wc-user-custom"
                className="mb-1.5 block text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#76777d]"
              >
                自定义设定 (Custom Settings)
              </label>
              <textarea
                id="wc-user-custom"
                rows={3}
                value={customSettings}
                onChange={(e) => setCustomSettings(e.target.value)}
                placeholder="更深度的性格爱好描述，对话的特殊要求等..."
                className="h-[96px] w-full resize-none rounded-[12px] bg-[#f1f2f4] px-3.5 py-3 text-[calc(14.5px*var(--os-font-scale,1))] leading-relaxed text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </main>
    </form>
  );
};
