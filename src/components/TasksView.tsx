import React, { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  ExternalLink,
  History,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { SubtaskItem, TaskItem, TaskPriority } from '../types/platform';
import { STUDENT_CATEGORIES } from '../lib/catalog';
import {
  buildGoogleCalendarUrl,
  isTaskOverdue,
  todayDateKey,
} from '../engines/trackingEngine';

interface TasksViewProps {
  tasks: TaskItem[];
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
  onUpdateTask: (
    task: TaskItem,
    updates: {
      title: string;
      description: string;
      dueDate: string;
      dueTime: string;
      priority: TaskPriority;
      category: string;
      subtasks: SubtaskItem[];
      reminderEnabled: boolean;
    }
  ) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onToggleSubtask: (task: TaskItem, subtaskId: string) => Promise<void>;
  onRescheduleTask: (task: TaskItem, newDate: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onExportICS: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  onCreateTask,
  onUpdateTask,
  onToggleTask,
  onToggleSubtask,
  onRescheduleTask,
  onDeleteTask,
  onExportICS,
}) => {
  const today = todayDateKey();
  const [filter, setFilter] = useState<'pending' | 'overdue' | 'completed' | 'all'>('pending');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [dueTime, setDueTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState('study');
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [openRescheduleId, setOpenRescheduleId] = useState<string | null>(null);
  const [rescheduleDates, setRescheduleDates] = useState<Record<string, string>>({});
  const [historyTask, setHistoryTask] = useState<TaskItem | null>(null);

  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const overdueCount = tasks.filter((t) => isTaskOverdue(t, today)).length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  const filteredTasks = tasks.filter((task) => {
    const overdue = isTaskOverdue(task, today);
    if (filter === 'pending' && task.status !== 'pending') return false;
    if (filter === 'overdue' && !overdue) return false;
    if (filter === 'completed' && task.status !== 'completed') return false;
    if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hitTitle = task.title.toLowerCase().includes(q);
      const hitDesc = (task.description || '').toLowerCase().includes(q);
      if (!hitTitle && !hitDesc) return false;
    }
    return true;
  });

  const resetForm = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setDueDate(today);
    setDueTime('');
    setPriority('medium');
    setCategory('study');
    setSubtasks([]);
    setSubtaskDraft('');
    setReminderEnabled(true);
  };

  const startEditTask = (task: TaskItem) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setDueDate(task.dueDate || today);
    setDueTime(task.dueTime || '');
    setPriority(task.priority);
    setCategory(task.category);
    setSubtasks(task.subtasks ? [...task.subtasks] : []);
    setReminderEnabled(Boolean(task.reminderEnabled));
    setShowForm(true);
  };

  const handleAddSubtask = () => {
    const trimmed = subtaskDraft.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `sub_${Date.now()}_${prev.length}`, title: trimmed, done: false },
    ]);
    setSubtaskDraft('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        dueDate,
        dueTime,
        priority,
        category,
        subtasks,
        reminderEnabled,
      };
      if (editingTask) {
        await onUpdateTask(editingTask, payload);
      } else {
        await onCreateTask(payload);
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Clean Two-Row Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl overflow-x-auto no-scrollbar min-w-0">
            {(
              [
                { id: 'pending', label: `Pending (${pendingCount})` },
                { id: 'overdue', label: `Overdue (${overdueCount})` },
                { id: 'completed', label: `Done (${completedCount})` },
                { id: 'all', label: `All (${tasks.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                  filter === tab.id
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
              if (showForm && !editingTask) {
                setShowForm(false);
              } else {
                resetForm();
                setShowForm(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Task
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2.5 border-t border-zinc-100 dark:border-zinc-800">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="w-full pl-9 pr-3 py-2 min-h-[38px] text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter tasks by category"
              className="flex-1 sm:w-44 px-3 py-2 min-h-[38px] text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 capitalize"
            >
              <option value="all">All categories</option>
              {STUDENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onExportICS}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export .ics
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Task Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              {editingTask ? 'Edit Task' : 'New Task'}
            </h3>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">One-time to-do</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Task Title
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Submit Mathematics Assignment 3"
                className="w-full px-3.5 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Due Time (optional)
                </label>
                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full px-3 py-2 min-h-[38px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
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
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Notes
              </label>
              <textarea
                rows={2}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional notes, syllabus chapters, or submission link..."
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>

            <div className="md:col-span-2 space-y-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Subtasks (optional)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={subtaskDraft}
                  onChange={(e) => setSubtaskDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder="Add a smaller step..."
                  className="flex-1 px-3.5 py-2 min-h-[36px] text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  className="px-3.5 py-2 min-h-[36px] text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  Add Step
                </button>
              </div>
              {subtasks.length > 0 && (
                <ul className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300 pt-1">
                  {subtasks.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-2">
                      <span>• {s.title}</span>
                      <button
                        type="button"
                        onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== s.id))}
                        className="text-zinc-400 hover:text-red-600"
                        aria-label={`Remove ${s.title}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-zinc-100 dark:border-zinc-800">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
              Enable deadline reminder
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : editingTask ? 'Update Task' : 'Save Task'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Tasks List */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              No tasks match the current view.
            </p>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const overdue = isTaskOverdue(task, today);
            const isRescheduling = openRescheduleId === task.id;
            return (
              <div
                key={task.id}
                className="p-4 sm:p-5 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task)}
                      aria-label={`Toggle completion for ${task.title}`}
                      className="mt-0.5 text-zinc-400 hover:text-emerald-600 transition-colors shrink-0"
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold ${
                          task.status === 'completed'
                            ? 'line-through text-zinc-400 dark:text-zinc-500'
                            : 'text-zinc-950 dark:text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums flex flex-wrap items-center gap-x-1.5">
                        <span className="capitalize">{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`capitalize ${
                            task.priority === 'high'
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : ''
                          }`}
                        >
                          {task.priority} priority
                        </span>
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              Due {task.dueDate}
                              {task.dueTime ? ` at ${task.dueTime}` : ''}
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
                        {task.completedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Finished {task.completedAt.slice(0, 10)}</span>
                          </>
                        )}
                      </p>
                      {task.description && (
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-2 leading-relaxed">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {task.dueDate && task.status === 'pending' && (
                      <a
                        href={buildGoogleCalendarUrl(
                          `[Task] ${task.title}`,
                          task.dueDate,
                          task.dueTime,
                          task.description
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Add to Google Calendar"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3 h-3" />
                        GCal
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => startEditTask(task)}
                      aria-label={`Edit task ${task.title}`}
                      title="Edit task"
                      className="p-2 text-zinc-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryTask(task)}
                      aria-label={`Task history for ${task.title}`}
                      title="View history"
                      className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <History className="w-4 h-4" />
                    </button>
                    {task.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => setOpenRescheduleId(isRescheduling ? null : task.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                      >
                        <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                        Reschedule
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete task ${task.title}`}
                      className="p-2 text-zinc-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isRescheduling && task.status === 'pending' && (
                  <div className="pl-8 flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={rescheduleDates[task.id] ?? task.dueDate ?? today}
                      onChange={(e) =>
                        setRescheduleDates((p) => ({ ...p, [task.id]: e.target.value }))
                      }
                      aria-label={`New due date for ${task.title}`}
                      className="px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await onRescheduleTask(
                          task,
                          rescheduleDates[task.id] ?? task.dueDate ?? today
                        );
                        setOpenRescheduleId(null);
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap"
                    >
                      Apply Date
                    </button>
                  </div>
                )}

                {task.subtasks && task.subtasks.length > 0 && (
                  <div className="pl-8 space-y-1.5 pt-1">
                    {task.subtasks.map((sub) => (
                      <label
                        key={sub.id}
                        className="flex items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={sub.done}
                          onChange={() => onToggleSubtask(task, sub.id)}
                          className="w-3.5 h-3.5 accent-blue-600"
                        />
                        <span className={sub.done ? 'line-through text-zinc-400' : ''}>
                          {sub.title}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Task History Drawer/Modal (TSK-12) */}
      {historyTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Task Activity History
                </h3>
                <p className="text-xs text-zinc-500 truncate">{historyTask.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTask(null)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Close history"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {(historyTask.history && historyTask.history.length > 0
                ? historyTask.history
                : [
                    {
                      at: historyTask.completedAt || `${historyTask.dueDate || today}`,
                      action: `Status: ${historyTask.status} · Priority: ${historyTask.priority}`,
                    },
                  ]
              ).map((entry, idx) => (
                <div
                  key={idx}
                  className="py-2 border-b border-zinc-100 dark:border-zinc-800 last:border-b-0 flex items-center justify-between gap-2"
                >
                  <span className="text-zinc-800 dark:text-zinc-200">{entry.action}</span>
                  <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                    {entry.at.slice(0, 16).replace('T', ' ')}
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
