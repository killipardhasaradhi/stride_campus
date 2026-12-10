import React from 'react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * StrideCampus Brand Emblem:
 * Vibrant royal cobalt-indigo squircle uniting ascending stride steps,
 * an academic campus arch peak, and a north-star milestone spark —
 * embodying the motto: "Daily Strides. Shared Growth."
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', className = '' }) => {
  const boxSize =
    size === 'lg'
      ? 'w-16 h-16 rounded-[18px] shadow-md'
      : size === 'md'
      ? 'w-11 h-11 rounded-[13px] shadow-sm'
      : size === 'xs'
      ? 'w-7 h-7 rounded-[8px]'
      : 'w-9 h-9 rounded-[11px] shadow-xs';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden bg-gradient-to-br from-[#2563EB] via-[#3B5BDB] to-[#4F46E5] ring-1 ring-inset ring-white/20 ${boxSize} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[74%] h-[74%]"
      >
        {/* Step 1: Foundation stride */}
        <path
          d="M10 35.5H20.5C22.4 35.5 24 34 24 32.1V30.5H13.5C11.6 30.5 10 32 10 33.9V35.5Z"
          fill="white"
          fillOpacity="0.62"
        />
        {/* Step 2: Momentum stride */}
        <path
          d="M15.5 27.5H27.5C29.4 27.5 31 26 31 24.1V22.5H19C17.1 22.5 15.5 24 15.5 25.9V27.5Z"
          fill="white"
          fillOpacity="0.84"
        />
        {/* Step 3 + Campus Arch Peak */}
        <path
          d="M21 19.5L29.5 11.5L38 19.5H32.2L29.5 16.8L26.8 19.5H21Z"
          fill="white"
        />
        {/* Milestone Spark */}
        <path
          d="M36.5 9.5L37.4 11.8L39.7 12.7L37.4 13.6L36.5 15.9L35.6 13.6L33.3 12.7L35.6 11.8L36.5 9.5Z"
          fill="#FDE047"
        />
      </svg>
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
