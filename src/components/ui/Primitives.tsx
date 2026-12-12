import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, WifiOff, X } from 'lucide-react';

export const surfaceClass =
  'rounded-xl bg-white dark:bg-[#14171F] border border-[#E5E7EB] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none';

export const subSurfaceClass =
  'rounded-lg bg-[#F3F4F6] dark:bg-[#1B1F2A] border border-[#E5E7EB]/80 dark:border-white/[0.06]';

export const inputClass =
  'w-full min-h-[44px] rounded-lg bg-white dark:bg-[#0F1218] border border-[#D1D5DB] dark:border-white/[0.12] px-3.5 text-sm text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6B7280] transition-colors focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none';

export const selectClass =
  'min-h-[44px] rounded-lg bg-white dark:bg-[#0F1218] border border-[#D1D5DB] dark:border-white/[0.12] px-3.5 text-sm text-[#111827] dark:text-[#F3F4F6] transition-colors focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none';

export const textareaClass =
  'w-full rounded-lg bg-white dark:bg-[#0F1218] border border-[#D1D5DB] dark:border-white/[0.12] px-3.5 py-2.5 text-sm text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6B7280] transition-colors focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

export const btnPrimaryPill =
  'inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-lg border border-[#E5E7EB] dark:border-white/[0.1] bg-white dark:bg-[#1B1F2A] hover:bg-[#F3F4F6] dark:hover:bg-[#232836] active:scale-[0.98] text-[#111827] dark:text-[#F3F4F6] text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

export const btnGhost =
  'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A] text-sm font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

export const btnFabPlus =
  'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.97] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 shadow-xs';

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
    className={`flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#E5E7EB] dark:border-white/[0.08] ${className}`}
  >
    <div className="min-w-0">
      <h2 className="text-[15px] font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
        {title}
      </h2>
      {description && (
        <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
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
  layoutId?: string;
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  className = '',
  ariaLabel = 'Section tabs',
  layoutId = 'scSegmentedIndicator',
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3F4F6] dark:bg-[#14171F] border border-[#E5E7EB] dark:border-white/[0.08] overflow-x-auto no-scrollbar max-w-full ${className}`}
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
            className={`relative inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              active
                ? 'text-[#111827] dark:text-[#F3F4F6]'
                : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F4F6]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute inset-0 rounded-md bg-white dark:bg-[#232836] shadow-xs border border-[#E5E7EB]/80 dark:border-white/[0.06]"
              />
            )}
            <span className="relative z-10">{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={`relative z-10 tabular-nums text-[11px] ${
                  active
                    ? 'text-[#2563EB] dark:text-[#60A5FA] font-bold'
                    : 'text-[#9CA3AF] dark:text-[#6B7280]'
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
    <div className="w-11 h-11 rounded-xl bg-[#F3F4F6] dark:bg-[#1B1F2A] border border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] mb-3">
      <Icon className="w-5 h-5" />
    </div>
    <p className="text-sm font-bold text-[#111827] dark:text-[#F3F4F6]">{title}</p>
    <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF] max-w-sm leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface StatusTextProps {
  children: React.ReactNode;
  tone?: 'neutral' | 'blue' | 'emerald' | 'amber' | 'red';
  className?: string;
}

const statusToneClasses: Record<NonNullable<StatusTextProps['tone']>, string> = {
  neutral: 'text-[#6B7280] dark:text-[#9CA3AF]',
  blue: 'text-[#2563EB] dark:text-[#60A5FA]',
  emerald: 'text-[#059669] dark:text-[#34D399]',
  amber: 'text-[#D97706] dark:text-[#FBBF24]',
  red: 'text-[#DC2626] dark:text-[#F87171]',
};

export const StatusText: React.FC<StatusTextProps> = ({
  children,
  tone = 'neutral',
  className = '',
}) => (
  <span className={`text-xs font-semibold ${statusToneClasses[tone]} ${className}`}>
    {children}
  </span>
);

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
  headerIcon?: React.ReactNode;
  hideHeaderBorder?: boolean;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-lg',
  headerIcon,
  hideHeaderBorder = false,
}) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.16 }}
    className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    role="dialog"
    aria-modal="true"
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <motion.div
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className={`w-full ${maxWidth} max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#14171F] border border-[#E5E7EB] dark:border-white/[0.1] overflow-hidden shadow-2xl`}
    >
      {/* Mobile drag handle indicator */}
      <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
        <span className="w-9 h-1 rounded-full bg-[#D1D5DB] dark:bg-white/20" />
      </div>

      <div
        className={`px-5 py-3.5 flex items-center justify-between gap-3 shrink-0 ${
          hideHeaderBorder ? '' : 'border-b border-[#E5E7EB] dark:border-white/[0.08]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {headerIcon}
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="w-9 h-9 -mr-1 rounded-lg flex items-center justify-center text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 overflow-y-auto">{children}</div>
    </motion.div>
  </motion.div>
);

interface AnimatedSwitchProps {
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
}

export const AnimatedSwitch: React.FC<AnimatedSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
      checked ? 'bg-[#2563EB] justify-end' : 'bg-[#D1D5DB] dark:bg-[#2E3446] justify-start'
    }`}
  >
    <motion.span
      layout
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
      className="block h-5 w-5 rounded-full bg-white shadow-xs"
    />
  </button>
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
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
            destructive
              ? 'bg-[#DC2626]/10 text-[#DC2626] dark:text-[#F87171]'
              : 'bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA]'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">{message}</p>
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

interface OfflineBannerProps {
  isOnline: boolean;
  queuedCount: number;
  onSync?: () => Promise<void>;
  syncing?: boolean;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOnline,
  queuedCount,
  onSync,
  syncing = false,
}) => (
  <AnimatePresence>
    {(!isOnline || queuedCount > 0) && (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.18 }}
        className="rounded-xl border border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            {!isOnline
              ? `Offline mode active. Habit check-ins are queued locally${
                  queuedCount > 0 ? ` (${queuedCount} pending)` : ''
                }.`
              : `${queuedCount} offline check-in${queuedCount === 1 ? '' : 's'} ready to sync.`}
          </span>
        </div>
        {isOnline && queuedCount > 0 && onSync && (
          <button
            type="button"
            onClick={() => void onSync()}
            disabled={syncing}
            className="px-3 min-h-[32px] rounded-md bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {syncing ? 'Syncing...' : 'Sync Now'}
          </button>
        )}
      </motion.div>
    )}
  </AnimatePresence>
);
