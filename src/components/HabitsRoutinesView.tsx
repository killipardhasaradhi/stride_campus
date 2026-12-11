import React, { useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  Flame,
  ListChecks,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CheckInRecord,
  HabitDifficulty,
  HabitItem,
  HabitMode,
  HabitScheduleType,
  PrivacyLevel,
  RoutineItem,
  TaskPriority,
} from '../types/platform';
import {
  HABIT_TEMPLATES,
  HabitTemplate,
  MEASUREMENT_UNITS,
  STUDENT_CATEGORIES,
} from '../lib/catalog';
import {
  buildGoogleCalendarUrl,
  shiftDateKey,
  todayDateKey,
} from '../engines/trackingEngine';
import {
  btnPrimary,
  btnSecondary,
  ConfirmModal,
  EmptyState,
  inputClass,
  ModalShell,
  SectionHeader,
  SegmentedTabs,
  selectClass,
  Surface,
} from './ui/Primitives';

export interface HabitFormPayload {
  title: string;
  category: string;
  habitMode: HabitMode;
  scheduleType: HabitScheduleType;
  selectedDays: number[];
  weeklyTarget: number;
  startDate: string;
  endDate: string;
  targetValue: number;
  unit: string;
  minCompletion: number;
  difficulty: HabitDifficulty;
  priority: TaskPriority;
  reminderTime: string;
  privacy: PrivacyLevel;
  stackedAfterId: string;
}

