import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CalendarClock,
  Flame,
  Plus,
  Repeat,
  Shield,
  Sparkles,
  Target,
  Timer,
  Zap,
} from 'lucide-react';
import { V1PrimaryTab } from '../config/v1Scope';
import {
  calculateHabitStreaks,
  isHabitScheduledOnDate,
  isTaskOverdue,
  shiftDateKey,
  todayDateKey,
} from '../engines/trackingEngine';
import { getTodaysClasses } from '../services/calendarService';
import {
  CheckInRecord,
  HabitItem,
  TaskItem,
  TimetableSlot,
  UserProfile,
} from '../types/platform';
import { InitialAvatar } from './BrandLogo';
import { EmptyState, Surface, btnPrimary, btnSecondary } from './ui/Primitives';
import { AnimatedCheckRing } from './ui/RewardAnimations';

interface TodayViewProps {
  profile: UserProfile;
  tasks: TaskItem[];
  habits: HabitItem[];
  checkins: CheckInRecord[];
  dailyXpUsed: number;
  timetableSlots?: TimetableSlot[];
  onToggleTask: (task: TaskItem) => Promise<void>;
  onQuickLogHabit: (habit: HabitItem, value: number) => Promise<void>;
  onNavigateTab: (tab: V1PrimaryTab) => void;
  onOpenAccountMenu?: () => void;
  onOpenFocusTimer?: (target?: { kind: 'task' | 'habit'; id: string }) => void;
  onBalanceOverload?: (tasksToMove: TaskItem[]) => Promise<void>;
  onProtectHabitStreak?: (habit: HabitItem) => Promise<void>;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDayHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function formatDueTime(timeStr?: string): string {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  tasks,
  habits,
  checkins,
  dailyXpUsed,
  timetableSlots = [],
  onToggleTask,
  onQuickLogHabit,
  onNavigateTab,
  onOpenAccountMenu,
  onOpenFocusTimer,
  onBalanceOverload,
  onProtectHabitStreak,
}) => {
  const today = todayDateKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const [balancing, setBalancing] = useState(false);
  const isViewingToday = selectedDate === today;

  const todaysClasses = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return getTodaysClasses(timetableSlots, new Date(y, m - 1, d));
  }, [timetableSlots, selectedDate]);

  // Build Mon-Sun horizontal date scroller
  const weekStrip = useMemo(() => {
    const [ty, tm, td] = today.split('-').map(Number);
    const base = new Date(ty, tm - 1, td);
    const dow = base.getDay();
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    const shortDays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

    return Array.from({ length: 7 }, (_, i) => {
      const dk = shiftDateKey(today, mondayOffset + i);
      const [y, m, d] = dk.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const hasDone = checkins.some(
        (c) => c.dateKey === dk && (c.status === 'completed' || c.status === 'partial')
      );
      return {
        dateKey: dk,
        letter: shortDays[dt.getDay()],
        dayNum: d,
        isToday: dk === today,
        hasDone,
      };
    });
  }, [today, checkins]);

  const activeHabits = useMemo(
    () => habits.filter((h) => h.status === 'active'),
    [habits]
  );

  const dueHabits = useMemo(
    () => activeHabits.filter((h) => isHabitScheduledOnDate(h, selectedDate)),
    [activeHabits, selectedDate]
  );

  const selectedCheckInMap = useMemo(() => {
    const map = new Map<string, CheckInRecord>();
    checkins
      .filter((c) => c.dateKey === selectedDate)
      .forEach((c) => map.set(c.habitId, c));
    return map;
  }, [checkins, selectedDate]);

  const habitStreakMap = useMemo(() => {
    const map = new Map<string, { currentStreak: number; bestStreak: number }>();
    for (const h of activeHabits) {
      const list = checkins.filter((c) => c.habitId === h.id);
      map.set(h.id, calculateHabitStreaks(h, list, today));
    }
    return map;
  }, [activeHabits, checkins, today]);

  const completedHabitsCount = dueHabits.filter((h) => {
    const rec = selectedCheckInMap.get(h.id);
    return rec && (rec.status === 'completed' || rec.status === 'partial');
  }).length;

  const pendingTasks = useMemo(
    () => tasks.filter((t) => t.status === 'pending'),
    [tasks]
  );

  const tasksForDay = useMemo(() => {
    const prioOrder = { high: 0, medium: 1, low: 2 };
    if (isViewingToday) {
      return pendingTasks
        .filter((t) => !t.dueDate || t.dueDate <= today)
        .sort((a, b) => prioOrder[a.priority] - prioOrder[b.priority]);
    }
    return pendingTasks
      .filter((t) => t.dueDate === selectedDate)
      .sort((a, b) => prioOrder[a.priority] - prioOrder[b.priority]);
  }, [pendingTasks, isViewingToday, selectedDate, today]);

  const completedTasksForDay = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status === 'completed' &&
          (t.completedAt?.startsWith(selectedDate) || t.dueDate === selectedDate)
      ).length,
    [tasks, selectedDate]
  );

  const totalDueItems = dueHabits.length + tasksForDay.length + completedTasksForDay;
  const completedDueItems = completedHabitsCount + completedTasksForDay;
  const progressPercent =
    totalDueItems > 0 ? Math.min(100, Math.round((completedDueItems / totalDueItems) * 100)) : 0;

  const activeStreakBest = useMemo(() => {
    let best = 0;
    habitStreakMap.forEach((v) => {
      if (v.currentStreak > best) best = v.currentStreak;
    });
    return best;
  }, [habitStreakMap]);

  const firstName = (profile.displayName || 'Student').split(' ')[0];
  const remainingHabitsCount = Math.max(0, dueHabits.length - completedHabitsCount);
  const isBrandNewUser = tasks.length === 0 && habits.length === 0;

  const focusSummary = useMemo(() => {
    if (!isViewingToday) {
      return `${tasksForDay.length} scheduled task${tasksForDay.length === 1 ? '' : 's'} and ${dueHabits.length} habit${dueHabits.length === 1 ? '' : 's'} for this day.`;
    }
    if (tasksForDay.length > 0 && remainingHabitsCount > 0) {
      return `${tasksForDay.length} task${tasksForDay.length === 1 ? '' : 's'} due and ${remainingHabitsCount} habit check-in${remainingHabitsCount === 1 ? '' : 's'} remaining today.`;
    }
    if (tasksForDay.length > 0) {
      return `Focus next on "${tasksForDay[0].title}" to clear today's agenda.`;
    }
    if (remainingHabitsCount > 0) {
      return `${remainingHabitsCount} habit check-in${remainingHabitsCount === 1 ? '' : 's'} left to protect your streak.`;
    }
    return 'All scheduled tasks and habits are finished for today.';
  }, [isViewingToday, tasksForDay, dueHabits.length, remainingHabitsCount]);

  // Animated progress ring
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (progressPercent / 100) * circumference;

  if (isBrandNewUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
              {formatDayHeading(today)}
            </p>
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6] mt-0.5">
              {getGreeting()}, {firstName}
            </h1>
          </div>
          {onOpenAccountMenu && (
            <button
              type="button"
              onClick={onOpenAccountMenu}
              aria-label="Open profile menu"
              className="hidden lg:inline-flex shrink-0 rounded-full"
            >
              <InitialAvatar name={profile.displayName} size="md" />
            </button>
          )}
        </div>

        <Surface className="p-8 sm:p-10">
          <EmptyState
            icon={Target}
            title="Start your daily workspace"
            description="Add an upcoming assignment or create a daily habit to populate your agenda."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('tasks')}
                  className={btnPrimary}
                >
                  <Plus className="w-4 h-4" />
                  Add First Task
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('habits')}
                  className={btnSecondary}
                >
                  <Repeat className="w-4 h-4" />
                  Create Habit
                </button>
              </div>
            }
          />
        </Surface>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-5"
    >
      {/* Clean Editorial Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            <span>{formatDayHeading(selectedDate)}</span>
            {!isViewingToday && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedDate(today)}
                  className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                >
                  Jump to today
                </button>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6] mt-0.5 truncate">
            {getGreeting()}, {firstName}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenFocusTimer && (
            <button
              type="button"
              onClick={() => onOpenFocusTimer()}
              className="min-h-[38px] px-3 rounded-lg bg-[#EFF6FF] dark:bg-[#2563EB]/15 border border-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#DBEAFE] dark:hover:bg-[#2563EB]/25 transition-colors"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Focus</span>
            </button>
          )}
          {onOpenAccountMenu && (
            <button
              type="button"
              onClick={onOpenAccountMenu}
              aria-label="Open profile menu"
              className="hidden lg:inline-flex shrink-0 rounded-full hover:opacity-90 transition-opacity"
            >
              <InitialAvatar name={profile.displayName} size="md" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive 7-Day Week Scroller */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 rounded-xl bg-white dark:bg-[#14171F] border border-[#E5E7EB] dark:border-white/[0.08] p-2">
        {weekStrip.map((day) => {
          const active = day.dateKey === selectedDate;
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => setSelectedDate(day.dateKey)}
              className={`relative py-2 rounded-lg flex flex-col items-center justify-center transition-colors ${
                active
                  ? 'text-white'
                  : 'text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="homeWeekActiveDay"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-[#111827] dark:bg-[#2563EB]"
                />
              )}
              <span
                className={`relative z-10 text-[10px] font-semibold uppercase ${
                  active ? 'text-white/75' : ''
                }`}
              >
                {day.letter}
              </span>
              <span
                className={`relative z-10 text-sm font-bold tabular-nums mt-0.5 ${
                  active
                    ? 'text-white'
                    : day.isToday
                    ? 'text-[#2563EB] dark:text-[#60A5FA]'
                    : 'text-[#111827] dark:text-[#F3F4F6]'
                }`}
              >
                {day.dayNum}
              </span>
              <span
                className={`relative z-10 mt-1 w-1 h-1 rounded-full ${
                  day.hasDone
                    ? active
                      ? 'bg-emerald-300'
                      : 'bg-emerald-500'
                    : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Dominant Architectural Summary Banner */}
      <div className="rounded-xl bg-[#111827] dark:bg-[#14171F] text-white border border-black/10 dark:border-white/[0.08] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {/* Animated Ring */}
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
              <circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="7"
              />
              <motion.circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                stroke="#34D399"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: strokeOffset }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
            <motion.span
              key={`pct-${progressPercent}`}
              initial={{ scale: 0.9 }}
              animate={{ scale: progressPercent === 100 ? [1, 1.15, 1] : 1 }}
              transition={{ duration: 0.35 }}
              className="absolute text-base font-extrabold tabular-nums"
            >
              {progressPercent}%
            </motion.span>
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-white/65">
              {isViewingToday ? "Today's Agenda" : formatDayHeading(selectedDate)}
            </p>
            <p className="text-sm sm:text-base font-bold text-white leading-snug">
              {focusSummary}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-white/75 tabular-nums">
              <motion.span
                key={`streak-${activeStreakBest}`}
                initial={{ scale: 1.16 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className="inline-flex items-center gap-1.5"
              >
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                {activeStreakBest} day streak
              </motion.span>
              <motion.span
                key={`xp-${dailyXpUsed}`}
                initial={{ scale: 1.18, color: '#34D399' }}
                animate={{ scale: 1, color: 'rgba(255,255,255,0.75)' }}
                transition={{ duration: 0.35 }}
                className="inline-flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5 text-sky-400" />
                {dailyXpUsed} XP today
              </motion.span>
              <span className="inline-flex items-center gap-1 text-amber-300/90">
                <Shield className="w-3.5 h-3.5" />
                {profile.streakFreezes || 0} shields · {profile.coins || 0}c
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenFocusTimer && (
            <button
              type="button"
              onClick={() => onOpenFocusTimer()}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Focus</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('progress')}
            className="min-h-[38px] px-3.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Progress</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Optional Today's Class Timetable Strip */}
      {todaysClasses.length > 0 && (
        <Surface className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
            <CalendarClock className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{isViewingToday ? "Today's Classes" : 'Scheduled Classes'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            {todaysClasses.slice(0, 4).map((slot) => (
              <span key={slot.id} className="tabular-nums">
                <strong className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  {slot.title}
                </strong>{' '}
                {slot.startTime}
                {slot.location ? ` (${slot.location})` : ''}
              </span>
            ))}
          </div>
        </Surface>
      )}

      {/* Main Two-Column Action Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: Priority Tasks */}
        <Surface className="lg:col-span-6 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
                {isViewingToday ? 'Tasks Due' : 'Scheduled Tasks'}
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums mt-0.5">
                {tasksForDay.length} remaining
              </p>
            </div>
            <div className="flex items-center gap-3">
              {isViewingToday && tasksForDay.length >= 4 && onBalanceOverload && (
                <button
                  type="button"
                  disabled={balancing}
                  onClick={async () => {
                    setBalancing(true);
                    try {
                      await onBalanceOverload(tasksForDay);
                    } finally {
                      setBalancing(false);
                    }
                  }}
                  className="text-xs font-semibold text-[#059669] dark:text-[#34D399] hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{balancing ? 'Balancing...' : 'Lighten Today'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('tasks')}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
              >
                <span>All Tasks</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {tasksForDay.length === 0 ? (
            <div className="px-5 py-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                No tasks pending
              </p>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                All scheduled coursework and deadlines for this day are cleared.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('tasks')}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add a task
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
              <AnimatePresence initial={false}>
                {tasksForDay.slice(0, 6).map((task) => {
                  const overdue = isTaskOverdue(task, today);
                  const priorityTone =
                    task.priority === 'high'
                      ? 'text-red-600 dark:text-red-400'
                      : task.priority === 'medium'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400';

                  return (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 18, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFBFD] dark:hover:bg-white/[0.02] transition-colors overflow-hidden"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="-ml-2 shrink-0">
                          <AnimatedCheckRing
                            checked={false}
                            accent="blue"
                            ariaLabel={`Complete ${task.title}`}
                            onClick={() => void onToggleTask(task)}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('tasks')}
                          className="min-w-0 text-left flex-1"
                        >
                          <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6] truncate">
                            {task.title}
                          </p>
                          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 truncate flex items-center gap-1.5">
                            <span className={overdue ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
                              {overdue
                                ? `Overdue · ${task.dueDate}`
                                : task.dueDate === today
                                ? `Today${task.dueTime ? ` · ${formatDueTime(task.dueTime)}` : ''}`
                                : task.dueDate || 'Anytime'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={`capitalize font-medium ${priorityTone}`}>
                              {task.priority}
                            </span>
                          </p>
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </Surface>

        {/* Column 2: Daily Habits */}
        <Surface className="lg:col-span-6 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
                {isViewingToday ? "Today's Habits" : 'Scheduled Habits'}
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums mt-0.5">
                {completedHabitsCount} of {dueHabits.length} completed
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('habits')}
              className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
            >
              <span>All Habits</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {dueHabits.length === 0 ? (
            <div className="px-5 py-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                No habits scheduled
              </p>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Create a recurring study or wellness habit to build daily consistency.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('habits')}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Habit
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
              {dueHabits.slice(0, 6).map((habit) => {
                const rec = selectedCheckInMap.get(habit.id);
                const done = Boolean(rec && (rec.status === 'completed' || rec.status === 'partial'));
                const currentVal = rec ? Math.min(rec.value, habit.targetValue) : 0;
                const fillPct = Math.min(100, Math.round((currentVal / Math.max(1, habit.targetValue)) * 100));
                const streak = habitStreakMap.get(habit.id)?.currentStreak || 0;

                return (
                  <div
                    key={habit.id}
                    className="relative px-5 py-3.5 flex items-center justify-between gap-3 overflow-hidden"
                  >
                    {/* Subtle completion progress wash */}
                    <motion.div
                      initial={false}
                      animate={{ scaleX: done ? 1 : fillPct / 100 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: 'left' }}
                      className="absolute inset-0 bg-emerald-500/[0.05] dark:bg-emerald-500/[0.08] pointer-events-none"
                    />

                    <div className="relative z-10 min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold truncate transition-colors ${
                          done
                            ? 'text-[#059669] dark:text-emerald-300'
                            : 'text-[#111827] dark:text-[#F3F4F6]'
                        }`}
                      >
                        {habit.title}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
                        {currentVal}/{habit.targetValue} {habit.unit}
                        {streak > 0 ? ` · ${streak}d streak` : ''}
                      </p>
                    </div>

                    <div className="relative z-10 shrink-0 flex items-center gap-1.5">
                      {!done &&
                        rec?.status !== 'rest' &&
                        isViewingToday &&
                        (profile.streakFreezes || 0) > 0 &&
                        onProtectHabitStreak && (
                          <button
                            type="button"
                            onClick={() => void onProtectHabitStreak(habit)}
                            title="Use 1 Streak Shield to protect today"
                            className="px-2 min-h-[28px] rounded-md border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#2563EB]/15 text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 hover:bg-[#DBEAFE]"
                          >
                            <Shield className="w-3 h-3" />
                            Shield
                          </button>
                        )}
                      {rec?.status === 'rest' ? (
                        <span className="text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA] px-2">
                          Shielded
                        </span>
                      ) : (
                        <AnimatedCheckRing
                          checked={done}
                          size="sm"
                          accent="emerald"
                          ariaLabel={done ? `${habit.title} completed` : `Check in ${habit.title}`}
                          onClick={() => void onQuickLogHabit(habit, habit.targetValue)}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Surface>
      </div>
    </motion.div>
  );
};
