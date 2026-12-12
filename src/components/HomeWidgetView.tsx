import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Flame,
  Smartphone,
  Timer,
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
import { AnimatedCheckRing } from './ui/RewardAnimations';

interface HomeWidgetViewProps {
  profile: UserProfile;
  habits: HabitItem[];
  checkins: CheckInRecord[];
  xpLedger: XpLedgerEntry[];
  onLogHabit: (habit: HabitItem, value: number, dateKey: string, isRest?: boolean) => Promise<void>;
  onOpenFullApp: () => void;
  onOpenFocusTimer?: () => void;
}

export const HomeWidgetView: React.FC<HomeWidgetViewProps> = ({
  profile,
  habits,
  checkins,
  xpLedger,
  onLogHabit,
  onOpenFullApp,
  onOpenFocusTimer,
}) => {
  const today = todayDateKey();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showPinTips, setShowPinTips] = useState(false);

  const scheduledToday = habits.filter((h) => h.status === 'active' && isHabitScheduledOnDate(h, today));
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
    <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0C0E12] text-[#111827] dark:text-[#F3F4F6] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-4">
        <div className={`${surfaceClass} p-5 space-y-5`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="xs" />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
                  Quick Daily Widget
                </p>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                  {today} · {doneCount}/{scheduledToday.length} done
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onOpenFocusTimer && (
                <button
                  type="button"
                  onClick={onOpenFocusTimer}
                  title="Open Focus Timer"
                  className={`${btnSecondary} min-h-[36px] px-2.5 text-xs`}
                >
                  <Timer className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                </button>
              )}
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
                className={`${btnSecondary} min-h-[36px] px-3 text-xs`}
              >
                <span>Full App</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className={`${subSurfaceClass} p-3.5`}>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                <Flame
                  className={`w-4 h-4 ${
                    topStreak >= 7
                      ? 'text-amber-500'
                      : topStreak > 0
                      ? 'text-orange-500'
                      : 'text-[#9CA3AF]'
                  }`}
                />
                Active Streak
              </div>
              <p className="mt-1 text-xl font-bold text-[#111827] dark:text-[#F3F4F6] tabular-nums">
                {topStreak}d
              </p>
            </div>

            <div className={`${subSurfaceClass} p-3.5 flex flex-col justify-between`}>
              <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Lv {levelStats.level}
                </span>
                <span className="font-mono tabular-nums text-[11px]">
                  {dailyXp}/{DAILY_XP_CAP}
                </span>
              </div>
              <div className="mt-2 space-y-1">
                <div className="h-1.5 rounded-full bg-[#E5E7EB] dark:bg-white/[0.08] overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{ width: `${levelStats.percent}%` }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-[#2563EB] rounded-full"
                  />
                </div>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                  {profile.xp} XP · {profile.coins || 0}c
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {scheduledToday.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                No habits scheduled today. Open full app to add one.
              </div>
            ) : (
              scheduledToday.map((habit) => {
                const rec = checkinMap.get(habit.id);
                const done = rec?.status === 'completed' || rec?.status === 'partial';
                const streak = habit.currentStreak || 0;
                return (
                  <div
                    key={habit.id}
                    className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                      done
                        ? 'border-[#059669]/30 bg-[#059669]/[0.07]'
                        : 'border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#0F1218]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="-ml-1 shrink-0">
                        <AnimatedCheckRing
                          checked={done}
                          size="sm"
                          accent="emerald"
                          ariaLabel={`Toggle ${habit.title}`}
                          onClick={() => void handleToggleQuick(habit)}
                        />
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            done
                              ? 'text-[#059669] dark:text-[#34D399] line-through'
                              : 'text-[#111827] dark:text-[#F3F4F6]'
                          }`}
                        >
                          {habit.title}
                        </p>
                        <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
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
                          : 'text-[#9CA3AF]'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      {streak}d
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPinTips((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline min-h-[36px]"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Pin widget to Home Screen</span>
            </button>
            <PWAInstallButton compact showGuideEvenIfUnsupported label="Install App" />
          </div>

          {showPinTips && (
            <div className={`${subSurfaceClass} p-3.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] space-y-1.5 relative`}>
              <button
                type="button"
                onClick={() => setShowPinTips(false)}
                className="absolute top-2 right-2 p-1 text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white"
                aria-label="Close pin instructions"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <p className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Add Widget Shortcut to Your Phone:
              </p>
              <p>
                <strong>iPhone / iPad (Safari):</strong> Keep Widget Mode open, tap{' '}
                <strong>Share</strong> → <strong>Add to Home Screen</strong>.
              </p>
              <p>
                <strong>Android (Chrome):</strong> Install StrideCampus above, then long-press the
                app icon and tap <strong>Quick Widget</strong> or <strong>Focus Timer</strong>.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
