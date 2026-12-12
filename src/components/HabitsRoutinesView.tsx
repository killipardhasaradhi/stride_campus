import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Check,
  ChevronLeft,
  Flame,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Shield,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { HABIT_TEMPLATES, MEASUREMENT_UNITS, STUDENT_CATEGORIES } from '../lib/catalog';
import {
  calculateHabitStreaks,
  isHabitScheduledOnDate,
  shiftDateKey,
  todayDateKey,
} from '../engines/trackingEngine';
import {
  CheckInRecord,
  CheckInStatus,
  HabitDifficulty,
  HabitItem,
  HabitMode,
  HabitScheduleType,
  HabitStatus,
} from '../types/platform';
import {
  ConfirmModal,
  EmptyState,
  ModalShell,
  SegmentedTabs,
  Surface,
  btnDanger,
  btnFabPlus,
  btnPrimary,
  btnPrimaryPill,
  btnSecondary,
  inputClass,
  selectClass,
} from './ui/Primitives';
import { AnimatedCheckRing } from './ui/RewardAnimations';

export interface AiHabitRecommendation {
  title: string;
  category: string;
  scheduleType: HabitScheduleType;
  targetValue: number;
  unit: string;
  minCompletion: number;
  difficulty: HabitDifficulty;
  rationale: string;
}