interface HabitsRoutinesViewProps {
  habits: HabitItem[];
  routines: RoutineItem[];
  checkins: CheckInRecord[];
  onCreateHabit: (payload: HabitFormPayload) => Promise<void>;
  onUpdateHabit: (habit: HabitItem, payload: HabitFormPayload) => Promise<void>;
  onUpdateHabitStatus: (habitId: string, status: 'active' | 'paused' | 'archived') => Promise<void>;
  onDeleteHabit: (habitId: string) => Promise<void>;
  onCreateRoutine: (title: string, habitIds: string[], reminderTime: string) => Promise<void>;
  onUpdateRoutine: (
    routine: RoutineItem,
    updates: { title: string; habitIds: string[]; reminderTime: string }
  ) => Promise<void>;
  onDeleteRoutine: (routineId: string) => Promise<void>;
  onUpdateRoutineOrder: (routine: RoutineItem, nextHabitIds: string[]) => Promise<void>;
  onRunRoutine: (routine: RoutineItem) => Promise<void>;
  onLogHabit: (habit: HabitItem, value: number, dateKey: string, isRest?: boolean) => Promise<void>;
  onShareStreakCard?: (habit: HabitItem) => void;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const HabitsRoutinesView: React.FC<HabitsRoutinesViewProps> = ({
  habits,
  routines,
  checkins,
  onCreateHabit,
  onUpdateHabit,
  onUpdateHabitStatus,
  onDeleteHabit,
  onCreateRoutine,
  onUpdateRoutine,
  onDeleteRoutine,
  onUpdateRoutineOrder,
  onRunRoutine,
  onLogHabit,
  onShareStreakCard,
}) => {
  const today = todayDateKey();
  const [subTab, setSubTab] = useState<'habits' | 'routines' | 'calendar' | 'templates'>('habits');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused' | 'archived'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('study');
  const [habitMode, setHabitMode] = useState<HabitMode>('build');
  const [scheduleType, setScheduleType] = useState<HabitScheduleType>('daily');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 3, 5]);
  const [weeklyTarget, setWeeklyTarget] = useState(3);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [targetValue, setTargetValue] = useState(20);
  const [unit, setUnit] = useState('minutes');
  const [minCompletion, setMinCompletion] = useState(10);
  const [difficulty, setDifficulty] = useState<HabitDifficulty>('medium');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [reminderTime, setReminderTime] = useState('');
  const [privacy, setPrivacy] = useState<PrivacyLevel>('private');
  const [stackedAfterId, setStackedAfterId] = useState('');

  const [editingRoutine, setEditingRoutine] = useState<RoutineItem | null>(null);
  const [routineTitle, setRoutineTitle] = useState('');
  const [routineHabitIds, setRoutineHabitIds] = useState<string[]>([]);
  const [routineReminder, setRoutineReminder] = useState('07:30');

  const [calRange, setCalRange] = useState<'14' | '30'>('14');
  const [inspectCell, setInspectCell] = useState<{
    habit: HabitItem;
    dateKey: string;
    record?: CheckInRecord;
  } | null>(null);
  const [recoverValue, setRecoverValue] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<
    { kind: 'habit'; item: HabitItem } | { kind: 'routine'; item: RoutineItem } | null
  >(null);

  const calLength = calRange === '30' ? 30 : 14;
  const calDays = Array.from({ length: calLength }, (_, idx) =>
    shiftDateKey(today, idx - (calLength - 1))
  );

  const visibleHabits = habits.filter((h) => {
    if (statusFilter !== 'all' && h.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      if (!h.title.toLowerCase().includes(q) && !h.category.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const resetHabitForm = () => {
    setEditingHabit(null);
    setTitle('');
    setCategory('study');
    setHabitMode('build');
    setScheduleType('daily');
    setSelectedDays([1, 3, 5]);
    setWeeklyTarget(3);
    setStartDate(today);
    setEndDate('');
    setTargetValue(20);
    setUnit('minutes');
    setMinCompletion(10);
    setDifficulty('medium');
    setPriority('medium');
    setReminderTime('');
    setPrivacy('private');
    setStackedAfterId('');
  };

  const startEditHabit = (h: HabitItem) => {
    setEditingHabit(h);
    setTitle(h.title);
    setCategory(h.category);
    setHabitMode(h.habitMode);
    setScheduleType(h.scheduleType);
    setSelectedDays(h.selectedDays || [1, 3, 5]);
    setWeeklyTarget(h.weeklyTarget || 3);
    setStartDate(h.startDate || today);
    setEndDate(h.endDate || '');
    setTargetValue(h.targetValue);
    setUnit(h.unit);
    setMinCompletion(h.minCompletion);
    setDifficulty(h.difficulty);
    setPriority(h.priority || 'medium');
    setReminderTime(h.reminderTime || '');
    setPrivacy(h.privacy);
    setStackedAfterId(h.stackedAfterId || '');
    setShowForm(true);
    setSubTab('habits');
  };

  const applyTemplate = (tpl: HabitTemplate) => {
    resetHabitForm();
    setTitle(tpl.title);
    setCategory(tpl.category);
    setHabitMode(tpl.habitMode);
    setScheduleType(tpl.scheduleType);
    setTargetValue(tpl.targetValue);
    setUnit(tpl.unit);
    setMinCompletion(tpl.minCompletion);
    setDifficulty(tpl.difficulty);
    setShowForm(true);
    setSubTab('habits');
  };

  const handleSubmitHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload: HabitFormPayload = {
      title: title.trim(),
      category,
      habitMode,
      scheduleType,
      selectedDays,
      weeklyTarget,
      startDate,
      endDate,
      targetValue: Math.max(1, targetValue),
      unit,
      minCompletion: Math.min(targetValue, Math.max(0, minCompletion)),
      difficulty,
      priority,
      reminderTime,
      privacy,
      stackedAfterId,
    };
    if (editingHabit) {
      await onUpdateHabit(editingHabit, payload);
    } else {
      await onCreateHabit(payload);
    }
    resetHabitForm();
    setShowForm(false);
  };

  const handleSubmitRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineTitle.trim() || routineHabitIds.length === 0) return;
    if (editingRoutine) {
      await onUpdateRoutine(editingRoutine, {
        title: routineTitle.trim(),
        habitIds: routineHabitIds,
        reminderTime: routineReminder,
      });
      setEditingRoutine(null);
    } else {
      await onCreateRoutine(routineTitle.trim(), routineHabitIds, routineReminder);
    }
    setRoutineTitle('');
    setRoutineHabitIds([]);
    setRoutineReminder('07:30');
  };

  const moveRoutineStep = async (routine: RoutineItem, index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= routine.habitIds.length) return;
    const next = [...routine.habitIds];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    await onUpdateRoutineOrder(routine, next);
  };

  const rangeCheckins = checkins.filter((c) => calDays.includes(c.dateKey));
  const rangeCompleted = rangeCheckins.filter(
    (c) => c.status === 'completed' || c.status === 'partial'
  ).length;
  const rangeMissed = rangeCheckins.filter((c) => c.status === 'missed').length;
  const rangeRate =
    rangeCompleted + rangeMissed > 0
      ? Math.round((rangeCompleted / (rangeCompleted + rangeMissed)) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Unified Toolbar */}
      <Surface className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            ariaLabel="Habits and routines sections"
            value={subTab}
            onChange={setSubTab}
            items={[
              { id: 'habits', label: 'Habits', count: habits.length },
              { id: 'routines', label: 'Routines', count: routines.length },
              { id: 'calendar', label: 'Calendar' },
              { id: 'templates', label: 'Templates' },
            ]}
          />

          <button
            type="button"
            onClick={() => {
              setSubTab('habits');
              if (showForm && !editingHabit) {
                setShowForm(false);
              } else {
                resetHabitForm();
                setShowForm(true);
              }
            }}
            className={`${btnPrimary} shrink-0`}
          >
            <Plus className="w-4 h-4" />
            <span>New Habit</span>
          </button>
        </div>

        {subTab === 'habits' && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2.5 border-t border-zinc-200/70 dark:border-white/[0.07]">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search habits by name or category..."
                aria-label="Filter habits"
                className={`${inputClass} pl-9`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'paused' | 'archived')
              }
              aria-label="Filter habits by status"
              className={`${selectClass} sm:w-44`}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        )}
      </Surface>

      {/* Create / Edit Habit Form */}
      {showForm && subTab === 'habits' && (
        <Surface className="p-5">
          <form onSubmit={handleSubmitHabit} className="space-y-4">
            <SectionHeader
              title={editingHabit ? 'Edit Habit' : 'Create Habit'}
              description="Private by default unless shared with friends or public."
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Habit Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Solve DSA problems"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Mode
                </label>
                <select
                  value={habitMode}
                  onChange={(e) => setHabitMode(e.target.value as HabitMode)}
                  className={`${selectClass} w-full`}
                >
                  <option value="build">Build habit (reach target)</option>
                  <option value="reduce">Reduce / avoid (stay under limit)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Category
                </label>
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
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Schedule
                </label>
                <select
                  value={scheduleType}
                  onChange={(e) => setScheduleType(e.target.value as HabitScheduleType)}
                  className={`${selectClass} w-full`}
                >
                  <option value="daily">Daily</option>
                  <option value="selected_days">Selected days of week</option>
                  <option value="flexible_weekly">Flexible weekly target</option>
                  <option value="weekly">Once weekly</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Privacy
                </label>
                <select
                  value={privacy}
                  onChange={(e) => setPrivacy(e.target.value as PrivacyLevel)}
                  className={`${selectClass} w-full`}
                >
                  <option value="private">Private (only me)</option>
                  <option value="friends">Friends only</option>
                  <option value="public">Public</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Daily Target
                </label>
                <input
                  type="number"
                  min={1}
                  value={targetValue}
                  onChange={(e) => setTargetValue(Number(e.target.value))}
                  className={`${inputClass} tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Unit
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className={`${selectClass} w-full`}
                >
                  {MEASUREMENT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Minimum for Partial Credit
                </label>
                <input
                  type="number"
                  min={0}
                  max={targetValue}
                  value={minCompletion}
                  onChange={(e) => setMinCompletion(Number(e.target.value))}
                  className={`${inputClass} tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as HabitDifficulty)}
                  className={`${selectClass} w-full`}
                >
                  <option value="easy">Easy (15 XP)</option>
                  <option value="medium">Medium (25 XP)</option>
                  <option value="hard">Hard (35 XP)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Priority Level
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className={`${selectClass} w-full`}
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Reminder Time (optional)
                </label>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  End Date (optional)
                </label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Stack After Habit (optional)
                </label>
                <select
                  value={stackedAfterId}
                  onChange={(e) => setStackedAfterId(e.target.value)}
                  className={`${selectClass} w-full`}
                >
                  <option value="">No cue attached</option>
                  {habits
                    .filter((h) => !editingHabit || h.id !== editingHabit.id)
                    .map((h) => (
                      <option key={h.id} value={h.id}>
                        After: {h.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {scheduleType === 'selected_days' && (
              <div className="flex flex-wrap gap-2">
                {DAY_NAMES.map((day, idx) => {
                  const active = selectedDays.includes(idx);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setSelectedDays((prev) =>
                          prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
                        )
                      }
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-zinc-200 dark:border-white/[0.1] text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            )}

            {scheduleType === 'flexible_weekly' && (
              <div className="max-w-xs">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Times per week target
                </label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={weeklyTarget}
                  onChange={(e) => setWeeklyTarget(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200/70 dark:border-white/[0.07]">
              <button
                type="button"
                onClick={() => {
                  resetHabitForm();
                  setShowForm(false);
                }}
                className={btnSecondary}
              >
                Cancel
              </button>
              <button type="submit" className={btnPrimary}>
                {editingHabit ? 'Update Habit' : 'Save Habit'}
              </button>
            </div>
          </form>
        </Surface>
      )}

      {/* Sub-Tab: Habits List */}
      {subTab === 'habits' && (
        <Surface className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] overflow-hidden">
          {visibleHabits.length === 0 ? (
            <EmptyState
              icon={Repeat}
              title={habits.length === 0 ? 'No habits yet' : 'No matching habits'}
              description={
                habits.length === 0
                  ? 'Start with a verified student template or create a custom measurable habit.'
                  : 'Try clearing your search or status filter.'
              }
              action={
                <button
                  type="button"
                  onClick={() => setSubTab('templates')}
                  className={btnPrimary}
                >
                  Browse Templates
                </button>
              }
            />
          ) : (
            visibleHabits.map((habit) => {
              const cueHabit = habit.stackedAfterId
                ? habits.find((h) => h.id === habit.stackedAfterId)
                : undefined;
              const streak = habit.currentStreak || 0;
              return (
                <div
                  key={habit.id}
                  className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                        {habit.title}
                      </p>
                      {habit.priority === 'high' && (
                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          High priority
                        </span>
                      )}
                      {habit.status !== 'active' && (
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 capitalize">
                          ({habit.status})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums flex flex-wrap items-center gap-x-1.5">
                      <span className="capitalize">{habit.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {habit.habitMode === 'reduce' ? 'Limit ≤ ' : 'Target '}
                        {habit.targetValue} {habit.unit}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{habit.scheduleType.replace('_', ' ')}</span>
                      {habit.reminderTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{habit.reminderTime}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{habit.privacy}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-medium ${
                          streak >= 7
                            ? 'text-amber-600 dark:text-amber-400'
                            : streak >= 3
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        <Flame className="w-3 h-3" />
                        {streak}d current · {habit.bestStreak || 0}d best
                      </span>
                    </p>
                    {cueHabit && (
                      <p className="text-xs text-blue-600 dark:text-blue-400">
                        Cue: After {cueHabit.title}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {streak >= 7 && onShareStreakCard && (
                      <button
                        type="button"
                        onClick={() => onShareStreakCard(habit)}
                        title="Share streak achievement card"
                        className={`${btnSecondary} min-h-[34px] px-2.5 text-xs`}
                      >
                        <Share2 className="w-3 h-3 text-amber-500" />
                        <span>Share Streak</span>
                      </button>
                    )}
                    <a
                      href={buildGoogleCalendarUrl(
                        `[Habit] ${habit.title}`,
                        habit.startDate || today,
                        habit.reminderTime,
                        `Daily goal: ${habit.targetValue} ${habit.unit}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Add reminder to Google Calendar"
                      className={`${btnSecondary} min-h-[34px] px-2.5 text-xs`}
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>GCal</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => startEditHabit(habit)}
                      aria-label={`Edit ${habit.title}`}
                      title="Edit habit"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-blue-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {habit.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => onUpdateHabitStatus(habit.id, 'paused')}
                        className={`${btnSecondary} min-h-[34px] px-3 text-xs shrink-0`}
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUpdateHabitStatus(habit.id, 'active')}
                        className={`${btnSecondary} min-h-[34px] px-3 text-xs shrink-0`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Resume</span>
                      </button>
                    )}
                    {habit.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => onUpdateHabitStatus(habit.id, 'archived')}
                        aria-label={`Archive ${habit.title}`}
                        title="Archive habit"
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'habit', item: habit })}
                      aria-label={`Delete ${habit.title}`}
                      title="Delete habit"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </Surface>
      )}

      {/* Sub-Tab: Routines */}
      {subTab === 'routines' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Surface className="lg:col-span-5 p-5">
            <form onSubmit={handleSubmitRoutine} className="space-y-4">
              <SectionHeader
                title={editingRoutine ? 'Edit Routine' : 'Create Routine'}
                description="Group habits into an ordered sequence to check off together."
                right={
                  editingRoutine ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRoutine(null);
                        setRoutineTitle('');
                        setRoutineHabitIds([]);
                      }}
                      className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                    >
                      Cancel edit
                    </button>
                  ) : undefined
                }
              />

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Routine Name
                </label>
                <input
                  type="text"
                  required
                  value={routineTitle}
                  onChange={(e) => setRoutineTitle(e.target.value)}
                  placeholder="e.g., Morning Study Sequence"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Reminder Time
                </label>
                <input
                  type="time"
                  value={routineReminder}
                  onChange={(e) => setRoutineReminder(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                  Select Active Habits in Order
                </label>
                <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] border border-zinc-200 dark:border-white/[0.08] rounded-lg max-h-52 overflow-y-auto bg-zinc-50/50 dark:bg-[#0D1016]">
                  {habits
                    .filter((h) => h.status === 'active')
                    .map((h) => {
                      const checked = routineHabitIds.includes(h.id);
                      return (
                        <label
                          key={h.id}
                          className="flex items-center gap-2.5 px-3 py-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setRoutineHabitIds((prev) =>
                                prev.includes(h.id) ? prev.filter((x) => x !== h.id) : [...prev, h.id]
                              )
                            }
                            className="w-4 h-4 accent-blue-600"
                          />
                          <span>{h.title}</span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <button
                type="submit"
                disabled={!routineTitle.trim() || routineHabitIds.length === 0}
                className={`${btnPrimary} w-full`}
              >
                {editingRoutine ? 'Update Routine' : 'Save Routine'}
              </button>
            </form>
          </Surface>

          <div className="lg:col-span-7 space-y-4">
            {routines.length === 0 ? (
              <Surface>
                <EmptyState
                  icon={ListChecks}
                  title="No routines built yet"
                  description="Select active habits on the left to chain morning or evening workflows together."
                />
              </Surface>
            ) : (
              routines.map((routine) => (
                <Surface key={routine.id} className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/70 dark:border-white/[0.07] pb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                        {routine.title}
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                        {routine.habitIds.length} steps · Reminder {routine.reminderTime || 'off'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoutine(routine);
                          setRoutineTitle(routine.title);
                          setRoutineHabitIds(routine.habitIds);
                          setRoutineReminder(routine.reminderTime || '07:30');
                        }}
                        aria-label={`Edit ${routine.title}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-blue-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'routine', item: routine })}
                        aria-label={`Delete ${routine.title}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunRoutine(routine)}
                        className={`${btnPrimary} min-h-[36px] px-3.5 text-xs`}
                      >
                        Complete Routine
                      </button>
                    </div>
                  </div>
                  <ol className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                    {routine.habitIds.map((hid, idx) => {
                      const h = habits.find((item) => item.id === hid);
                      return (
                        <li
                          key={`${routine.id}-${hid}`}
                          className="flex items-center justify-between text-xs py-2.5"
                        >
                          <span className="font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                            <span className="font-mono text-zinc-400 mr-2">0{idx + 1}.</span>
                            {h ? h.title : 'Removed habit'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveRoutineStep(routine, idx, -1)}
                              aria-label="Move step up"
                              className="w-7 h-7 rounded flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveRoutineStep(routine, idx, 1)}
                              aria-label="Move step down"
                              className="w-7 h-7 rounded flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </Surface>
              ))
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab: Calendar Matrix */}
      {subTab === 'calendar' && (
        <Surface className="p-5 overflow-x-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">
                {calLength}-Day Consistency &amp; Recovery Calendar
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                C = Completed · P = Partial · R = Rest · M = Missed · Range rate: {rangeRate}% (
                {rangeCompleted} done / {rangeMissed} missed)
              </p>
            </div>
            <SegmentedTabs
              ariaLabel="Calendar range"
              value={calRange}
              onChange={setCalRange}
              items={[
                { id: '14', label: '14 Days' },
                { id: '30', label: '30 Days' },
              ]}
            />
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-white/[0.08]">
                <th className="text-left py-2.5 pr-4 font-medium text-zinc-600 dark:text-zinc-400 sticky left-0 bg-white dark:bg-[#11141B]">
                  Habit
                </th>
                {calDays.map((dk) => (
                  <th
                    key={dk}
                    className="text-center py-2.5 px-1 font-mono text-[10px] text-zinc-500 tabular-nums"
                  >
                    {dk.slice(5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              {habits.map((h) => (
                <tr key={h.id}>
                  <td className="py-3 pr-4 font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap sticky left-0 bg-white dark:bg-[#11141B]">
                    {h.title}
                  </td>
                  {calDays.map((dk) => {
                    const rec = checkins.find((c) => c.habitId === h.id && c.dateKey === dk);
                    const cellClass =
                      rec?.status === 'completed'
                        ? 'bg-emerald-600 text-white'
                        : rec?.status === 'partial'
                        ? 'bg-amber-500 text-white'
                        : rec?.status === 'rest'
                        ? 'bg-zinc-300 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200'
                        : rec?.status === 'missed'
                        ? 'bg-rose-600 text-white'
                        : 'bg-zinc-100 dark:bg-[#171B24] text-zinc-400 hover:bg-zinc-200 dark:hover:bg-white/[0.08]';
                    const label =
                      rec?.status === 'completed'
                        ? 'C'
                        : rec?.status === 'partial'
                        ? 'P'
                        : rec?.status === 'rest'
                        ? 'R'
                        : rec?.status === 'missed'
                        ? 'M'
                        : '·';
                    return (
                      <td key={dk} className="py-2.5 px-0.5 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setRecoverValue(String(rec?.value ?? h.targetValue));
                            setInspectCell({ habit: h, dateKey: dk, record: rec });
                          }}
                          title={`${dk}: ${rec?.status || 'no log'} (click to inspect / recover)`}
                          className={`inline-flex items-center justify-center w-6 h-6 rounded text-[10px] font-mono font-medium transition-opacity hover:opacity-85 ${cellClass}`}
                        >
                          {label}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Surface>
      )}

      {/* Sub-Tab: Habit Templates */}
      {subTab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {HABIT_TEMPLATES.map((tpl) => (
            <Surface key={tpl.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums capitalize">
                  {tpl.category} · {tpl.targetValue} {tpl.unit} · {tpl.difficulty}
                </p>
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {tpl.title}
                </h4>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {tpl.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={btnSecondary}
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Use Template</span>
              </button>
            </Surface>
          ))}
        </div>
      )}

      {/* Inspection & Recovery Modal */}
      {inspectCell && (
        <ModalShell
          title={inspectCell.habit.title}
          subtitle={inspectCell.dateKey}
          onClose={() => setInspectCell(null)}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            <p className="text-zinc-600 dark:text-zinc-300">
              Current record:{' '}
              <strong className="capitalize text-zinc-950 dark:text-white">
                {inspectCell.record
                  ? `${inspectCell.record.status} (${inspectCell.record.value} ${inspectCell.habit.unit})`
                  : 'Not logged'}
              </strong>
            </p>

            <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#0D1016] border border-zinc-200 dark:border-white/[0.08] space-y-2.5">
              <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                Recover Missed Day or Edit Entry
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={recoverValue}
                  onChange={(e) => setRecoverValue(e.target.value)}
                  className={`${inputClass} w-24 h-9`}
                />
                <span className="text-zinc-500">{inspectCell.habit.unit}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await onLogHabit(
                      inspectCell.habit,
                      Math.max(0, Number(recoverValue || 0)),
                      inspectCell.dateKey,
                      false
                    );
                    setInspectCell(null);
                  }}
                  className={`${btnPrimary} min-h-[36px] px-3 text-xs ml-auto`}
                >
                  Save Log
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onLogHabit(inspectCell.habit, 0, inspectCell.dateKey, true);
                    setInspectCell(null);
                  }}
                  className={`${btnSecondary} min-h-[36px] px-3 text-xs`}
                >
                  Rest Day
                </button>
              </div>
            </div>

            {inspectCell.record?.editHistory && inspectCell.record.editHistory.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                  Check-In Edit Audit Trail
                </p>
                <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.07] max-h-36 overflow-y-auto">
                  {inspectCell.record.editHistory.map((ed, idx) => (
                    <div key={idx} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="tabular-nums">
                        {ed.prevValue} ({ed.prevStatus}) → {ed.newValue} ({ed.newStatus})
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        {ed.editedAt.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ModalShell>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <ConfirmModal
          title={deleteTarget.kind === 'habit' ? 'Delete habit' : 'Delete routine'}
          message={`Delete "${deleteTarget.item.title}" permanently? Past logs cannot be undone.`}
          confirmLabel={deleteTarget.kind === 'habit' ? 'Delete Habit' : 'Delete Routine'}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            const target = deleteTarget;
            setDeleteTarget(null);
            if (target.kind === 'habit') {
              await onDeleteHabit(target.item.id);
            } else {
              await onDeleteRoutine(target.item.id);
            }
          }}
        />
      )}
    </div>
  );
};
