import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  CalendarPlus,
  Check,
  CheckSquare,
  ChevronLeft,
  Download,
  ExternalLink,
  Flag,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import { STUDENT_CATEGORIES } from '../lib/catalog';
import { isTaskOverdue, shiftDateKey, todayDateKey } from '../engines/trackingEngine';
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  generateScheduleIcs,
  getDayLabel,
  parseIcsTimetable,
} from '../services/calendarService';
import { SubtaskItem, TaskItem, TaskPriority, TimetableSlot } from '../types/platform';
import {
  AnimatedSwitch,
  ConfirmModal,
  EmptyState,
  ModalShell,
  SegmentedTabs,
  Surface,
  btnDanger,
  btnFabPlus,
  btnPrimary,
  btnSecondary,
  inputClass,
  selectClass,
  textareaClass,
} from './ui/Primitives';
import { AnimatedCheckRing, useCelebration } from './ui/RewardAnimations';

type TaskFilter = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';

interface TasksViewProps {
  tasks: TaskItem[];
  timetableSlots?: TimetableSlot[];
  aiConsentGranted?: boolean;
  onCreateTask: (payload: {
    title: string;
    description: string;
    dueDate: string;
    dueTime: string;
    priority: TaskPriority;
    category: string;
    subtasks: SubtaskItem[];
    reminderEnabled: boolean;
  }) => Promise<void>;
  onUpdateTask: (task: TaskItem, updates: Partial<TaskItem>) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onSaveTimetable?: (slots: TimetableSlot[]) => Promise<void>;
  onToggleAiConsent?: (next: boolean) => Promise<void>;
  onStartFocus?: (task: TaskItem) => void;
  onBalanceOverload?: (tasksToMove: TaskItem[]) => Promise<void>;
  onGenerateAiSubtasks?: (payload: {
    taskTitle: string;
    notes: string;
    category: string;
  }) => Promise<string[]>;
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

function priorityIndicator(priority: TaskPriority): { dot: string; text: string } {
  if (priority === 'high') {
    return { dot: 'bg-red-500', text: 'text-red-600 dark:text-red-400' };
  }
  if (priority === 'medium') {
    return { dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' };
  }
  return { dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' };
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  timetableSlots = [],
  aiConsentGranted = false,
  onCreateTask,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
  onSaveTimetable,
  onToggleAiConsent,
  onStartFocus,
  onBalanceOverload,
  onGenerateAiSubtasks,
}) => {
  const { triggerBurst } = useCelebration();
  const today = todayDateKey();
  const [filter, setFilter] = useState<TaskFilter>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [balancing, setBalancing] = useState(false);
  const [aiSplitting, setAiSplitting] = useState(false);
  const [aiSplitErr, setAiSplitErr] = useState('');

  // Weekly class timetable draft state
  const [classTitle, setClassTitle] = useState('');
  const [classDay, setClassDay] = useState(1);
  const [classStart, setClassStart] = useState('09:00');
  const [classEnd, setClassEnd] = useState('10:00');
  const [classRoom, setClassRoom] = useState('');
  const [calendarImportMsg, setCalendarImportMsg] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [dueTime, setDueTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [category, setCategory] = useState('study');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [subtaskDraft, setSubtaskDraft] = useState('');

  const openCreateModal = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setDueDate(today);
    setDueTime('');
    setPriority('high');
    setCategory('study');
    setReminderEnabled(true);
    setSubtasks([]);
    setSubtaskDraft('');
    setShowForm(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setDueDate(task.dueDate || '');
    setDueTime(task.dueTime || '');
    setPriority(task.priority);
    setCategory(task.category || 'study');
    setReminderEnabled(Boolean(task.reminderEnabled));
    setSubtasks(task.subtasks || []);
    setSubtaskDraft('');
    setSelectedTask(null);
    setShowForm(true);
  };

  const counts = useMemo(() => {
    let todayCount = 0;
    let upcomingCount = 0;
    let overdueCount = 0;
    let completedCount = 0;

    for (const t of tasks) {
      if (t.status === 'completed') {
        completedCount += 1;
      } else if (isTaskOverdue(t, today)) {
        overdueCount += 1;
      } else if (!t.dueDate || t.dueDate === today) {
        todayCount += 1;
      } else {
        upcomingCount += 1;
      }
    }

    return {
      all: tasks.filter((t) => t.status === 'pending').length,
      today: todayCount,
      upcoming: upcomingCount,
      overdue: overdueCount,
      completed: completedCount,
    };
  }, [tasks, today]);

  const filteredTasks = useMemo(() => {
    const prioRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
    const q = searchQuery.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (q && !t.title.toLowerCase().includes(q) && !(t.category || '').toLowerCase().includes(q)) {
          return false;
        }
        if (filter === 'completed') return t.status === 'completed';
        if (t.status === 'completed') return false;
        if (filter === 'all') return true;
        if (filter === 'overdue') return isTaskOverdue(t, today);
        if (filter === 'today') return !t.dueDate || t.dueDate === today;
        if (filter === 'upcoming') return Boolean(t.dueDate && t.dueDate > today);
        return true;
      })
      .sort((a, b) => {
        if (filter === 'completed') {
          return (b.completedAt || '').localeCompare(a.completedAt || '');
        }
        const dateCmp = (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
        if (dateCmp !== 0) return dateCmp;
        return prioRank[a.priority] - prioRank[b.priority];
      });
  }, [tasks, filter, today, searchQuery]);

  const activeSelectedTask = useMemo(
    () => (selectedTask ? tasks.find((t) => t.id === selectedTask.id) || null : null),
    [selectedTask, tasks]
  );

  const addSubtaskDraft = () => {
    const clean = subtaskDraft.trim();
    if (!clean || subtasks.length >= 20) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `st_${Date.now()}_${prev.length}`, title: clean.slice(0, 100), done: false },
    ]);
    setSubtaskDraft('');
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    setSaving(true);
    try {
      if (editingTask) {
        await onUpdateTask(editingTask, {
          title: cleanTitle.slice(0, 140),
          description: description.trim().slice(0, 1000),
          dueDate: dueDate || '',
          dueTime: dueTime || '',
          priority,
          category,
          subtasks,
          reminderEnabled,
        });
      } else {
        await onCreateTask({
          title: cleanTitle.slice(0, 140),
          description: description.trim().slice(0, 1000),
          dueDate: dueDate || '',
          dueTime: dueTime || '',
          priority,
          category,
          subtasks,
          reminderEnabled,
        });
      }
      setShowForm(false);
      setEditingTask(null);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSubtask = async (task: TaskItem, subtaskId: string) => {
    const nextSubs = (task.subtasks || []).map((st) =>
      st.id === subtaskId ? { ...st, done: !st.done } : st
    );
    await onUpdateTask(task, { subtasks: nextSubs });
  };

  const handleReschedule = async (task: TaskItem, nextDate: string) => {
    await onUpdateTask(task, { dueDate: nextDate });
  };

  const tabItems: { id: TaskFilter; label: string; count: number }[] = [
    { id: 'today', label: 'Today', count: counts.today },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'all', label: 'All Open', count: counts.all },
    ...(counts.overdue > 0 ? [{ id: 'overdue' as const, label: 'Overdue', count: counts.overdue }] : []),
    { id: 'completed', label: 'Done', count: counts.completed },
  ];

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
            Tasks
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums mt-0.5">
            {counts.all} open · {counts.completed} completed
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCalendarImportMsg('');
              setShowCalendarModal(true);
            }}
            className={`${btnSecondary} min-h-[40px] px-3 text-xs`}
          >
            <CalendarPlus className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <span className="hidden sm:inline">Calendar</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className={btnFabPlus}
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Adaptive Overload Balance Notice */}
      {counts.today + counts.overdue >= 4 &&
        (filter === 'today' || filter === 'overdue') &&
        onBalanceOverload && (
          <Surface className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-[#2563EB]/25 bg-[#EFF6FF]/60 dark:bg-[#2563EB]/10">
            <div className="text-xs text-[#111827] dark:text-[#F3F4F6]">
              <strong className="font-bold">Heavy workload detected:</strong>{' '}
              {counts.today + counts.overdue} tasks due or overdue today. Spread lower-priority items across lighter days.
            </div>
            <button
              type="button"
              disabled={balancing}
              onClick={async () => {
                setBalancing(true);
                try {
                  const candidateTasks = tasks.filter(
                    (t) => t.status === 'pending' && (!t.dueDate || t.dueDate <= today)
                  );
                  await onBalanceOverload(candidateTasks);
                  triggerBurst({ kind: 'action' });
                } finally {
                  setBalancing(false);
                }
              }}
              className="px-3 min-h-[34px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {balancing ? 'Balancing...' : 'Balance Load'}
            </button>
          </Surface>
        )}

      {/* Filter Toolbar: Animated Segmented Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedTabs<TaskFilter>
          ariaLabel="Filter tasks"
          layoutId="tasksTabIndicator"
          value={filter}
          onChange={setFilter}
          items={tabItems}
        />

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            className="w-full min-h-[38px] rounded-lg bg-white dark:bg-[#14171F] border border-[#E5E7EB] dark:border-white/[0.08] pl-9 pr-3 text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {/* Single Clean Hairline Surface List */}
      <Surface className="overflow-hidden">
        {filteredTasks.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title={
              searchQuery.trim()
                ? 'No matching tasks'
                : filter === 'completed'
                ? 'No completed tasks yet'
                : 'No tasks in this view'
            }
            description={
              searchQuery.trim()
                ? 'Try clearing your search filter or switching tabs.'
                : 'Add coursework deadlines, exam prep items, or reminders to keep your week structured.'
            }
            action={
              !searchQuery.trim() && filter !== 'overdue' ? (
                <button type="button" onClick={openCreateModal} className={btnPrimary}>
                  <Plus className="w-4 h-4" />
                  Add Task
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
            <AnimatePresence initial={false}>
              {filteredTasks.map((task) => {
                const overdue = isTaskOverdue(task, today);
                const done = task.status === 'completed';
                const subDone = (task.subtasks || []).filter((s) => s.done).length;
                const subTotal = (task.subtasks || []).length;
                const prio = priorityIndicator(task.priority);

                return (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFBFD] dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="-ml-2 shrink-0">
                        <AnimatedCheckRing
                          checked={done}
                          accent="emerald"
                          ariaLabel={done ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}
                          onClick={() => void onToggleTask(task)}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedTask(task)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p
                          className={`text-sm font-semibold truncate transition-colors ${
                            done
                              ? 'line-through text-[#9CA3AF] dark:text-[#6B7280]'
                              : 'text-[#111827] dark:text-[#F3F4F6]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                          <span className={overdue && !done ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
                            {overdue && !done
                              ? `Overdue · ${task.dueDate}`
                              : task.dueDate === today
                              ? `Today${task.dueTime ? ` · ${formatDueTime(task.dueTime)}` : ''}`
                              : task.dueDate
                              ? `${task.dueDate}${task.dueTime ? ` · ${formatDueTime(task.dueTime)}` : ''}`
                              : 'No due date'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 capitalize">
                            <span className={`w-1.5 h-1.5 rounded-full ${prio.dot}`} />
                            <span className={prio.text}>{task.priority}</span>
                          </span>
                          {task.category && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{task.category}</span>
                            </>
                          )}
                          {subTotal > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {subDone}/{subTotal} steps
                              </span>
                            </>
                          )}
                        </div>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!done && onStartFocus && (
                        <button
                          type="button"
                          onClick={() => onStartFocus(task)}
                          title="Start Focus Timer on this task"
                          aria-label={`Focus on ${task.title}`}
                          className="min-h-[30px] px-2.5 rounded-md border border-[#E5E7EB] dark:border-white/[0.1] bg-[#FAFBFD] dark:bg-[#1B1F2A] text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#2563EB] dark:hover:text-[#60A5FA] inline-flex items-center gap-1"
                        >
                          <Timer className="w-3.5 h-3.5" />
                          <span className="hidden md:inline">Focus</span>
                        </button>
                      )}
                      {!done && overdue && (
                        <button
                          type="button"
                          onClick={() => void handleReschedule(task, today)}
                          className="hidden sm:inline-flex min-h-[30px] px-2.5 rounded-md border border-[#E5E7EB] dark:border-white/[0.1] bg-[#FAFBFD] dark:bg-[#1B1F2A] text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#EFF6FF] items-center"
                        >
                          Move to Today
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </Surface>

      {/* TASK DETAILS MODAL */}
      <AnimatePresence>
        {activeSelectedTask && (
          <ModalShell
            title="Task Details"
            onClose={() => setSelectedTask(null)}
            headerIcon={
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                aria-label="Back"
                className="w-8 h-8 -ml-1 rounded-lg flex items-center justify-center text-[#6B7280] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            }
          >
            <div className="space-y-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  <span className="capitalize">{activeSelectedTask.category || 'study'}</span>
                  <span aria-hidden="true">·</span>
                  <span className={`capitalize font-semibold ${priorityIndicator(activeSelectedTask.priority).text}`}>
                    {activeSelectedTask.priority} priority
                  </span>
                </div>
                <h2 className="text-xl font-extrabold text-[#111827] dark:text-[#F3F4F6] leading-tight">
                  {activeSelectedTask.title}
                </h2>
                {activeSelectedTask.description && (
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] pt-1 leading-relaxed">
                    {activeSelectedTask.description}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] divide-y divide-[#E5E7EB] dark:divide-white/[0.07] overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                    <Calendar className="w-4 h-4" />
                    Due Date
                  </span>
                  <span className="font-semibold text-[#111827] dark:text-[#F3F4F6] tabular-nums">
                    {activeSelectedTask.dueDate === today
                      ? `Today${
                          activeSelectedTask.dueTime
                            ? ` · ${formatDueTime(activeSelectedTask.dueTime)}`
                            : ''
                        }`
                      : activeSelectedTask.dueDate
                      ? `${activeSelectedTask.dueDate}${
                          activeSelectedTask.dueTime
                            ? ` · ${formatDueTime(activeSelectedTask.dueTime)}`
                            : ''
                        }`
                      : 'Not set'}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                    <Flag className="w-4 h-4" />
                    Priority
                  </span>
                  <span className={`font-semibold capitalize ${priorityIndicator(activeSelectedTask.priority).text}`}>
                    {activeSelectedTask.priority}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                    <Bell className="w-4 h-4" />
                    Reminder
                  </span>
                  <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    {activeSelectedTask.reminderEnabled ? '1 hour before' : 'Off'}
                  </span>
                </div>
              </div>

              {activeSelectedTask.subtasks && activeSelectedTask.subtasks.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">Subtasks</p>
                  <div className="rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
                    {activeSelectedTask.subtasks.map((st) => (
                      <motion.button
                        key={st.id}
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={() => void handleToggleSubtask(activeSelectedTask, st.id)}
                        className="w-full min-h-[42px] px-3.5 py-2 flex items-center gap-2.5 text-left text-sm"
                      >
                        <motion.span
                          animate={st.done ? { scale: [1, 1.25, 1] } : { scale: 1 }}
                          transition={{ duration: 0.22 }}
                          className={`w-4.5 h-4.5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                            st.done
                              ? 'bg-[#059669] border-[#059669] text-white'
                              : 'border-[#D1D5DB] dark:border-white/25'
                          }`}
                        >
                          {st.done && <Check className="w-3 h-3 stroke-[3]" />}
                        </motion.span>
                        <span
                          className={
                            st.done
                              ? 'line-through text-[#9CA3AF]'
                              : 'text-[#111827] dark:text-[#F3F4F6]'
                          }
                        >
                          {st.title}
                        </span>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              {activeSelectedTask.status === 'pending' && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                    Quick Reschedule
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleReschedule(activeSelectedTask, today)}
                      className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleReschedule(activeSelectedTask, shiftDateKey(today, 1))
                      }
                      className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                    >
                      Tomorrow
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleReschedule(activeSelectedTask, shiftDateKey(today, 7))
                      }
                      className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                    >
                      Next Week
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={async () => {
                    await onToggleTask(activeSelectedTask);
                    setSelectedTask(null);
                  }}
                  className={`${btnPrimary} w-full`}
                >
                  <Check className="w-4 h-4" />
                  {activeSelectedTask.status === 'completed' ? 'Reopen Task' : 'Mark Complete'}
                </motion.button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(activeSelectedTask)}
                    className={`${btnSecondary} w-full`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeSelectedTask.id;
                      setSelectedTask(null);
                      setConfirmDeleteId(id);
                    }}
                    className={`${btnDanger} w-full`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {onStartFocus && activeSelectedTask.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeSelectedTask;
                        setSelectedTask(null);
                        onStartFocus(target);
                      }}
                      className={`${btnSecondary} w-full text-xs`}
                    >
                      <Timer className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                      Start Focus
                    </button>
                  )}
                  <a
                    href={buildGoogleCalendarUrl(activeSelectedTask)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${btnSecondary} w-full text-xs ${
                      !(onStartFocus && activeSelectedTask.status === 'pending') ? 'col-span-2' : ''
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" />
                    Google Calendar
                  </a>
                </div>
              </div>
            </div>
          </ModalShell>
        )}
      </AnimatePresence>

      {/* ADD / EDIT TASK MODAL */}
      <AnimatePresence>
        {showForm && (
          <ModalShell
            title={editingTask ? 'Edit Task' : 'New Task'}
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
            <form onSubmit={(e) => void handleSaveTask(e)} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Task Title <span className="text-red-500">*</span>
                </span>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="What needs to get done?"
                  className={inputClass}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Due Date
                  </span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={inputClass}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Due Time (optional)
                  </span>
                  <input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Priority
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as TaskPriority[]).map((p) => {
                    const active = priority === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`min-h-[40px] rounded-lg border text-xs font-semibold capitalize transition-colors ${
                          active
                            ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA]'
                            : 'border-[#E5E7EB] dark:border-white/[0.1] bg-white dark:bg-[#0F1218] text-[#6B7280] dark:text-[#9CA3AF]'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

                <div className="flex items-center justify-between rounded-lg border border-[#D1D5DB] dark:border-white/[0.12] px-3.5 min-h-[44px] self-end">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Reminder
                  </span>
                  <AnimatedSwitch
                    checked={reminderEnabled}
                    onChange={() => setReminderEnabled((prev) => !prev)}
                    ariaLabel="Toggle task reminder"
                  />
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Notes (optional)
                </span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key details, chapters, or submission notes..."
                  className={textareaClass}
                />
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Subtasks (optional)
                  </span>
                  {onGenerateAiSubtasks && (
                    <button
                      type="button"
                      disabled={aiSplitting || !title.trim()}
                      onClick={async () => {
                        setAiSplitErr('');
                        if (!aiConsentGranted) {
                          if (onToggleAiConsent) {
                            await onToggleAiConsent(true);
                          } else {
                            setAiSplitErr('Enable AI Study Coach in Settings or Progress first.');
                            return;
                          }
                        }
                        setAiSplitting(true);
                        try {
                          const steps = await onGenerateAiSubtasks({
                            taskTitle: title.trim(),
                            notes: description.trim(),
                            category,
                          });
                          if (steps.length > 0) {
                            setSubtasks((prev) => [
                              ...prev,
                              ...steps.map((s, idx) => ({
                                id: `ai_${Date.now()}_${idx}`,
                                title: s,
                                done: false,
                              })),
                            ].slice(0, 20));
                            triggerBurst({ kind: 'action' });
                          }
                        } catch (err) {
                          setAiSplitErr(
                            err instanceof Error ? err.message : 'Unable to break down task.'
                          );
                        } finally {
                          setAiSplitting(false);
                        }
                      }}
                      className="text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 disabled:opacity-45"
                    >
                      <Sparkles className="w-3 h-3" />
                      {aiSplitting ? 'Breaking down...' : 'AI Split Steps'}
                    </button>
                  )}
                </div>
                {aiSplitErr && <p className="text-[11px] text-red-500">{aiSplitErr}</p>}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={subtaskDraft}
                    onChange={(e) => setSubtaskDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSubtaskDraft();
                      }
                    }}
                    placeholder="Add a step..."
                    className={inputClass}
                  />
                  <button type="button" onClick={addSubtaskDraft} className={btnSecondary}>
                    Add
                  </button>
                </div>
                {subtasks.length > 0 && (
                  <div className="space-y-1.5">
                    {subtasks.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-2 text-xs rounded-lg bg-[#F3F4F6] dark:bg-[#1B1F2A] px-3 py-2"
                      >
                        <span className="truncate text-[#111827] dark:text-[#F3F4F6]">{st.title}</span>
                        <button
                          type="button"
                          onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                          className="text-[#6B7280] hover:text-red-500"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button type="submit" disabled={saving} className={`${btnPrimary} w-full`}>
                {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Add Task'}
              </button>
            </form>
          </ModalShell>
        )}
      </AnimatePresence>

      {/* CALENDAR SYNC & CLASS TIMETABLE MODAL */}
      <AnimatePresence>
        {showCalendarModal && (
          <ModalShell
            title="Calendar & Timetable Sync"
            subtitle="Export tasks & classes (.ics) or manage your weekly class slots."
            onClose={() => setShowCalendarModal(false)}
          >
            <div className="space-y-5">
              {/* Export & Import .ics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const ics = generateScheduleIcs(tasks, timetableSlots);
                    downloadIcsFile(ics);
                    triggerBurst({ kind: 'action' });
                  }}
                  className={btnPrimary}
                >
                  <Download className="w-4 h-4" />
                  Export .ics Calendar
                </button>

                <label className={`${btnSecondary} cursor-pointer text-center`}>
                  <Upload className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>Import .ics Timetable</span>
                  <input
                    type="file"
                    accept=".ics,text/calendar"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !onSaveTimetable) return;
                      const text = await file.text();
                      const imported = parseIcsTimetable(text);
                      if (imported.length === 0) {
                        setCalendarImportMsg('No calendar events found in that .ics file.');
                        return;
                      }
                      const merged = [...timetableSlots, ...imported].slice(0, 40);
                      await onSaveTimetable(merged);
                      setCalendarImportMsg(`Imported ${imported.length} class slot(s).`);
                      triggerBurst({ kind: 'action' });
                    }}
                  />
                </label>
              </div>
              {calendarImportMsg && (
                <p className="text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                  {calendarImportMsg}
                </p>
              )}

              {/* Add Weekly Class Slot */}
              {onSaveTimetable && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!classTitle.trim()) return;
                    const nextSlot: TimetableSlot = {
                      id: `slot_${Date.now().toString(36)}`,
                      title: classTitle.trim().slice(0, 80),
                      dayOfWeek: classDay,
                      startTime: classStart,
                      endTime: classEnd,
                      location: classRoom.trim().slice(0, 50) || undefined,
                    };
                    await onSaveTimetable([...timetableSlots, nextSlot].slice(0, 40));
                    setClassTitle('');
                    setClassRoom('');
                    triggerBurst({ kind: 'action' });
                  }}
                  className="rounded-xl bg-[#F3F4F6] dark:bg-[#1B1F2A] p-3.5 space-y-3"
                >
                  <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                    Add Weekly Class Slot
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={classTitle}
                      onChange={(e) => setClassTitle(e.target.value)}
                      placeholder="Course e.g. Calculus II"
                      className={inputClass}
                    />
                    <select
                      value={classDay}
                      onChange={(e) => setClassDay(Number(e.target.value))}
                      className={`${selectClass} w-full`}
                    >
                      {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                        <option key={d} value={d}>
                          Every {getDayLabel(d)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="time"
                      value={classStart}
                      onChange={(e) => setClassStart(e.target.value)}
                      className={inputClass}
                    />
                    <input
                      type="time"
                      value={classEnd}
                      onChange={(e) => setClassEnd(e.target.value)}
                      className={inputClass}
                    />
                    <input
                      type="text"
                      maxLength={50}
                      value={classRoom}
                      onChange={(e) => setClassRoom(e.target.value)}
                      placeholder="Room"
                      className={inputClass}
                    />
                  </div>
                  <button type="submit" className={`${btnSecondary} w-full text-xs`}>
                    <Plus className="w-3.5 h-3.5" /> Add Class to Timetable
                  </button>
                </form>
              )}

              {/* Saved Timetable Slots */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                  Weekly Timetable ({timetableSlots.length})
                </p>
                {timetableSlots.length === 0 ? (
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    No weekly classes added yet. Classes added here automatically appear on Home for matching weekdays.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07] rounded-xl border border-[#E5E7EB] dark:border-white/[0.08] overflow-hidden">
                    {timetableSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#111827] dark:text-[#F3F4F6] truncate">
                            {slot.title}
                          </p>
                          <p className="text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                            {getDayLabel(slot.dayOfWeek)} · {slot.startTime}–{slot.endTime}
                            {slot.location ? ` · ${slot.location}` : ''}
                          </p>
                        </div>
                        {onSaveTimetable && (
                          <button
                            type="button"
                            onClick={() =>
                              void onSaveTimetable(timetableSlots.filter((s) => s.id !== slot.id))
                            }
                            aria-label={`Remove ${slot.title}`}
                            className="text-[#6B7280] hover:text-red-500 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </ModalShell>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmDeleteId && (
          <ConfirmModal
            title="Delete Task"
            message="This task will be permanently removed from your account."
            confirmLabel="Delete Task"
            onConfirm={async () => {
              const id = confirmDeleteId;
              setConfirmDeleteId(null);
              await onDeleteTask(id);
            }}
            onCancel={() => setConfirmDeleteId(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};