interface HabitsRoutinesViewProps {
  habits: HabitItem[];
  checkins: CheckInRecord[];
  streakFreezes?: number;
  aiConsentGranted?: boolean;
  onCreateHabit: (payload: {
    title: string;
    category: string;
    habitMode: HabitMode;
    scheduleType: HabitScheduleType;
    selectedDays?: number[];
    weeklyTarget?: number;
    targetValue: number;
    unit: string;
    minCompletion: number;
    difficulty: HabitDifficulty;
    reminderTime?: string;
  }) => Promise<void>;
  onUpdateHabit: (habit: HabitItem, updates: Partial<HabitItem>) => Promise<void>;
  onDeleteHabit: (habitId: string) => Promise<void>;
  onLogHabit: (
    habit: HabitItem,
    value: number,
    explicitStatus?: CheckInStatus
  ) => Promise<void>;
  onProtectHabitStreak?: (habit: HabitItem) => Promise<void>;
  onStartFocus?: (habit: HabitItem) => void;
  onToggleAiConsent?: (next: boolean) => Promise<void>;
  onGenerateAiRecommendations?: () => Promise<AiHabitRecommendation[]>;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const HabitsRoutinesView: React.FC<HabitsRoutinesViewProps> = ({
  habits,
  checkins,
  streakFreezes = 0,
  aiConsentGranted = false,
  onCreateHabit,
  onUpdateHabit,
  onDeleteHabit,
  onLogHabit,
  onProtectHabitStreak,
  onStartFocus,
  onToggleAiConsent,
  onGenerateAiRecommendations,
}) => {
  const today = todayDateKey();
  const [statusFilter, setStatusFilter] = useState<HabitStatus>('active');
  const [showForm, setShowForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [selectedHabit, setSelectedHabit] = useState<HabitItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [customLogVal, setCustomLogVal] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [aiIdeas, setAiIdeas] = useState<AiHabitRecommendation[]>([]);
  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [ideasError, setIdeasError] = useState('');

  // Habit form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('study');
  const [habitMode, setHabitMode] = useState<HabitMode>('build');
  const [scheduleType, setScheduleType] = useState<HabitScheduleType>('daily');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [weeklyTarget, setWeeklyTarget] = useState(4);
  const [targetValue, setTargetValue] = useState(1);
  const [unit, setUnit] = useState('sessions');
  const [minCompletion, setMinCompletion] = useState(1);
  const [difficulty, setDifficulty] = useState<HabitDifficulty>('medium');
  const [reminderTime, setReminderTime] = useState('09:00');

  const openCreateModal = () => {
    setEditingHabit(null);
    setTitle('');
    setCategory('study');
    setHabitMode('build');
    setScheduleType('daily');
    setSelectedDays([1, 2, 3, 4, 5]);
    setWeeklyTarget(4);
    setTargetValue(1);
    setUnit('sessions');
    setMinCompletion(1);
    setDifficulty('medium');
    setReminderTime('09:00');
    setShowForm(true);
  };

  const openEditModal = (h: HabitItem) => {
    setEditingHabit(h);
    setTitle(h.title);
    setCategory(h.category || 'study');
    setHabitMode(h.habitMode || 'build');
    setScheduleType(h.scheduleType || 'daily');
    setSelectedDays(h.selectedDays || [1, 2, 3, 4, 5]);
    setWeeklyTarget(h.weeklyTarget || 4);
    setTargetValue(h.targetValue || 1);
    setUnit(h.unit || 'minutes');
    setMinCompletion(h.minCompletion || 0);
    setDifficulty(h.difficulty || 'medium');
    setReminderTime(h.reminderTime || '');
    setSelectedHabit(null);
    setShowForm(true);
  };

  const applyTemplate = (tplId: string) => {
    const tpl = HABIT_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setTitle(tpl.title);
    setCategory(tpl.category);
    setHabitMode(tpl.habitMode);
    setScheduleType(tpl.scheduleType);
    setTargetValue(tpl.targetValue);
    setUnit(tpl.unit);
    setMinCompletion(tpl.minCompletion);
    setDifficulty(tpl.difficulty);
  };

  const todayCheckInMap = useMemo(() => {
    const map = new Map<string, CheckInRecord>();
    checkins
      .filter((c) => c.dateKey === today)
      .forEach((c) => map.set(c.habitId, c));
    return map;
  }, [checkins, today]);

  const checkInByHabitDate = useMemo(() => {
    const map = new Map<string, CheckInRecord>();
    checkins.forEach((c) => map.set(`${c.habitId}_${c.dateKey}`, c));
    return map;
  }, [checkins]);

  const streakMap = useMemo(() => {
    const map = new Map<string, { currentStreak: number; bestStreak: number }>();
    for (const h of habits) {
      map.set(
        h.id,
        calculateHabitStreaks(
          h,
          checkins.filter((c) => c.habitId === h.id),
          today
        )
      );
    }
    return map;
  }, [habits, checkins, today]);

  const activeHabits = useMemo(() => habits.filter((h) => h.status === 'active'), [habits]);
  const dueToday = useMemo(
    () => activeHabits.filter((h) => isHabitScheduledOnDate(h, today)),
    [activeHabits, today]
  );
  const completedTodayCount = useMemo(
    () =>
      dueToday.filter((h) => {
        const rec = todayCheckInMap.get(h.id);
        return rec && (rec.status === 'completed' || rec.status === 'partial');
      }).length,
    [dueToday, todayCheckInMap]
  );
  const bestActiveStreak = useMemo(() => {
    let best = 0;
    activeHabits.forEach((h) => {
      const s = streakMap.get(h.id)?.currentStreak || 0;
      if (s > best) best = s;
    });
    return best;
  }, [activeHabits, streakMap]);

  const visibleHabits = useMemo(
    () => habits.filter((h) => h.status === statusFilter),
    [habits, statusFilter]
  );

  // Mon-Sun week array
  const weekDays = useMemo(() => {
    const arr: { dateKey: string; label: string; short: string; doneCount: number; maxCount: number }[] = [];
    const [ty, tm, td] = today.split('-').map(Number);
    const todayDate = new Date(ty, tm - 1, td);
    const dayOfWeek = todayDate.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    for (let i = 0; i < 7; i++) {
      const dk = shiftDateKey(today, mondayOffset + i);
      const [y, m, d] = dk.split('-').map(Number);
      const label = WEEKDAY_LABELS[new Date(y, m - 1, d).getDay()];
      const doneCount = checkins.filter(
        (c) => c.dateKey === dk && (c.status === 'completed' || c.status === 'partial')
      ).length;
      arr.push({
        dateKey: dk,
        label,
        short: label.slice(0, 1),
        doneCount,
        maxCount: Math.max(1, activeHabits.length),
      });
    }
    return arr;
  }, [today, checkins, activeHabits.length]);

  const activeSelectedHabit = useMemo(
    () => (selectedHabit ? habits.find((h) => h.id === selectedHabit.id) || null : null),
    [selectedHabit, habits]
  );

  const openDetails = (habit: HabitItem) => {
    const rec = todayCheckInMap.get(habit.id);
    setCustomLogVal(rec ? rec.value : habit.targetValue);
    setSelectedHabit(habit);
  };

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const safeTarget = Math.max(1, Math.min(100000, Number(targetValue) || 1));
    const safeMin = Math.max(0, Math.min(safeTarget, Number(minCompletion) || 0));
    setSaving(true);
    try {
      const safeWeeklyTarget = Math.max(1, Math.min(7, Math.round(Number(weeklyTarget) || 4)));
      const payload = {
        title: cleanTitle.slice(0, 140),
        category,
        habitMode,
        scheduleType,
        selectedDays: scheduleType === 'selected_days' ? selectedDays : undefined,
        weeklyTarget: scheduleType === 'flexible_weekly' ? safeWeeklyTarget : undefined,
        targetValue: safeTarget,
        unit: unit.trim().slice(0, 32) || 'sessions',
        minCompletion: safeMin,
        difficulty,
        reminderTime: reminderTime || undefined,
      };
      if (editingHabit) {
        await onUpdateHabit(editingHabit, payload);
      } else {
        await onCreateHabit(payload);
      }
      setShowForm(false);
      setEditingHabit(null);
    } finally {
      setSaving(false);
    }
  };

  const hasSecondaryStatuses =
    habits.some((h) => h.status === 'paused' || h.status === 'archived');

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-5"
    >
      {/* Clean Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
            Habits
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums mt-0.5">
            {completedTodayCount} of {dueToday.length} due today · {bestActiveStreak}d top streak
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className={btnFabPlus}
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Habit</span>
        </button>
      </div>

      {/* Main Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          {hasSecondaryStatuses && (
            <SegmentedTabs<HabitStatus>
              ariaLabel="Filter habits by status"
              layoutId="habitsStatusIndicator"
              value={statusFilter}
              onChange={setStatusFilter}
              items={[
                {
                  id: 'active',
                  label: 'Active',
                  count: habits.filter((h) => h.status === 'active').length,
                },
                {
                  id: 'paused',
                  label: 'Paused',
                  count: habits.filter((h) => h.status === 'paused').length,
                },
                {
                  id: 'archived',
                  label: 'Archived',
                  count: habits.filter((h) => h.status === 'archived').length,
                },
              ]}
            />
          )}

          {visibleHabits.length === 0 ? (
            <Surface className="p-4">
              <EmptyState
                icon={Repeat}
                title={
                  statusFilter === 'active' ? 'No active habits yet' : `No ${statusFilter} habits`
                }
                description={
                  statusFilter === 'active'
                    ? 'Create a recurring habit like studying for 1 hour, reading, or hydration.'
                    : 'Habits you pause or archive will appear here.'
                }
                action={
                  statusFilter === 'active' ? (
                    <button type="button" onClick={openCreateModal} className={btnPrimary}>
                      <Plus className="w-4 h-4" />
                      Create Habit
                    </button>
                  ) : undefined
                }
              />
            </Surface>
          ) : (
            <Surface className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07] overflow-hidden">
              {visibleHabits.map((habit) => {
                const rec = todayCheckInMap.get(habit.id);
                const done = Boolean(rec && (rec.status === 'completed' || rec.status === 'partial'));
                const isRest = rec?.status === 'rest';
                const currentVal = rec ? Math.min(rec.value, habit.targetValue) : 0;
                const streak = streakMap.get(habit.id)?.currentStreak || 0;

                return (
                  <div
                    key={habit.id}
                    className="px-4 sm:px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#FAFBFD] dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => openDetails(habit)}
                      className="min-w-0 flex-1 text-left space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm sm:text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
                          {habit.title}
                        </p>
                      </div>

                      {/* Unboxed metadata + Live 7-Day Dot Matrix */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <div className="flex items-center gap-1" aria-label="This week consistency">
                          {weekDays.map((wd) => {
                            const dayRec = checkInByHabitDate.get(`${habit.id}_${wd.dateKey}`);
                            const dayDone =
                              dayRec?.status === 'completed' || dayRec?.status === 'partial';
                            const dayRest = dayRec?.status === 'rest';
                            return (
                              <motion.span
                                key={wd.dateKey}
                                animate={dayDone ? { scale: [1, 1.24, 1] } : { scale: 1 }}
                                transition={{ duration: 0.25 }}
                                title={`${wd.label}: ${dayDone ? 'Done' : dayRest ? 'Rest' : 'Open'}`}
                                className={`w-3.5 h-3.5 rounded-[4px] flex items-center justify-center text-[8px] font-bold transition-colors ${
                                  dayDone
                                    ? 'bg-[#059669] text-white'
                                    : dayRest
                                    ? 'bg-[#2563EB]/20 text-[#2563EB]'
                                    : wd.dateKey === today
                                    ? 'border border-[#2563EB]/60 bg-transparent'
                                    : 'bg-[#E5E7EB]/80 dark:bg-white/[0.08]'
                                }`}
                              />
                            );
                          })}
                        </div>

                        <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                          {currentVal}/{habit.targetValue} {habit.unit}
                          {streak > 0 ? ` · ${streak}d streak` : ''}
                          {isRest ? ' · Rest day' : ''}
                        </span>
                      </div>
                    </button>

                    {habit.status === 'active' ? (
                      <AnimatedCheckRing
                        checked={done}
                        accent="emerald"
                        ariaLabel={done ? `${habit.title} checked in` : `Check in ${habit.title}`}
                        onClick={() => void onLogHabit(habit, habit.targetValue)}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onUpdateHabit(habit, { status: 'active' })}
                        className={`${btnSecondary} min-h-[34px] text-xs px-3`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        Resume
                      </button>
                    )}
                  </div>
                );
              })}
            </Surface>
          )}
        </div>

        {/* Right Column: Consistency Summary + Animated Weekly Bar Chart */}
        <div className="lg:col-span-5 space-y-4">
          <Surface className="p-5 grid grid-cols-2 divide-x divide-[#E5E7EB] dark:divide-white/[0.08]">
            <div className="pr-4">
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Top Streak</p>
              <motion.p
                key={`best-streak-${bestActiveStreak}`}
                initial={{ scale: 1.14 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className="mt-1 text-2xl font-extrabold text-[#111827] dark:text-[#F3F4F6] tabular-nums inline-flex items-center gap-1.5"
              >
                <Flame className="w-5 h-5 text-amber-500" />
                {bestActiveStreak}d
              </motion.p>
            </div>
            <div className="pl-4">
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Checked In Today</p>
              <motion.p
                key={`today-done-${completedTodayCount}`}
                initial={{ scale: 1.12 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className="mt-1 text-2xl font-extrabold text-[#111827] dark:text-[#F3F4F6] tabular-nums"
              >
                {completedTodayCount} / {dueToday.length}
              </motion.p>
            </div>
          </Surface>

          <Surface className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
                This Week
              </h2>
              <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                Mon – Sun check-ins
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2.5 items-end pt-2">
              {weekDays.map((day, idx) => {
                const ratio = Math.min(100, Math.round((day.doneCount / day.maxCount) * 100));
                const isTodayCol = day.dateKey === today;
                const targetHeight = day.doneCount > 0 ? Math.max(18, ratio) : 0;
                return (
                  <div
                    key={day.dateKey}
                    className="flex flex-col items-center gap-2"
                  >
                    <span className="text-[10px] font-mono text-[#6B7280] dark:text-[#9CA3AF] tabular-nums h-4">
                      {day.doneCount > 0 ? day.doneCount : ''}
                    </span>
                    <div className="w-full max-w-[24px] h-24 rounded-md bg-[#F3F4F6] dark:bg-[#1B1F2A] flex items-end overflow-hidden">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${targetHeight}%` }}
                        transition={{
                          duration: 0.45,
                          delay: idx * 0.04,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className={`w-full rounded-t-md ${
                          isTodayCol ? 'bg-[#2563EB]' : 'bg-[#60A5FA] dark:bg-[#3B82F6]/80'
                        }`}
                        title={`${day.label}: ${day.doneCount} completed`}
                      />
                    </div>
                    <span
                      className={`text-[11px] ${
                        isTodayCol
                          ? 'font-bold text-[#2563EB] dark:text-[#60A5FA]'
                          : 'font-medium text-[#6B7280] dark:text-[#9CA3AF]'
                      }`}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </Surface>
        </div>
      </div>

      {/* HABIT DETAILS MODAL */}
      <AnimatePresence>
        {activeSelectedHabit && (
          <ModalShell
            title="Habit Details"
            onClose={() => setSelectedHabit(null)}
            headerIcon={
              <button
                type="button"
                onClick={() => setSelectedHabit(null)}
                aria-label="Back"
                className="w-8 h-8 -ml-1 rounded-lg flex items-center justify-center text-[#6B7280] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            }
          >
            {(() => {
              const streaks = streakMap.get(activeSelectedHabit.id) || {
                currentStreak: 0,
                bestStreak: 0,
              };
              const habitCheckins = checkins.filter((c) => c.habitId === activeSelectedHabit.id);
              const byDate = new Map<string, CheckInRecord>();
              habitCheckins.forEach((c) => byDate.set(c.dateKey, c));

              return (
                <div className="space-y-5">
                  <div>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] capitalize">
                      {activeSelectedHabit.category} ·{' '}
                      {activeSelectedHabit.scheduleType.replace('_', ' ')}
                    </p>
                    <h2 className="text-xl font-extrabold text-[#111827] dark:text-[#F3F4F6] mt-0.5">
                      {activeSelectedHabit.title}
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] p-3.5">
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Current Streak</p>
                      <p className="text-xl font-extrabold text-[#111827] dark:text-[#F3F4F6] tabular-nums mt-0.5">
                        {streaks.currentStreak} days
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] p-3.5">
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Daily Target</p>
                      <p className="text-base font-extrabold text-[#111827] dark:text-[#F3F4F6] tabular-nums mt-1 truncate">
                        {activeSelectedHabit.targetValue} {activeSelectedHabit.unit}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">This Week</p>
                    <div className="grid grid-cols-7 gap-2 text-center">
                      {weekDays.map((day, idx) => {
                        const rec = byDate.get(day.dateKey);
                        const completed = rec?.status === 'completed' || rec?.status === 'partial';
                        const rest = rec?.status === 'rest';
                        return (
                          <motion.div
                            key={day.dateKey}
                            initial={{ scale: 0.85, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: idx * 0.03 }}
                            className="flex flex-col items-center gap-1.5"
                          >
                            <span
                              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                                completed
                                  ? 'bg-[#059669] text-white'
                                  : rest
                                  ? 'bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA]'
                                  : 'bg-[#F3F4F6] dark:bg-[#1B1F2A] text-[#9CA3AF]'
                              }`}
                            >
                              {completed ? <Check className="w-4 h-4 stroke-[2.8]" /> : rest ? 'R' : ''}
                            </span>
                            <span className="text-[10px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                              {day.label}
                            </span>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>

                  {activeSelectedHabit.status === 'active' && (
                    <div className="space-y-3 pt-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={async () => {
                          await onLogHabit(activeSelectedHabit, activeSelectedHabit.targetValue);
                          setSelectedHabit(null);
                        }}
                        className={`${btnPrimaryPill} w-full`}
                      >
                        <Check className="w-4 h-4" />
                        Check In Today
                      </motion.button>

                      <div className="rounded-xl bg-[#F3F4F6] dark:bg-[#1B1F2A] p-3.5 space-y-2.5">
                        <p className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                          Log Custom Amount ({activeSelectedHabit.unit})
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            value={customLogVal}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              setCustomLogVal(Number.isFinite(n) ? Math.max(0, Math.min(100000, n)) : 0);
                            }}
                            className={`${inputClass} tabular-nums`}
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const clamped = Number.isFinite(customLogVal)
                                ? Math.max(0, Math.min(100000, customLogVal))
                                : 0;
                              await onLogHabit(activeSelectedHabit, clamped);
                              setSelectedHabit(null);
                            }}
                            className={btnSecondary}
                          >
                            Save
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await onLogHabit(activeSelectedHabit, 0, 'rest');
                              setSelectedHabit(null);
                            }}
                            className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                          >
                            Mark today as rest day
                          </button>

                          <div className="flex items-center gap-2">
                            {streakFreezes > 0 && onProtectHabitStreak && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onProtectHabitStreak(activeSelectedHabit);
                                  setSelectedHabit(null);
                                }}
                                className="text-xs font-semibold text-[#059669] dark:text-[#34D399] hover:underline inline-flex items-center gap-1"
                              >
                                <Shield className="w-3.5 h-3.5" />
                                Use Shield ({streakFreezes})
                              </button>
                            )}
                            {onStartFocus && (
                              <button
                                type="button"
                                onClick={() => {
                                  const h = activeSelectedHabit;
                                  setSelectedHabit(null);
                                  onStartFocus(h);
                                }}
                                className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] hover:text-[#2563EB] inline-flex items-center gap-1"
                              >
                                <Timer className="w-3.5 h-3.5" />
                                Focus
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E7EB] dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => {
                        const id = activeSelectedHabit.id;
                        setSelectedHabit(null);
                        setConfirmDeleteId(id);
                      }}
                      className={`${btnDanger} min-h-[36px] text-xs px-3`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(activeSelectedHabit)}
                        className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {activeSelectedHabit.status === 'active' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await onUpdateHabit(activeSelectedHabit, { status: 'paused' });
                            setSelectedHabit(null);
                          }}
                          className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                        >
                          <Pause className="w-3.5 h-3.5" />
                          Pause
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            await onUpdateHabit(activeSelectedHabit, { status: 'active' });
                            setSelectedHabit(null);
                          }}
                          className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                        >
                          <Play className="w-3.5 h-3.5" />
                          Resume
                        </button>
                      )}
                      {activeSelectedHabit.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await onUpdateHabit(activeSelectedHabit, { status: 'archived' });
                            setSelectedHabit(null);
                          }}
                          className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                        >
                          <Archive className="w-3.5 h-3.5" />
                          Archive
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </ModalShell>
        )}
      </AnimatePresence>

      {/* CREATE / EDIT HABIT MODAL */}
      <AnimatePresence>
        {showForm && (
          <ModalShell
            title={editingHabit ? 'Edit Habit' : 'Create Habit'}
            onClose={() => setShowForm(false)}
            headerIcon={
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Back"
                className="w-8 h-8 -ml-1 rounded-lg flex items-center justify-center text-[#6B7280] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            }
          >
            <form onSubmit={(e) => void handleSaveHabit(e)} className="space-y-4">
              {!editingHabit && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                      Quick Template (optional)
                    </span>
                    {onGenerateAiRecommendations && (
                      <button
                        type="button"
                        disabled={loadingIdeas}
                        onClick={async () => {
                          setIdeasError('');
                          if (!aiConsentGranted && onToggleAiConsent) {
                            await onToggleAiConsent(true);
                          }
                          setLoadingIdeas(true);
                          try {
                            const ideas = await onGenerateAiRecommendations();
                            setAiIdeas(ideas);
                          } catch (err) {
                            setIdeasError(
                              err instanceof Error ? err.message : 'Unable to fetch habit ideas.'
                            );
                          } finally {
                            setLoadingIdeas(false);
                          }
                        }}
                        className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {loadingIdeas ? 'Generating...' : 'AI Habit Ideas'}
                      </button>
                    )}
                  </div>
                  {ideasError && <p className="text-[11px] text-red-500">{ideasError}</p>}
                  {aiIdeas.length > 0 && (
                    <div className="space-y-1.5 rounded-xl bg-[#EFF6FF]/70 dark:bg-[#2563EB]/10 border border-[#2563EB]/20 p-2.5">
                      {aiIdeas.map((idea, idx) => (
                        <button
                          key={`ai_idea_${idx}`}
                          type="button"
                          onClick={() => {
                            setTitle(idea.title);
                            setCategory(idea.category);
                            setScheduleType(idea.scheduleType);
                            setTargetValue(idea.targetValue);
                            setUnit(idea.unit);
                            setMinCompletion(idea.minCompletion);
                            setDifficulty(idea.difficulty);
                            setAiIdeas([]);
                          }}
                          className="w-full text-left rounded-lg bg-white dark:bg-[#14171F] border border-[#E5E7EB] dark:border-white/[0.08] px-3 py-2 text-xs hover:border-[#2563EB] transition-colors"
                        >
                          <p className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                            {idea.title} · {idea.targetValue} {idea.unit}
                          </p>
                          <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                            {idea.rationale}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                  <select
                    defaultValue=""
                    onChange={(e) => applyTemplate(e.target.value)}
                    className={`${selectClass} w-full`}
                  >
                    <option value="">Start from scratch...</option>
                    {HABIT_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.title} ({tpl.targetValue} {tpl.unit})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Habit Name <span className="text-red-500">*</span>
                </span>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Study Algorithms for 45 mins"
                  className={inputClass}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Frequency
                  </span>
                  <select
                    value={scheduleType}
                    onChange={(e) => setScheduleType(e.target.value as HabitScheduleType)}
                    className={`${selectClass} w-full`}
                  >
                    <option value="daily">Daily</option>
                    <option value="selected_days">Specific days of week</option>
                    <option value="flexible_weekly">Flexible weekly</option>
                    <option value="weekly">Once per week</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Reminder Time
                  </span>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              {scheduleType === 'selected_days' && (
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Active Days
                  </span>
                  <div className="grid grid-cols-7 gap-1.5">
                    {WEEKDAY_LABELS.map((dayName, idx) => {
                      const active = selectedDays.includes(idx);
                      return (
                        <button
                          key={dayName}
                          type="button"
                          onClick={() =>
                            setSelectedDays((prev) =>
                              prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
                            )
                          }
                          className={`min-h-[38px] rounded-lg border text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#2563EB] border-[#2563EB] text-white'
                              : 'border-[#E5E7EB] dark:border-white/[0.1] text-[#6B7280] dark:text-[#9CA3AF]'
                          }`}
                        >
                          {dayName.slice(0, 2)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {scheduleType === 'flexible_weekly' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Days per week target (1–7)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={weeklyTarget}
                    onChange={(e) => setWeeklyTarget(Number(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>
              )}

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">Target</span>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={targetValue}
                    onChange={(e) => setTargetValue(Number(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">Unit</span>
                  <select
                    value={MEASUREMENT_UNITS.includes(unit) ? unit : 'sessions'}
                    onChange={(e) => setUnit(e.target.value)}
                    className={`${selectClass} w-full`}
                  >
                    {MEASUREMENT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Minimum
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={targetValue}
                    value={minCompletion}
                    onChange={(e) => setMinCompletion(Number(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Category
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`${selectClass} w-full capitalize`}
                  >
                    {STUDENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">Type</span>
                  <select
                    value={habitMode}
                    onChange={(e) => setHabitMode(e.target.value as HabitMode)}
                    className={`${selectClass} w-full`}
                  >
                    <option value="build">Build</option>
                    <option value="reduce">Reduce</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Difficulty
                  </span>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as HabitDifficulty)}
                    className={`${selectClass} w-full`}
                  >
                    <option value="easy">Easy (+15 XP)</option>
                    <option value="medium">Medium (+25 XP)</option>
                    <option value="hard">Hard (+35 XP)</option>
                  </select>
                </label>
              </div>

              <button type="submit" disabled={saving} className={`${btnPrimary} w-full`}>
                {saving ? 'Saving...' : editingHabit ? 'Save Changes' : 'Create Habit'}
              </button>
            </form>
          </ModalShell>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmDeleteId && (
          <ConfirmModal
            title="Delete Habit"
            message="This habit will be removed. Your historical XP ledger remains intact."
            confirmLabel="Delete Habit"
            onConfirm={async () => {
              const id = confirmDeleteId;
              setConfirmDeleteId(null);
              await onDeleteHabit(id);
            }}
            onCancel={() => setConfirmDeleteId(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};
