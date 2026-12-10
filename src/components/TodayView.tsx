import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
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
import { QUEST_CATALOG } from '../lib/catalog';
import { PWAInstallButton } from './PWAInstallButton';

interface TodayViewProps {
  profile: UserProfile;
  tasks: TaskItem[];
  habits: HabitItem[];
  routines: RoutineItem[];
  checkins: CheckInRecord[];
  xpLedger: XpLedgerEntry[];
  offlineQueue: OfflineCheckInDraft[];
  isOnline: boolean;
  joinedChallengesCount: number;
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
  joinedChallengesCount,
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

  // Missed-day recovery check for recent 2 days (TRK-13)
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

  // Scheduled reminder strip (NOT-01..06 respecting quietHours)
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
      const numericVal = isRest
        ? 0
        : rawVal !== undefined && rawVal !== ''
        ? Math.max(0, Number(rawVal))
        : habit.targetValue;
      await onLogHabit(habit, numericVal, selectedDateKey, isRest);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Offline Banner */}
      {(!isOnline || offlineQueue.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30">
          <div className="flex items-center gap-3 text-sm text-amber-900 dark:text-amber-200">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {!isOnline
                ? 'Offline mode active. Habit check-ins are saved locally and will sync when you reconnect.'
                : `${offlineQueue.length} offline check-in(s) ready to sync.`}
            </span>
          </div>
          {isOnline && offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={onSyncOfflineQueue}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Now
            </button>
          )}
        </div>
      )}

      {/* Smart Social Notifications (High-Signal Social & Deadline Loops) */}
      {smartAlerts.length > 0 && !inQuietHours && (
        <div className="space-y-2">
          {smartAlerts.slice(0, 3).map((alert) => {
            const AlertIcon =
              alert.kind === 'leaderboard_pass'
                ? Trophy
                : alert.kind === 'social_nudge'
                ? Zap
                : alert.kind === 'challenge_ending'
                ? Clock
                : Flame;
            return (
              <div
                key={alert.id}
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs ${
                  alert.urgent
                    ? 'border-orange-200 dark:border-orange-900/70 bg-orange-50/80 dark:bg-orange-950/25 text-orange-950 dark:text-orange-100'
                    : 'border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/25 text-blue-950 dark:text-blue-100'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <AlertIcon
                    className={`w-4 h-4 shrink-0 ${
                      alert.urgent
                        ? 'text-orange-600 dark:text-orange-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="font-semibold">{alert.title}</span>
                    <span className="mx-1.5 opacity-50">·</span>
                    <span className="opacity-90">{alert.body}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onOpenAlertTarget && (
                    <button
                      type="button"
                      onClick={() => onOpenAlertTarget(alert)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold text-zinc-900 dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap"
                    >
                      {alert.challengeId
                        ? 'Open Room'
                        : alert.targetTab === 'campus'
                        ? 'Leaderboard'
                        : 'Go'}
                    </button>
                  )}
                  {onDismissAlert && (
                    <button
                      type="button"
                      onClick={() => onDismissAlert(alert)}
                      aria-label="Dismiss social notification"
                      className="p-1 rounded-md opacity-60 hover:opacity-100"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Scheduled Reminders Strip (respects Quiet Hours) */}
      {activeReminders.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/25 text-xs text-blue-900 dark:text-blue-200">
          <div className="flex items-center gap-2 min-w-0">
            <BellRing className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">
              <strong>Upcoming reminders:</strong> {activeReminders.join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className="font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            Preferences
          </button>
        </div>
      )}

      {/* Top Quick Bar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="font-mono tabular-nums font-semibold text-zinc-950 dark:text-zinc-100">
              {selectedDateKey}
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">·</span>
            <span>Welcome back, {profile.displayName.split(' ')[0]}</span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
            <button
              type="button"
              onClick={() => setSelectedDateKey(today)}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedDateKey === today
                  ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedDateKey(yesterday)}
              title={
                graceActive
                  ? 'Grace period active'
                  : 'Yesterday missed-day recovery'
              }
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedDateKey === yesterday
                  ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
              }`}
            >
              Yesterday {graceActive ? '(Grace)' : '(Recover)'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (onOpenWidgetMode) {
                onOpenWidgetMode();
              } else {
                setShowWidgetPreview((v) => !v);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Widget Mode
          </button>
          <PWAInstallButton compact showGuideEvenIfUnsupported={false} />
          <button
            type="button"
            onClick={() => onNavigate('challenges')}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            Challenges ({joinedChallengesCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Task
          </button>
          <button
            type="button"
            onClick={() => onNavigate('habits')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New Habit
          </button>
        </div>
      </div>

      {/* INT-02: Compact Quick-Glance Widget Preview Card */}
      {showWidgetPreview && (
        <div className="bg-white dark:bg-zinc-900 border border-blue-200 dark:border-blue-900/70 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Quick-Glance Summary Card ({selectedDateKey})
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 tabular-nums">
              {completedHabitsCount}/{scheduledHabits.length} habits · {pendingTasksToday.length}{' '}
              tasks due · {dailyXp}/{DAILY_XP_CAP} daily XP · {profile.streakBest || 0}d best streak
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {scheduledHabits
              .filter((h) => !checkinByHabit.has(h.id))
              .slice(0, 2)
              .map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleQuickLog(h, false)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                >
                  Quick Complete: {h.title.slice(0, 18)}
                </button>
              ))}
            <button
              type="button"
              onClick={() => setShowWidgetPreview(false)}
              className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Close widget view"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Daily Habits</p>
            <p className="mt-1 text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
              {completedHabitsCount} / {scheduledHabits.length}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <motion.div
                initial={false}
                animate={{ width: `${completionPct}%` }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="h-full bg-blue-600 rounded-full"
              />
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {completionPct}% completed ({selectedDateKey})
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Tasks Due</p>
            <p className="mt-1 text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
              {pendingTasksToday.length}
            </p>
          </div>
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>{completedTasksToday.length} done today</span>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              Open <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="relative p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-3">
          <AnimatePresence>
            {lastXpGain && (
              <motion.span
                key={lastXpGain.id}
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.95 }}
                transition={{ duration: 0.22 }}
                className="absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-bold shadow-md inline-flex items-center gap-1 tabular-nums"
              >
                <Sparkles className="w-3 h-3" />+{lastXpGain.xp} XP
                {lastXpGain.coins > 0 ? ` · +${lastXpGain.coins}` : ''}
              </motion.span>
            )}
          </AnimatePresence>
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Daily XP</p>
            <p className="mt-1 text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
              {dailyXp} / {DAILY_XP_CAP}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <motion.div
                initial={false}
                animate={{ width: `${dailyXpPct}%` }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="h-full bg-amber-500 rounded-full"
              />
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              Level {levelStats.level} · {levelStats.currentLevelXp}/{levelStats.nextLevelXp} XP
            </p>
          </div>
        </div>

        <div
          className={`p-4 rounded-xl bg-white dark:bg-zinc-900 border flex flex-col justify-between gap-3 transition-shadow ${
            (profile.streakBest || 0) >= 7
              ? 'border-amber-300 dark:border-amber-700/70 shadow-[0_0_20px_rgba(245,158,11,0.16)]'
              : 'border-zinc-200 dark:border-zinc-800'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Best Streak &amp; Coins
              </p>
              {(profile.streakBest || 0) >= 7 && onShareStreakCard && (
                <button
                  type="button"
                  onClick={() => onShareStreakCard()}
                  title="Share your streak story card"
                  className="text-amber-600 dark:text-amber-400 hover:opacity-80"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="mt-1 text-2xl font-bold text-zinc-950 dark:text-white tabular-nums inline-flex items-center gap-1.5">
              {(profile.streakBest || 0) >= 3 && (
                <Flame
                  className={`w-5 h-5 ${
                    (profile.streakBest || 0) >= 7
                      ? 'text-amber-500 drop-shadow-[0_0_8px_rgba(245,158,11,0.65)]'
                      : 'text-orange-500'
                  }`}
                />
              )}
              <span>
                {profile.streakBest || 0}d · {profile.coins}
              </span>
            </p>
          </div>
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              {recoverableMissedCount > 0
                ? `${recoverableMissedCount} recent gap(s)`
                : 'Rewards balance'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate(recoverableMissedCount > 0 ? 'habits' : 'rewards')}
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              {recoverableMissedCount > 0 ? 'Recover' : 'Rewards'}{' '}
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Habits Today (Left) + Tasks Due & Routines (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Scheduled Habits Section */}
        <section className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3.5">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                {selectedDateKey === yesterday ? "Yesterday's Habits (Recovery)" : "Today's Habits"}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Log your progress or take a planned rest day
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Manage Habits
            </button>
          </div>

          {scheduledHabits.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                No habits scheduled for {selectedDateKey}.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Your First Habit
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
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

                return (
                  <div key={habit.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                            {habit.title}
                          </p>
                          {isDone && (
                            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 tabular-nums">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Done ({rec?.value} {habit.unit})
                            </span>
                          )}
                          {isPartial && (
                            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 tabular-nums">
                              <Clock className="w-3.5 h-3.5" />
                              Partial ({rec?.value} {habit.unit})
                            </span>
                          )}
                          {isRest && (
                            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                              <Moon className="w-3.5 h-3.5" />
                              Rest Day
                            </span>
                          )}
                          {rec?.editHistory && rec.editHistory.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setHistoryHabit({ habit, record: rec })}
                              className="text-[11px] font-medium text-zinc-500 hover:text-blue-600 inline-flex items-center gap-1"
                            >
                              <History className="w-3 h-3" />
                              Edited ({rec.editHistory.length})
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                          <span className="capitalize">{habit.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span>
                            Target {habit.habitMode === 'reduce' ? '≤ ' : ''}
                            {habit.targetValue} {habit.unit}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>
                            Min {habit.minCompletion} {habit.unit}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[11px] font-bold transition-shadow ${
                              (habit.currentStreak || 0) >= 7
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.38)]'
                                : (habit.currentStreak || 0) >= 3
                                ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-300'
                                : 'text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            <Flame
                              className={`w-3 h-3 ${
                                (habit.currentStreak || 0) >= 7
                                  ? 'text-amber-500 drop-shadow-[0_0_6px_rgba(245,158,11,0.7)]'
                                  : (habit.currentStreak || 0) >= 3
                                  ? 'text-orange-500'
                                  : 'text-zinc-400'
                              }`}
                            />
                            {habit.currentStreak || 0}d streak
                          </span>
                          {(habit.currentStreak || 0) >= 7 && onShareStreakCard && (
                            <button
                              type="button"
                              onClick={() => onShareStreakCard(habit)}
                              title="Share 7+ day streak story card"
                              className="ml-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                            >
                              <Share2 className="w-3 h-3" />
                              Share
                            </button>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 overflow-hidden">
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
                            className="w-16 px-2.5 py-1.5 min-h-[34px] text-xs bg-transparent text-zinc-950 dark:text-white tabular-nums focus:outline-none"
                          />
                          <span className="pr-2.5 text-[11px] text-zinc-500 dark:text-zinc-400 border-l border-zinc-200 dark:border-zinc-700 pl-2">
                            {habit.unit}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={busyId === habit.id}
                          onClick={() => handleQuickLog(habit, false)}
                          className="px-3.5 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        >
                          {selectedDateKey === yesterday && !rec && <RotateCcw className="w-3 h-3" />}
                          {rec ? 'Update' : selectedDateKey === yesterday ? 'Recover' : 'Check In'}
                        </button>

                        <button
                          type="button"
                          disabled={busyId === habit.id}
                          onClick={() => handleQuickLog(habit, true)}
                          title="Mark planned rest day"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Moon className="w-3.5 h-3.5 text-zinc-400" />
                          Rest
                        </button>
                      </div>
                    </div>

                    {rec && !isRest && (
                      <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <motion.div
                          initial={false}
                          animate={{ width: `${loggedRatio}%` }}
                          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                          className={`h-full rounded-full ${
                            isDone ? 'bg-emerald-600' : 'bg-amber-500'
                          }`}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Tasks, Routines & Quests */}
        <div className="lg:col-span-5 space-y-5">
          {/* Tasks Due */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  Tasks Due
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Upcoming assignments and to-dos
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                All Tasks
              </button>
            </div>

            {pendingTasksToday.length === 0 ? (
              <div className="py-3 flex items-center justify-between gap-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  All caught up on tasks.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  Add Task
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {pendingTasksToday.slice(0, 6).map((task) => {
                  const overdue = isTaskOverdue(task, today);
                  return (
                    <li key={task.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleTask(task)}
                        aria-label={`Mark ${task.title} complete`}
                        className="mt-0.5 text-zinc-400 hover:text-blue-600 transition-colors"
                      >
                        <Circle className="w-4 h-4" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 flex flex-wrap items-center gap-x-1.5">
                          <span className="capitalize">{task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{task.priority} priority</span>
                          {task.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                Due {task.dueDate}
                                {task.dueTime ? ` ${task.dueTime}` : ''}
                              </span>
                            </>
                          )}
                          {overdue && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                                <AlertCircle className="w-3 h-3" />
                                Overdue
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Habit Routines Runner */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  Routines
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Run your daily habit sequences
                </p>
              </div>
              <ListChecks className="w-4 h-4 text-zinc-400" />
            </div>

            {routines.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-2">
                No routines yet. Build one in Habits &amp; Routines.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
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
                        <p className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                          {routine.title}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                          {doneSteps} / {steps.length} steps done today
                          {routine.reminderTime ? ` · ${routine.reminderTime}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRunRoutine(routine)}
                        disabled={steps.length === 0 || allDone}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                      >
                        {allDone ? 'Completed' : 'Complete Routine'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Daily & Weekly Objectives */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Active Quests
              </h2>
              <Flame className="w-4 h-4 text-amber-500" />
            </div>
            <div className="space-y-3.5">
              {QUEST_CATALOG.map((q) => {
                const progress =
                  q.metric === 'checkins_today'
                    ? completedHabitsCount
                    : q.metric === 'tasks_completed'
                    ? tasks.filter((t) => t.status === 'completed').length
                    : joinedChallengesCount;
                const pct = Math.min(100, Math.round((progress / q.targetCount) * 100));
                return (
                  <div key={q.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {q.title}
                      </span>
                      <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {Math.min(progress, q.targetCount)}/{q.targetCount} · +{q.xpReward} XP
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Check-in Edit History Modal */}
      {historyHabit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Edit History: {historyHabit.habit.title}
                </h3>
                <p className="text-xs text-zinc-500 font-mono">{historyHabit.record.dateKey}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryHabit(null)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs max-h-60 overflow-y-auto">
              {(historyHabit.record.editHistory || []).map((ed, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-zinc-800 dark:text-zinc-200">
                    {ed.prevValue} ({ed.prevStatus}) → {ed.newValue} ({ed.newStatus})
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {ed.editedAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
