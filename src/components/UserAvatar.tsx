import React, { useEffect, useState } from 'react';
import { AVATAR_CATALOG, AVATAR_FRAMES } from '../lib/catalog';

interface UserAvatarProps {
  displayName?: string;
  avatarId?: string;
  photoDataUrl?: string;
  avatarFrame?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-16 h-16 text-lg',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  displayName = 'Student',
  avatarId,
  photoDataUrl,
  avatarFrame = 'none',
  size = 'sm',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const avatarObj =
    AVATAR_CATALOG.find((a) => a.id === avatarId) || AVATAR_CATALOG[0];
  const frameObj =
    AVATAR_FRAMES.find((f) => f.id === avatarFrame) || AVATAR_FRAMES[0];

  const src =
    photoDataUrl && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(photoDataUrl)
      ? photoDataUrl
      : avatarObj.imagePath;

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('') || 'SC';

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0 select-none ${SIZE_MAP[size]} ${frameObj.ringClass} ${className}`}
    >
      {!imgError ? (
        <img
          src={src}
          alt={displayName}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="font-display font-bold text-zinc-700 dark:text-zinc-200">
          {initials}
        </span>
      )}
    </span>
  );
};
