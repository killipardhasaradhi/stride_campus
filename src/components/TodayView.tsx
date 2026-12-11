import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  History,
  ListChecks,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  Smartphone,
  Sparkles,
  Trophy,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  CheckInRecord,
  HabitItem,
  NotificationPrefs,
  OfflineCheckInDraft,
  QuietHoursPrefs,
  RoutineItem,
  SmartSocialAlert,
  TaskItem,
  UserProfile,
  XpLedgerEntry,
} from '../types/platform';
import {
  isHabitScheduledOnDate,
  isTaskOverdue,
  isWithinYesterdayGracePeriod,
  shiftDateKey,
  todayDateKey,
  yesterdayDateKey,
} from '../engines/trackingEngine';
import {
  DAILY_XP_CAP,
  getDailyXpEarned,
  xpProgressInCurrentLevel,
} from '../engines/gamificationEngine';
import {
  btnPrimary,
  btnSecondary,
  EmptyState,
  ModalShell,
  SectionHeader,
  StatusText,
  Surface,
} from './ui/Primitives';

interface TodayViewProps {
  profile: UserProfile;
  tasks: TaskItem[];
  habits: HabitItem[];
  routines: RoutineItem[];
  checkins: CheckInRecord[];
  xpLedger: XpLedgerEntry[];
  offlineQueue: OfflineCheckInDraft[];
  isOnline: boolean;
  notificationPrefs?: NotificationPrefs;
  quietHours?: QuietHoursPrefs;
  smartAlerts?: SmartSocialAlert[];
  lastXpGain?: { id: number; xp: number; coins: number; label: string } | null;
  onDismissAlert?: (alert: SmartSocialAlert) => void;
  onOpenAlertTarget?: (alert: SmartSocialAlert) => void;
  onOpenWidgetMode?: () => void;
  onShareStreakCard?: (habit?: HabitItem) => void;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onLogHabit: (habit: HabitItem, value: number, dateKey: string, isRest?: boolean) => Promise<void>;
  onRunRoutine: (routine: RoutineItem) => Promise<void>;
  onSyncOfflineQueue: () => Promise<void>;
  onNavigate: (tab: string) => void;
}

