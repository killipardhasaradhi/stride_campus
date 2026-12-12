import React from 'react';

interface StrideRunnerIconProps {
  className?: string;
  variant?: 'blue' | 'splash';
}

export const StrideRunnerIcon: React.FC<StrideRunnerIconProps> = ({
  className = 'w-10 h-10',
  variant = 'blue',
}) => {
  const gradId = variant === 'splash' ? 'scMarkSplash' : 'scMarkBlue';
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        {variant === 'splash' ? (
          <linearGradient id={gradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0ECFF" />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>
        ) : (
          <linearGradient id={gradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        )}
      </defs>
      <rect x="6" y="21" width="11" height="3" rx="1.5" fill={`url(#${gradId})`} opacity="0.65" />
      <rect x="3" y="28" width="14" height="3" rx="1.5" fill={`url(#${gradId})`} opacity="0.45" />
      <rect x="8" y="35" width="9" height="3" rx="1.5" fill={`url(#${gradId})`} opacity="0.3" />
      <circle cx="43.5" cy="13.5" r="5.5" fill={`url(#${gradId})`} />
      <path
        d="M25.5 24.5C27.4 20.6 31.3 18.4 35.6 18.8L41.4 19.4C43.7 19.7 45.7 21.1 46.8 23.1L49.4 27.6L55.2 26.2C56.8 25.8 58.3 26.9 58.6 28.5C58.9 30.1 57.8 31.6 56.2 31.9L48.1 33.6C46.5 33.9 44.8 33.1 44 31.6L41.7 27.5L37.5 34.4L44.6 40.3C45.9 41.4 46.4 43.2 45.8 44.8L42.2 54.4C41.6 56 39.8 56.8 38.2 56.2C36.6 55.6 35.8 53.8 36.4 52.2L39.2 44.6L32.1 38.8L27.5 46.6C26.9 47.6 25.9 48.3 24.7 48.5L15.1 50.1C13.4 50.4 11.8 49.2 11.5 47.6C11.2 45.9 12.4 44.3 14.1 44L22.3 42.6L29.6 30.4L32.5 25.4L29.4 25.1L25.8 28.8C24.6 30 22.7 30 21.6 28.8C20.5 27.7 20.5 25.8 21.7 24.7L25.5 24.5Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
};

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', className = '' }) => {
  const boxSize =
    size === 'lg'
      ? 'w-12 h-12 rounded-xl p-2'
      : size === 'md'
      ? 'w-9 h-9 rounded-lg p-1.5'
      : size === 'xs'
      ? 'w-6 h-6 rounded-md p-1'
      : 'w-8 h-8 rounded-lg p-1.5';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 bg-[#111827] dark:bg-[#2563EB] text-white ${boxSize} ${className}`}
      aria-hidden="true"
    >
      <StrideRunnerIcon className="w-full h-full" variant="splash" />
    </span>
  );
};

interface InitialAvatarProps {
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const InitialAvatar: React.FC<InitialAvatarProps> = ({
  name = 'Student',
  size = 'sm',
  className = '',
}) => {
  const clean = name.trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : (clean.slice(0, 1) || 'S').toUpperCase();

  const sizeClass =
    size === 'xl'
      ? 'w-16 h-16 text-xl'
      : size === 'lg'
      ? 'w-12 h-12 text-base'
      : size === 'md'
      ? 'w-10 h-10 text-sm'
      : size === 'xs'
      ? 'w-7 h-7 text-[11px]'
      : 'w-8 h-8 text-xs';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-[#111827] dark:bg-[#2563EB] text-white font-display font-bold tracking-tight shrink-0 select-none ring-1 ring-black/10 dark:ring-white/15 ${sizeClass} ${className}`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
};

interface BrandLockupProps {
  size?: 'sm' | 'md';
  className?: string;
}

export const BrandLockup: React.FC<BrandLockupProps> = ({ size = 'sm', className = '' }) => (
  <div className={`flex items-center gap-2.5 min-w-0 ${className}`}>
    <BrandLogo size={size} />
    <span
      className={`font-display font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6] whitespace-nowrap shrink-0 ${
        size === 'md' ? 'text-[17px]' : 'text-[15px]'
      }`}
    >
      StrideCampus
    </span>
  </div>
);
