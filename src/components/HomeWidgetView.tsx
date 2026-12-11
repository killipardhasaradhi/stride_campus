import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Flame,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { CheckInRecord, HabitItem, UserProfile, XpLedgerEntry } from '../types/platform';
import { isHabitScheduledOnDate, todayDateKey } from '../engines/trackingEngine';
import {
  DAILY_XP_CAP,
  getDailyXpEarned,
  xpProgressInCurrentLevel,
} from '../engines/gamificationEngine';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';
import { btnSecondary, subSurfaceClass, surfaceClass } from './ui/Primitives';

interface HomeWidgetViewProps {
  profile: UserProfile;
  habits: HabitItem[];
  checkins: CheckInRecord[];
  xpLedger: XpLedgerEntry[];
  lastXpGain?: { id: number; xp: number; coins: number; label: string } | null;
  onLogHabit: (habit: HabitItem, value: number, dateKey: string, isRest?: boolean) => Promise<void>;
  onOpenFullApp: () => void;
}

export const HomeWidgetView: React.FC<HomeWidgetViewProps> = ({
  profile,
  habits,
  checkins,
  xpLedger,
  lastXpGain,
  onLogHabit,
  onOpenFullApp,
}) => {
  const today = todayDateKey();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showPinTips, setShowPinTips] = useState(false);

  const scheduledToday = habits.filter((h) => isHabitScheduledOnDate(h, today));
  const checkinMap = new Map<string, CheckInRecord>();
  for (const c of checkins) {
    if (c.dateKey === today) {
      checkinMap.set(c.habitId, c);
    }
  }

  const doneCount = scheduledToday.filter((h) => {
    const rec = checkinMap.get(h.id);
    return rec && (rec.status === 'completed' || rec.status === 'partial');
  }).length;

  const topStreak = scheduledToday.reduce(
    (max, h) => Math.max(max, h.currentStreak || 0),
    profile.streakBest || 0
  );
  const dailyXp = getDailyXpEarned(xpLedger, today);
  const levelStats = xpProgressInCurrentLevel(profile.xp);

  const handleToggleQuick = async (habit: HabitItem) => {
    if (busyId) return;
    setBusyId(habit.id);
    try {
      await onLogHabit(habit, habit.targetValue, today, false);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#090B0E] text-zinc-900 dark:text-zinc-100 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-4">
        <AnimatePresence>
          {lastXpGain && (
            <motion.div
              key={lastXpGain.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mx-auto w-fit px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-mono font-medium flex items-center gap-1.5 tabular-nums"
            >
              <Sparkles className="w-3.5 h-3.5" />
              +{lastXpGain.xp} XP · +{lastXpGain.coins} Coins
            </motion.div>
          )}
        </AnimatePresence>

        <div className={`${surfaceClass} p-5 space-y-5`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="xs" />
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-zinc-950 dark:text-white truncate">
                  Daily Habit Widget
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                  {today} · {doneCount}/{scheduledToday.length} done
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <UserAvatar
                displayName={profile.displayName}
                avatarId={profile.avatarId}
                photoDataUrl={profile.photoDataUrl}
                avatarFrame={profile.avatarFrame}
                size="sm"
              />
              <button
                type="button"
                onClick={onOpenFullApp}
                title="Open full StrideCampus app"
                className={`${btnSecondary} min-h-[38px] px-3 text-xs`}
              >
                <span>Full App</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className={`${subSurfaceClass} p-3.5`}>
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                <Flame
                  className={`w-4 h-4 ${
                    topStreak >= 7
                      ? 'text-amber-500'
                      : topStreak > 0
                      ? 'text-orange-500'
                      : 'text-zinc-400'
                  }`}
                />
                Active Streak
              </div>
              <p className="mt-1 text-xl font-semibold text-zinc-950 dark:text-white tabular-nums">
                {topStreak}d
              </p>
            </div>

            <div className={`${subSurfaceClass} p-3.5 flex flex-col justify-between`}>
              <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-300">
                <span className="font-medium">Lv {levelStats.level}</span>
                <span className="font-mono tabular-nums text-[11px]">
                  {dailyXp}/{DAILY_XP_CAP}
                </span>
              </div>
              <div className="mt-2 space-y-1">
                <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{ width: `${levelStats.percent}%` }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-blue-600 dark:bg-blue-500 rounded-full"
                  />
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {profile.xp} total XP
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {scheduledToday.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No habits scheduled today. Open full app to add one.
              </div>
            ) : (
              scheduledToday.map((habit) => {
                const rec = checkinMap.get(habit.id);
                const done = rec?.status === 'completed' || rec?.status === 'partial';
                const streak = habit.currentStreak || 0;
                return (
                  <motion.button
                    key={habit.id}
                    type="button"
                    whileTap={{ scale: 0.99 }}
                    disabled={busyId === habit.id}
                    onClick={() => void handleToggleQuick(habit)}
                    className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors ${
                      done
                        ? 'border-emerald-500/30 bg-emerald-500/[0.07]'
                        : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1016] hover:bg-zinc-50 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-zinc-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium truncate ${
                            done
                              ? 'text-emerald-700 dark:text-emerald-300 line-through'
                              : 'text-zinc-950 dark:text-white'
                          }`}
                        >
                          {habit.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          Target {habit.targetValue} {habit.unit}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`text-xs font-mono font-medium tabular-nums inline-flex items-center gap-1 shrink-0 ${
                        streak >= 7
                          ? 'text-amber-600 dark:text-amber-400'
                          : streak > 0
                          ? 'text-orange-600 dark:text-orange-400'
                          : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      {streak}d
                    </div>
                  </motion.button>
                );
              })
            )}
          </div>

          <div className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPinTips((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline min-h-[36px]"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>How to pin this widget to iOS / Android</span>
            </button>
            <PWAInstallButton compact showGuideEvenIfUnsupported label="Pin Widget App" />
          </div>

          {showPinTips && (
            <div className={`${subSurfaceClass} p-3.5 text-xs text-zinc-600 dark:text-zinc-300 space-y-1.5 relative`}>
              <button
                type="button"
                onClick={() => setShowPinTips(false)}
                className="absolute top-2 right-2 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-white"
                aria-label="Close pin instructions"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <p className="font-semibold text-zinc-900 dark:text-white">
                Add Widget Shortcut to Your Phone:
              </p>
              <p>
                <strong>iPhone / iPad (Safari):</strong> Keep Widget Mode open, tap{' '}
                <strong>Share</strong> → <strong>Add to Home Screen</strong>.
              </p>
              <p>
                <strong>Android (Chrome):</strong> Install StrideCampus above, then long-press the
                app icon and drag the <strong>Quick Habit Widget</strong> shortcut onto your Home
                Screen.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