function isNowInQuietHours(quiet?: QuietHoursPrefs): boolean {
  if (!quiet?.enabled) return false;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (quiet.startHour <= quiet.endHour) {
    return hhmm >= quiet.startHour && hhmm <= quiet.endHour;
  }
  return hhmm >= quiet.startHour || hhmm <= quiet.endHour;
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  tasks,
  habits,
  routines,
  checkins,
  xpLedger,
  offlineQueue,
  isOnline,
  notificationPrefs,
  quietHours,
  smartAlerts = [],
  lastXpGain,
  onDismissAlert,
  onOpenAlertTarget,
  onOpenWidgetMode,
  onShareStreakCard,
  onToggleTask,
  onLogHabit,
  onRunRoutine,
  onSyncOfflineQueue,
  onNavigate,
}) => {
  const today = todayDateKey();
  const yesterday = yesterdayDateKey();
  const graceActive = isWithinYesterdayGracePeriod();
  const [selectedDateKey, setSelectedDateKey] = useState<string>(today);
  const [logInputs, setLogInputs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [historyHabit, setHistoryHabit] = useState<{ habit: HabitItem; record: CheckInRecord } | null>(
    null
  );
  const [showWidgetPreview, setShowWidgetPreview] = useState(false);

  const scheduledHabits = habits.filter((h) => isHabitScheduledOnDate(h, selectedDateKey));
  const pendingTasksToday = tasks.filter(
    (t) => t.status === 'pending' && (!t.dueDate || t.dueDate <= today)
  );
  const completedTasksToday = tasks.filter(
    (t) => t.status === 'completed' && t.completedAt?.startsWith(today)
  );

  const checkinByHabit = new Map<string, CheckInRecord>();
  for (const c of checkins) {
    if (c.dateKey === selectedDateKey) {
      checkinByHabit.set(c.habitId, c);
    }
  }

  const completedHabitsCount = scheduledHabits.filter((h) => {
    const rec = checkinByHabit.get(h.id);
    return rec && (rec.status === 'completed' || rec.status === 'partial');
  }).length;

  const recoverableMissedCount = useMemo(() => {
    const twoDays = [yesterday, shiftDateKey(today, -2)];
    let count = 0;
    for (const h of habits) {
      if (h.status !== 'active') continue;
      for (const dk of twoDays) {
        if (!isHabitScheduledOnDate(h, dk)) continue;
        const rec = checkins.find((c) => c.habitId === h.id && c.dateKey === dk);
        if (!rec || rec.status === 'missed') {
          count += 1;
          break;
        }
      }
    }
    return count;
  }, [habits, checkins, today, yesterday]);

  const inQuietHours = isNowInQuietHours(quietHours);
  const activeReminders = useMemo(() => {
    if (inQuietHours) return [];
    const items: string[] = [];
    if (notificationPrefs?.habitReminders !== false) {
      const pendingScheduled = scheduledHabits.filter((h) => !checkinByHabit.has(h.id));
      pendingScheduled
        .filter((h) => h.reminderTime)
        .slice(0, 2)
        .forEach((h) => items.push(`${h.title} (${h.reminderTime})`));
    }
    if (notificationPrefs?.taskDeadlines !== false) {
      pendingTasksToday
        .filter((t) => t.reminderEnabled && t.dueTime)
        .slice(0, 2)
        .forEach((t) => items.push(`Task: ${t.title} (${t.dueTime})`));
    }
    return items;
  }, [inQuietHours, notificationPrefs, scheduledHabits, pendingTasksToday, checkinByHabit]);

  const dailyXp = getDailyXpEarned(xpLedger, today);
  const dailyXpPct = Math.min(100, Math.round((dailyXp / DAILY_XP_CAP) * 100));
  const levelStats = xpProgressInCurrentLevel(profile.xp);

  const completionPct =
    scheduledHabits.length > 0
      ? Math.round((completedHabitsCount / scheduledHabits.length) * 100)
      : 0;

  const handleQuickLog = async (habit: HabitItem, isRest = false) => {
    setBusyId(habit.id);
    try {
      const rawVal = logInputs[habit.id];
      const parsedVal = rawVal !== undefined && rawVal !== '' ? Number(rawVal) : habit.targetValue;
      const numericVal = isRest
        ? 0
        : Number.isFinite(parsedVal)
        ? Math.max(0, parsedVal)
        : habit.targetValue;
      await onLogHabit(habit, numericVal, selectedDateKey, isRest);
    } finally {
      setBusyId(null);
    }
  };

  const topAlert = !inQuietHours && smartAlerts.length > 0 ? smartAlerts[0] : null;
  const hourNow = new Date().getHours();
  const timeGreeting =
    hourNow < 12 ? 'Good morning' : hourNow < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-5">
      {/* Offline / Queue Strip */}
      {(!isOnline || offlineQueue.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-500/30 bg-amber-500/10">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {!isOnline
                ? 'Offline mode. Check-ins save locally and sync automatically.'
                : `${offlineQueue.length} offline check-in(s) ready to sync.`}
            </span>
          </div>
          {isOnline && offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={onSyncOfflineQueue}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] text-xs font-medium rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Now
            </button>
          )}
        </div>
      )}

      {/* Welcome Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            {timeGreeting}, {profile.displayName.split(' ')[0]}
          </h2>
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <CalendarDays className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              {selectedDateKey}
            </span>
            <span aria-hidden="true">·</span>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-zinc-200/70 dark:bg-[#171B24] border border-zinc-200/80 dark:border-white/[0.07] rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedDateKey(today)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  selectedDateKey === today
                    ? 'bg-white dark:bg-[#0D1016] text-zinc-950 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setSelectedDateKey(yesterday)}
                title={graceActive ? 'Grace period active' : 'Yesterday missed-day recovery'}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  selectedDateKey === yesterday
                    ? 'bg-white dark:bg-[#0D1016] text-zinc-950 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                Yesterday{graceActive ? ' · Grace' : ''}
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (onOpenWidgetMode) {
                onOpenWidgetMode();
              } else {
                setShowWidgetPreview((v) => !v);
              }
            }}
            className={btnSecondary}
          >
            <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Widget</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('habits')}
            className={btnPrimary}
          >
            <Plus className="w-4 h-4" />
            <span>New Habit</span>
          </button>
        </div>
      </div>

      {/* Single Dismissible Highlight Strip */}
      {topAlert ? (
        (() => {
          const AlertIcon =
            topAlert.kind === 'leaderboard_pass'
              ? Trophy
              : topAlert.kind === 'social_nudge'
              ? Zap
              : topAlert.kind === 'challenge_ending'
              ? Clock
              : Flame;
          return (
            <div
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs ${
                topAlert.urgent
                  ? 'border-amber-500/30 bg-amber-500/[0.08] text-amber-900 dark:text-amber-100'
                  : 'border-blue-500/25 bg-blue-500/[0.07] text-blue-950 dark:text-blue-100'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <AlertIcon
                  className={`w-4 h-4 shrink-0 ${
                    topAlert.urgent
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-blue-600 dark:text-blue-400'
                  }`}
                />
                <p className="truncate">
                  <strong className="font-semibold">{topAlert.title}</strong>
                  <span className="mx-1.5 opacity-50">·</span>
                  <span className="opacity-90">{topAlert.body}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {smartAlerts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('notifications')}
                    className="hidden sm:inline-block text-[11px] font-medium opacity-75 hover:opacity-100 whitespace-nowrap"
                  >
                    +{smartAlerts.length - 1} more
                  </button>
                )}
                {onOpenAlertTarget && (
                  <button
                    type="button"
                    onClick={() => onOpenAlertTarget(topAlert)}
                    className={`${btnSecondary} min-h-[32px] px-3 text-xs`}
                  >
                    {topAlert.challengeId ? 'Open Room' : 'View'}
                  </button>
                )}
                {onDismissAlert && (
                  <button
                    type="button"
                    onClick={() => onDismissAlert(topAlert)}
                    aria-label="Dismiss highlight"
                    className="p-1.5 rounded-md opacity-60 hover:opacity-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })()
      ) : activeReminders.length > 0 ? (
        <Surface className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-zinc-700 dark:text-zinc-200">
          <div className="flex items-center gap-2 min-w-0">
            <BellRing className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">
              <strong className="font-semibold">Next reminder:</strong> {activeReminders.join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className="font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            Alerts
          </button>
        </Surface>
      ) : null}

      {showWidgetPreview && (
        <Surface className="p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-700 dark:text-zinc-200 tabular-nums">
            <strong className="font-semibold">Quick Snapshot:</strong> {completedHabitsCount}/
            {scheduledHabits.length} habits · {pendingTasksToday.length} tasks due · {dailyXp}/
            {DAILY_XP_CAP} XP
          </p>
          <button
            type="button"
            onClick={() => setShowWidgetPreview(false)}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            Close
          </button>
        </Surface>
      )}

      {/* Unified 4-Cell Summary Metric Strip (Compact, Tabular, Zero Glow) */}
      <Surface className="overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80 dark:divide-white/[0.07]">
          <div className="p-4 flex flex-col justify-between gap-2 border-r lg:border-r-0 border-zinc-200/80 dark:border-white/[0.07]">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Daily Habits</p>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums">
              {completedHabitsCount} / {scheduledHabits.length}
            </p>
            <div className="space-y-1">
              <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-white/[0.07] overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${completionPct}%` }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-blue-600 dark:bg-blue-500 rounded-full"
                />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {completionPct}% complete
              </p>
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-2">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Tasks Due</p>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums">
              {pendingTasksToday.length}
            </p>
            <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>{completedTasksToday.length} done today</span>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-blue-600 dark:text-blue-400 font-medium hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
              >
                Open <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="relative p-4 flex flex-col justify-between gap-2 border-r lg:border-r-0 border-zinc-200/80 dark:border-white/[0.07]">
            <AnimatePresence>
              {lastXpGain && (
                <motion.span
                  key={lastXpGain.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-mono font-medium inline-flex items-center gap-1 tabular-nums"
                >
                  <Sparkles className="w-3 h-3" />+{lastXpGain.xp} XP
                  {lastXpGain.coins > 0 ? ` · +${lastXpGain.coins}c` : ''}
                </motion.span>
              )}
            </AnimatePresence>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Daily XP</p>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums">
              {dailyXp}{' '}
              <span className="text-xs font-normal text-zinc-400 dark:text-zinc-500">
                / {DAILY_XP_CAP}
              </span>
            </p>
            <div className="space-y-1">
              <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-white/[0.07] overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${dailyXpPct}%` }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-blue-600 dark:bg-blue-500 rounded-full"
                />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                Lv {levelStats.level} · {levelStats.currentLevelXp}/{levelStats.nextLevelXp} XP
              </p>
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Best Streak</p>
              {(profile.streakBest || 0) >= 7 && onShareStreakCard && (
                <button
                  type="button"
                  onClick={() => onShareStreakCard()}
                  title="Share your streak story card"
                  aria-label="Share best streak"
                  className="text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums inline-flex items-center gap-1.5">
              {(profile.streakBest || 0) >= 3 && (
                <Flame
                  className={`w-4 h-4 ${
                    (profile.streakBest || 0) >= 7 ? 'text-amber-500' : 'text-orange-500'
                  }`}
                />
              )}
              <span>{profile.streakBest || 0}d</span>
              <span className="text-xs font-normal text-zinc-400 dark:text-zinc-500">
                · {profile.coins}c
              </span>
            </p>
            <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>
                {recoverableMissedCount > 0 ? `${recoverableMissedCount} missed` : 'Rewards'}
              </span>
              <button
                type="button"
                onClick={() => onNavigate(recoverableMissedCount > 0 ? 'habits' : 'rewards')}
                className="text-blue-600 dark:text-blue-400 font-medium hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
              >
                {recoverableMissedCount > 0 ? 'Recover' : 'Store'}{' '}
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </Surface>

      {/* Main Two-Column Focus Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Scheduled Habits */}
        <Surface className="lg:col-span-7 p-5 space-y-4">
          <SectionHeader
            title={selectedDateKey === yesterday ? "Yesterday's Habits" : "Today's Habits"}
            description="Check in to log daily progress and protect your streak."
            right={
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Manage
              </button>
            }
          />

          {scheduledHabits.length === 0 ? (
            <EmptyState
              icon={Flame}
              title={`No habits scheduled for ${selectedDateKey}`}
              description="Add a recurring daily or weekly habit to track progress and build streaks."
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('habits')}
                  className={btnPrimary}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Habit</span>
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              {scheduledHabits.map((habit) => {
                const rec = checkinByHabit.get(habit.id);
                const status = rec?.status || 'pending';
                const isDone = status === 'completed';
                const isPartial = status === 'partial';
                const isRest = status === 'rest';
                const loggedRatio =
                  rec && habit.targetValue > 0
                    ? Math.min(100, Math.round((rec.value / habit.targetValue) * 100))
                    : 0;
                const streak = habit.currentStreak || 0;

                return (
                  <div key={habit.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                            {habit.title}
                          </p>
                          {isDone && <StatusText tone="emerald">Done</StatusText>}
                          {isPartial && <StatusText tone="amber">Partial</StatusText>}
                          {isRest && <StatusText tone="neutral">Rest Day</StatusText>}
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                          <span className="capitalize">{habit.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span>
                            Goal {habit.habitMode === 'reduce' ? '≤ ' : ''}
                            {habit.targetValue} {habit.unit}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>Min {habit.minCompletion}</span>
                          {rec?.editHistory && rec.editHistory.length > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <button
                                type="button"
                                onClick={() => setHistoryHabit({ habit, record: rec })}
                                className="font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5"
                              >
                                <History className="w-3 h-3" />
                                Edited
                              </button>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono font-medium tabular-nums ${
                            streak >= 7
                              ? 'text-amber-600 dark:text-amber-400'
                              : streak >= 3
                              ? 'text-orange-600 dark:text-orange-400'
                              : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          {streak}d
                        </span>
                        {streak >= 7 && onShareStreakCard && (
                          <button
                            type="button"
                            onClick={() => onShareStreakCard(habit)}
                            title="Share 7+ day streak story card"
                            aria-label={`Share ${habit.title} streak`}
                            className="p-1.5 rounded-md text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === habit.id}
                        onClick={() => handleQuickLog(habit, false)}
                        className={`flex-1 sm:flex-initial px-4 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                          isDone
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/15'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        } disabled:opacity-50`}
                      >
                        {selectedDateKey === yesterday && !rec && (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        {rec
                          ? `Update (${rec.value} ${habit.unit})`
                          : selectedDateKey === yesterday
                          ? `Recover (${habit.targetValue} ${habit.unit})`
                          : `Check In (${habit.targetValue} ${habit.unit})`}
                      </button>

                      <div className="flex items-center rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#0D1016] overflow-hidden shrink-0">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          placeholder={String(rec?.value ?? habit.targetValue)}
                          value={logInputs[habit.id] ?? ''}
                          onChange={(e) =>
                            setLogInputs((prev) => ({ ...prev, [habit.id]: e.target.value }))
                          }
                          aria-label={`Log ${habit.unit} for ${habit.title}`}
                          className="w-14 px-2.5 min-h-[40px] text-xs bg-transparent text-zinc-950 dark:text-white tabular-nums focus:outline-none"
                        />
                        <span className="pr-2.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {habit.unit}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={busyId === habit.id}
                        onClick={() => handleQuickLog(habit, true)}
                        title="Mark planned rest day"
                        aria-label={`Mark ${habit.title} rest day`}
                        className={`${btnSecondary} px-3 min-h-[40px] text-xs shrink-0`}
                      >
                        <Moon className="w-3.5 h-3.5 text-zinc-400" />
                        <span className="hidden sm:inline">Rest</span>
                      </button>
                    </div>

                    {rec && !isRest && (
                      <div className="h-1 rounded-full bg-zinc-100 dark:bg-white/[0.06] overflow-hidden">
                        <motion.div
                          initial={false}
                          animate={{ width: `${loggedRatio}%` }}
                          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                          className={`h-full rounded-full ${
                            isDone ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Surface>

        {/* Right Rail: Tasks Due & Routines */}
        <div className="lg:col-span-5 space-y-5">
          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Tasks Due"
              description="Assignments and upcoming deadlines"
              right={
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Task
                </button>
              }
            />

            {pendingTasksToday.length === 0 ? (
              <div className="py-3 flex items-center justify-between gap-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  All caught up on today&apos;s tasks.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  Open Tasks
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                {pendingTasksToday.slice(0, 6).map((task) => {
                  const overdue = isTaskOverdue(task, today);
                  return (
                    <li
                      key={task.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task)}
                        aria-label={`Mark ${task.title} complete`}
                        className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors shrink-0"
                      >
                        <Circle className="w-4 h-4" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                          <span className="capitalize">{task.category}</span>
                          <span> · {task.priority}</span>
                          {task.dueDate && (
                            <span>
                              {' '}
                              · Due {task.dueDate}
                              {task.dueTime ? ` ${task.dueTime}` : ''}
                            </span>
                          )}
                          {overdue && (
                            <span className="text-rose-600 dark:text-rose-400 font-medium">
                              {' '}
                              · Overdue
                            </span>
                          )}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Surface>

          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Routines"
              description="Execute ordered daily habit sequences"
              right={<ListChecks className="w-4 h-4 text-zinc-400" />}
            />

            {routines.length === 0 ? (
              <div className="py-3 flex items-center justify-between gap-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">No routines created yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('habits')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  Build Routine
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                {routines.map((routine) => {
                  const steps = routine.habitIds
                    .map((id) => habits.find((h) => h.id === id))
                    .filter((h): h is HabitItem => Boolean(h));
                  const doneSteps = steps.filter((h) => {
                    const c = checkinByHabit.get(h.id);
                    return c && (c.status === 'completed' || c.status === 'partial');
                  }).length;
                  const allDone = doneSteps === steps.length && steps.length > 0;

                  return (
                    <div
                      key={routine.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                          {routine.title}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                          {doneSteps} / {steps.length} steps
                          {routine.reminderTime ? ` · ${routine.reminderTime}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRunRoutine(routine)}
                        disabled={steps.length === 0 || allDone}
                        className={`${btnSecondary} min-h-[36px] px-3 text-xs shrink-0`}
                      >
                        {allDone ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Done
                          </span>
                        ) : (
                          'Run All'
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Surface>
        </div>
      </div>

      {/* Check-in Edit History Modal */}
      {historyHabit && (
        <ModalShell
          title={`Edit History: ${historyHabit.habit.title}`}
          subtitle={historyHabit.record.dateKey}
          onClose={() => setHistoryHabit(null)}
          maxWidth="max-w-md"
        >
          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.07] text-xs max-h-64 overflow-y-auto">
            {(historyHabit.record.editHistory || []).map((ed, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-zinc-800 dark:text-zinc-200 tabular-nums">
                  {ed.prevValue} ({ed.prevStatus}) → {ed.newValue} ({ed.newStatus})
                </span>
                <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                  {ed.editedAt.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        </ModalShell>
      )}
    </div>
  );
};
