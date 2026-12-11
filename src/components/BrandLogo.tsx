import React from 'react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * StrideCampus Brand Emblem:
 * Displays the StrideCampus emblem inside a clean neutral badge container
 * tuned for both dark and light application shells.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', className = '' }) => {
  const boxSize =
    size === 'lg'
      ? 'w-16 h-16 rounded-2xl p-1.5'
      : size === 'md'
      ? 'w-10 h-10 rounded-xl p-1'
      : size === 'xs'
      ? 'w-7 h-7 rounded-lg p-0.5'
      : 'w-8 h-8 rounded-lg p-1';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden bg-white dark:bg-zinc-100 ring-1 ring-zinc-200 dark:ring-white/15 ${boxSize} ${className}`}
      aria-hidden="true"
    >
      <img
        src="/logo-mark.png"
        alt="StrideCampus logo"
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </span>
  );
};

interface BrandLockupProps {
  subtitle?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const BrandLockup: React.FC<BrandLockupProps> = ({
  subtitle,
  size = 'sm',
  className = '',
}) => {
  return (
    <div className={`flex items-center gap-2.5 min-w-0 ${className}`}>
      <BrandLogo size={size} />
      <div className="min-w-0">
        <p
          className={`font-display font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 leading-tight truncate ${
            size === 'md' ? 'text-[16px]' : 'text-[15px]'
          }`}
        >
          StrideCampus
        </p>
        {subtitle && (
          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
