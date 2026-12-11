import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export const surfaceClass =
  'rounded-xl bg-white dark:bg-[#11141B] border border-zinc-200/90 dark:border-white/[0.08]';

export const subSurfaceClass =
  'rounded-lg bg-zinc-50 dark:bg-[#171B24] border border-zinc-200/80 dark:border-white/[0.06]';

export const inputClass =
  'w-full h-10 rounded-lg bg-white dark:bg-[#0D1016] border border-zinc-200 dark:border-white/[0.11] px-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition-colors focus:border-blue-600 dark:focus:border-blue-500 focus:outline-none';

export const selectClass =
  'h-10 rounded-lg bg-white dark:bg-[#0D1016] border border-zinc-200 dark:border-white/[0.11] px-3 text-sm text-zinc-900 dark:text-zinc-100 transition-colors focus:border-blue-600 dark:focus:border-blue-500 focus:outline-none';

export const textareaClass =
  'w-full rounded-lg bg-white dark:bg-[#0D1016] border border-zinc-200 dark:border-white/[0.11] px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition-colors focus:border-blue-600 dark:focus:border-blue-500 focus:outline-none';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 rounded-lg border border-zinc-200 dark:border-white/[0.11] bg-white dark:bg-[#171B24] hover:bg-zinc-50 dark:hover:bg-white/[0.06] text-zinc-800 dark:text-zinc-100 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const btnGhost =
  'inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06] text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

interface SurfaceProps {
  children: React.ReactNode;
  className?: string;
}

export const Surface: React.FC<SurfaceProps> = ({ children, className = '' }) => (
  <div className={`${surfaceClass} ${className}`}>{children}</div>
);

interface SectionHeaderProps {
  title: string;
  description?: string;
  right?: React.ReactNode;
  className?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  description,
  right,
  className = '',
}) => (
  <div
    className={`flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-zinc-200/80 dark:border-white/[0.07] ${className}`}
  >
    <div className="min-w-0">
      <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        {title}
      </h2>
      {description && (
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          {description}
        </p>
      )}
    </div>
    {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
  </div>
);

export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface SegmentedTabsProps<T extends string> {
  items: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  className = '',
  ariaLabel = 'Section tabs',
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-100/90 dark:bg-[#171B24] border border-zinc-200/70 dark:border-white/[0.07] overflow-x-auto no-scrollbar max-w-full ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              active
                ? 'bg-white dark:bg-[#0D1016] text-zinc-950 dark:text-white border border-zinc-200/80 dark:border-white/[0.1]'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200 border border-transparent'
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={`tabular-nums text-[11px] ${
                  active ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  className = '',
}) => (
  <div className={`py-10 px-6 text-center flex flex-col items-center justify-center ${className}`}>
    <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-[#171B24] border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-center text-zinc-500 dark:text-zinc-400 mb-3">
      <Icon className="w-4.5 h-4.5" />
    </div>
    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</p>
    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 max-w-sm leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface StatusTextProps {
  tone?: 'neutral' | 'blue' | 'emerald' | 'amber' | 'rose';
  children: React.ReactNode;
  className?: string;
}

export const StatusText: React.FC<StatusTextProps> = ({
  tone = 'neutral',
  children,
  className = '',
}) => {
  const dotColors: Record<NonNullable<StatusTextProps['tone']>, string> = {
    neutral: 'bg-zinc-400 dark:bg-zinc-500',
    blue: 'bg-blue-600 dark:bg-blue-400',
    emerald: 'bg-emerald-600 dark:bg-emerald-400',
    amber: 'bg-amber-600 dark:bg-amber-400',
    rose: 'bg-rose-600 dark:bg-rose-400',
  };
  const textColors: Record<NonNullable<StatusTextProps['tone']>, string> = {
    neutral: 'text-zinc-500 dark:text-zinc-400',
    blue: 'text-blue-600 dark:text-blue-400',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
    rose: 'text-rose-600 dark:text-rose-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${textColors[tone]} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColors[tone]}`} aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
};

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}) => (
  <div
    className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    role="dialog"
    aria-modal="true"
  >
    <div
      className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#11141B] border border-zinc-200 dark:border-white/[0.1] overflow-hidden`}
    >
      <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-start justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white truncate">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.07] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 overflow-y-auto">{children}</div>
    </div>
  </div>
);

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onCancel,
}) => (
  <ModalShell title={title} onClose={onCancel} maxWidth="max-w-sm">
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            destructive
              ? 'bg-rose-500/10 text-rose-500'
              : 'bg-blue-500/10 text-blue-500'
          }`}
        >
          <AlertTriangle className="w-4.5 h-4.5" />
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">{message}</p>
      </div>
      <div className="flex items-center justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className={btnSecondary}>
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={destructive ? btnDanger : btnPrimary}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </ModalShell>
);
