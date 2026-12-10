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
import { DAILY_XP_CAP, getDailyXpEarned, xpProgressInCurrentLevel } from '../engines/gamificationEngine';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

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
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#0F0F0F] text-zinc-950 dark:text-zinc-100 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-4">
        {/* Floating XP Animation Burst */}
        <AnimatePresence>
          {lastXpGain && (
            <motion.div
              key={lastXpGain.id}
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.25 }}
              className="mx-auto w-fit px-4 py-2 rounded-full bg-amber-500 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 tabular-nums"
            >
              <Sparkles className="w-3.5 h-3.5" />
              +{lastXpGain.xp} XP · +{lastXpGain.coins} Coins
            </motion.div>
          )}
        </AnimatePresence>

        {/* Home Screen Widget Card */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 shadow-md space-y-5">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="xs" />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate">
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
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700 inline-flex items-center gap-1 transition-colors"
              >
                Full App
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Glowing Streak & Animated XP Strip */}
          <div className="grid grid-cols-2 gap-3">
            <div
              className={`rounded-2xl p-3.5 border transition-shadow ${
                topStreak >= 7
                  ? 'border-amber-300 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/25 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                <Flame
                  className={`w-4 h-4 ${
                    topStreak >= 7
                      ? 'text-amber-500 drop-shadow-[0_0_6px_rgba(245,158,11,0.65)]'
                      : topStreak > 0
                      ? 'text-orange-500'
                      : 'text-zinc-400'
                  }`}
                />
                Active Streak
              </div>
              <p className="mt-1 text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
                {topStreak}d
              </p>
            </div>

            <div className="rounded-2xl p-3.5 border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-300">
                <span className="font-medium">Lv {levelStats.level}</span>
                <span className="font-mono tabular-nums text-[11px]">
                  {dailyXp}/{DAILY_XP_CAP}
                </span>
              </div>
              <div className="mt-2 space-y-1">
                <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{ width: `${levelStats.percent}%` }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-blue-600 rounded-full"
                  />
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {profile.xp} total XP
                </p>
              </div>
            </div>
          </div>

          {/* Interactive One-Tap Habits Checklist (44px+ Thumb Targets) */}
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
                    whileTap={{ scale: 0.985 }}
                    disabled={busyId === habit.id}
                    onClick={() => void handleToggleQuick(habit)}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors ${
                      done
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-zinc-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            done
                              ? 'text-emerald-900 dark:text-emerald-200 line-through'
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
                      className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold tabular-nums inline-flex items-center gap-1 shrink-0 ${
                        streak >= 7
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.3)]'
                          : streak > 0
                          ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-300'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      <Flame className="w-3 h-3" />
                      {streak}d
                    </div>
                  </motion.button>
                );
              })
            )}
          </div>

          {/* Pin to Android / iOS Home Screen Footer */}
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPinTips((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline min-h-[36px]"
            >
              <Smartphone className="w-3.5 h-3.5" />
              How to pin this widget to iOS / Android
            </button>
            <PWAInstallButton compact showGuideEvenIfUnsupported label="Pin Widget App" />
          </div>

          {showPinTips && (
            <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 p-3.5 text-xs text-zinc-600 dark:text-zinc-300 space-y-1.5 relative">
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
                <strong>iPhone / iPad (Safari):</strong> Keep this Widget Mode open, tap{' '}
                <strong>Share</strong> → <strong>Add to Home Screen</strong>. Tapping that icon
                opens straight to your streak &amp; instant check-offs.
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
