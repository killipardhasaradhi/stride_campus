import React from 'react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * StrideCampus Brand Emblem:
 * Features the leaping scholar in a graduation cap ascending rising orange,
 * teal, and cobalt bars integrated with the stylized "S" stride ribbon.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', className = '' }) => {
  const boxSize =
    size === 'lg'
      ? 'w-20 h-20 rounded-2xl p-2 shadow-md'
      : size === 'md'
      ? 'w-11 h-11 rounded-[13px] p-1 shadow-sm'
      : size === 'xs'
      ? 'w-7 h-7 rounded-[8px] p-0.5'
      : 'w-9 h-9 rounded-[11px] p-1 shadow-xs';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden bg-white ring-1 ring-zinc-200/90 dark:ring-white/15 ${boxSize} ${className}`}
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
          className={`font-display font-bold tracking-tight text-zinc-950 dark:text-white leading-tight truncate ${
            size === 'md' ? 'text-[17px]' : 'text-[16px]'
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
