import React, { useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  Flame,
  History,
  Pause,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  X,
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

  // Routine Form & Edit state
  const [editingRoutine, setEditingRoutine] = useState<RoutineItem | null>(null);
  const [routineTitle, setRoutineTitle] = useState('');
  const [routineHabitIds, setRoutineHabitIds] = useState<string[]>([]);
  const [routineReminder, setRoutineReminder] = useState('07:30');

  // Calendar range & inspection modal
  const [calRange, setCalRange] = useState<14 | 30>(14);
  const [inspectCell, setInspectCell] = useState<{
    habit: HabitItem;
    dateKey: string;
    record?: CheckInRecord;
  } | null>(null);
  const [recoverValue, setRecoverValue] = useState('');

  const calDays = Array.from({ length: calRange }, (_, idx) =>
    shiftDateKey(today, idx - (calRange - 1))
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

  // Monthly / range summary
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
      {/* Clean Two-Row Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl overflow-x-auto no-scrollbar min-w-0">
            {(
              [
                { id: 'habits', label: `Habits (${habits.length})` },
                { id: 'routines', label: `Routines (${routines.length})` },
                { id: 'calendar', label: 'Calendar' },
                { id: 'templates', label: 'Templates' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                  subTab === tab.id
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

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
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Habit
          </button>
        </div>

        {subTab === 'habits' && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2.5 border-t border-zinc-100 dark:border-zinc-800">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search habits by name or category..."
                aria-label="Filter habits"
                className="w-full pl-9 pr-3 py-2 min-h-[38px] text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'paused' | 'archived')
              }
              aria-label="Filter habits by status"
              className="px-3 py-2 min-h-[38px] sm:w-44 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        )}
      </div>

      {/* Create / Edit Habit Form */}
      {showForm && subTab === 'habits' && (
        <form
          onSubmit={handleSubmitHabit}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              {editingHabit ? 'Edit Habit' : 'Create Habit'}
            </h3>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Private by default</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Habit Title
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Solve DSA problems"
                className="w-full px-3.5 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Mode
              </label>
              <select
                value={habitMode}
                onChange={(e) => setHabitMode(e.target.value as HabitMode)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="build">Build habit (reach target)</option>
                <option value="reduce">Reduce / avoid (stay under limit)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white capitalize"
              >
                {STUDENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Schedule
              </label>
              <select
                value={scheduleType}
                onChange={(e) => setScheduleType(e.target.value as HabitScheduleType)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="daily">Daily</option>
                <option value="selected_days">Selected days of week</option>
                <option value="flexible_weekly">Flexible weekly target</option>
                <option value="weekly">Once weekly</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Privacy
              </label>
              <select
                value={privacy}
                onChange={(e) => setPrivacy(e.target.value as PrivacyLevel)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="private">Private (only me)</option>
                <option value="friends">Friends only</option>
                <option value="public">Public</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Daily Target
              </label>
              <input
                type="number"
                min={1}
                value={targetValue}
                onChange={(e) => setTargetValue(Number(e.target.value))}
                className="w-full px-3.5 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Unit
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                {MEASUREMENT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Minimum for Partial Credit
              </label>
              <input
                type="number"
                min={0}
                max={targetValue}
                value={minCompletion}
                onChange={(e) => setMinCompletion(Number(e.target.value))}
                className="w-full px-3.5 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as HabitDifficulty)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="easy">Easy (15 XP)</option>
                <option value="medium">Medium (25 XP)</option>
                <option value="hard">Hard (35 XP)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Priority Level
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Reminder Time (optional)
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                End Date (optional)
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Stack After Habit (optional)
              </label>
              <select
                value={stackedAfterId}
                onChange={(e) => setStackedAfterId(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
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
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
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
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Times per week target
              </label>
              <input
                type="number"
                min={1}
                max={7}
                value={weeklyTarget}
                onChange={(e) => setWeeklyTarget(Number(e.target.value))}
                className="w-full px-3.5 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                resetHabitForm();
                setShowForm(false);
              }}
              className="px-4 py-2 text-xs font-medium rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            >
              {editingHabit ? 'Update Habit' : 'Save Habit'}
            </button>
          </div>
        </form>
      )}

      {/* Sub-Tab: Habits List */}
      {subTab === 'habits' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800">
          {visibleHabits.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {habits.length === 0
                  ? 'No habits created yet. Pick a template or create your own habit.'
                  : 'No habits match your current filter.'}
              </p>
              <button
                type="button"
                onClick={() => setSubTab('templates')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                Browse Habit Templates
              </button>
            </div>
          ) : (
            visibleHabits.map((habit) => {
              const cueHabit = habit.stackedAfterId
                ? habits.find((h) => h.id === habit.stackedAfterId)
                : undefined;
              return (
                <div
                  key={habit.id}
                  className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                        {habit.title}
                      </p>
                      {habit.priority === 'high' && (
                        <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          High priority
                        </span>
                      )}
                      {habit.status !== 'active' && (
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400 capitalize">
                          ({habit.status})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      <span className="capitalize">{habit.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {habit.habitMode === 'reduce' ? 'Limit ≤ ' : 'Target '}
                        {habit.targetValue} {habit.unit}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{habit.scheduleType.replace('_', ' ')}</span>
                      {habit.reminderTime && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono">{habit.reminderTime}</span>
                        </>
                      )}
                      <span aria-hidden="true"> · </span>
                      <span className="capitalize">{habit.privacy}</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[11px] font-bold ${
                          (habit.currentStreak || 0) >= 7
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                            : (habit.currentStreak || 0) >= 3
                            ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-300'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <Flame
                          className={`w-3 h-3 ${
                            (habit.currentStreak || 0) >= 7
                              ? 'text-amber-500'
                              : (habit.currentStreak || 0) >= 3
                              ? 'text-orange-500'
                              : 'text-zinc-400'
                          }`}
                        />
                        {habit.currentStreak || 0}d current / {habit.bestStreak || 0}d best
                      </span>
                    </p>
                    {cueHabit && (
                      <p className="text-xs text-blue-600 dark:text-blue-400">
                        Cue: After {cueHabit.title}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(habit.currentStreak || 0) >= 7 && onShareStreakCard && (
                      <button
                        type="button"
                        onClick={() => onShareStreakCard(habit)}
                        title="Share streak achievement card"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/40 whitespace-nowrap"
                      >
                        <Share2 className="w-3 h-3" />
                        Share Streak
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3 h-3" />
                      GCal
                    </a>
                    <button
                      type="button"
                      onClick={() => startEditHabit(habit)}
                      aria-label={`Edit ${habit.title}`}
                      title="Edit habit"
                      className="p-2 text-zinc-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {habit.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => onUpdateHabitStatus(habit.id, 'paused')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUpdateHabitStatus(habit.id, 'active')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Resume
                      </button>
                    )}
                    {habit.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => onUpdateHabitStatus(habit.id, 'archived')}
                        aria-label={`Archive ${habit.title}`}
                        title="Archive habit"
                        className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteHabit(habit.id)}
                      aria-label={`Delete ${habit.title}`}
                      title="Delete habit"
                      className="p-2 text-zinc-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Sub-Tab: Routines */}
      {subTab === 'routines' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSubmitRoutine}
            className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                  {editingRoutine ? 'Edit Routine' : 'Create Routine'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Group habits into an ordered sequence to check off together.
                </p>
              </div>
              {editingRoutine && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRoutine(null);
                    setRoutineTitle('');
                    setRoutineHabitIds([]);
                  }}
                  className="text-xs text-zinc-500 hover:text-zinc-900"
                >
                  Cancel edit
                </button>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Routine Name
              </label>
              <input
                type="text"
                required
                value={routineTitle}
                onChange={(e) => setRoutineTitle(e.target.value)}
                placeholder="e.g., Morning Study Sequence"
                className="w-full px-3.5 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Reminder Time
              </label>
              <input
                type="time"
                value={routineReminder}
                onChange={(e) => setRoutineReminder(e.target.value)}
                className="w-full px-3.5 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                Select Active Habits in Order
              </label>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg max-h-52 overflow-y-auto">
                {habits
                  .filter((h) => h.status === 'active')
                  .map((h) => {
                    const checked = routineHabitIds.includes(h.id);
                    return (
                      <label
                        key={h.id}
                        className="flex items-center gap-2.5 px-3 py-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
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
              className="w-full py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {editingRoutine ? 'Update Routine' : 'Save Routine'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {routines.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500">
                No routines yet. Select habits on the left to build your sequence.
              </div>
            ) : (
              routines.map((routine) => (
                <div
                  key={routine.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                    <div>
                      <h4 className="text-base font-bold text-zinc-950 dark:text-white">
                        {routine.title}
                      </h4>
                      <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
                        {routine.habitIds.length} steps · Reminder {routine.reminderTime || 'off'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoutine(routine);
                          setRoutineTitle(routine.title);
                          setRoutineHabitIds(routine.habitIds);
                          setRoutineReminder(routine.reminderTime || '07:30');
                        }}
                        aria-label={`Edit ${routine.title}`}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoutine(routine.id)}
                        aria-label={`Delete ${routine.title}`}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunRoutine(routine)}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 whitespace-nowrap"
                      >
                        Complete Routine
                      </button>
                    </div>
                  </div>
                  <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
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
                              className="p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveRoutineStep(routine, idx, 1)}
                              aria-label="Move step down"
                              className="p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab: 14-Day / 30-Day Monthly Calendar & Edit/Recovery */}
      {subTab === 'calendar' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 overflow-x-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                {calRange}-Day Consistency &amp; Recovery Calendar
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                C = Completed · P = Partial · R = Rest · M = Missed · Range rate: {rangeRate}% (
                {rangeCompleted} done / {rangeMissed} missed)
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
              {([14, 30] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCalRange(r)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    calRange === r
                      ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {r} Days
                </button>
              ))}
            </div>
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="text-left py-2.5 pr-4 font-semibold text-zinc-600 dark:text-zinc-400 sticky left-0 bg-white dark:bg-zinc-900">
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
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {habits.map((h) => (
                <tr key={h.id}>
                  <td className="py-3 pr-4 font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap sticky left-0 bg-white dark:bg-zinc-900">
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
                        ? 'bg-red-500 text-white'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700';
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
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-[10px] font-mono font-medium transition-opacity hover:opacity-85 ${cellClass}`}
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
        </div>
      )}

      {/* Sub-Tab: Habit Templates */}
      {subTab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {HABIT_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums capitalize">
                  {tpl.category} · {tpl.targetValue} {tpl.unit} · {tpl.difficulty}
                </p>
                <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                  {tpl.title}
                </h4>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {tpl.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Use Template
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Check-in Inspection, Edit History & Missed-Day Recovery Modal */}
      {inspectCell && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                  <History className="w-4 h-4 text-blue-600" />
                  {inspectCell.habit.title}
                </h3>
                <p className="text-xs text-zinc-500 font-mono">{inspectCell.dateKey}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectCell(null)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-zinc-600 dark:text-zinc-300">
                Current record:{' '}
                <strong className="capitalize text-zinc-950 dark:text-white">
                  {inspectCell.record
                    ? `${inspectCell.record.status} (${inspectCell.record.value} ${inspectCell.habit.unit})`
                    : 'Not logged'}
                </strong>
              </p>

              {/* Recover / Edit Value */}
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 space-y-2">
                <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                  Recover Missed Day or Edit Entry
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={recoverValue}
                    onChange={(e) => setRecoverValue(e.target.value)}
                    className="w-24 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white tabular-nums"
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
                    className="ml-auto px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                  >
                    Save Log
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onLogHabit(inspectCell.habit, 0, inspectCell.dateKey, true);
                      setInspectCell(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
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
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-36 overflow-y-auto">
                    {inspectCell.record.editHistory.map((ed, idx) => (
                      <div key={idx} className="py-1.5 flex items-center justify-between gap-2">
                        <span>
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
          </div>
        </div>
      )}
    </div>
  );
};
