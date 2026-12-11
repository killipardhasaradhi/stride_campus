import React, { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CheckSquare,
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
  textareaClass,
} from './ui/Primitives';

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
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);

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
      {/* Toolbar */}
      <Surface className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            ariaLabel="Filter tasks"
            value={filter}
            onChange={setFilter}
            items={[
              { id: 'pending', label: 'Pending', count: pendingCount },
              { id: 'overdue', label: 'Overdue', count: overdueCount },
              { id: 'completed', label: 'Done', count: completedCount },
              { id: 'all', label: 'All', count: tasks.length },
            ]}
          />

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
            className={`${btnPrimary} shrink-0`}
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2.5 border-t border-zinc-200/70 dark:border-white/[0.07]">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assignments or notes..."
              aria-label="Search tasks"
              className={`${inputClass} pl-9`}
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter tasks by category"
              className={`${selectClass} flex-1 sm:w-44 capitalize`}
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
              className={`${btnSecondary} shrink-0`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .ics</span>
            </button>
          </div>
        </div>
      </Surface>

      {/* Create / Edit Task Form */}
      {showForm && (
        <Surface className="p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <SectionHeader
              title={editingTask ? 'Edit Task' : 'New Task'}
              description="One-time assignment or deadline"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Submit Mathematics Assignment 3"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Due Time (optional)
                  </label>
                  <input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className={`${selectClass} w-full`}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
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
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes, syllabus chapters, or submission link..."
                  className={textareaClass}
                />
              </div>

              <div className="md:col-span-2 space-y-2">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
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
                    className={`${inputClass} flex-1`}
                  />
                  <button
                    type="button"
                    onClick={handleAddSubtask}
                    className={`${btnSecondary} shrink-0`}
                  >
                    Add Step
                  </button>
                </div>
                {subtasks.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300 pt-1">
                    {subtasks.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2">
                        <span>· {s.title}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSubtasks((prev) => prev.filter((item) => item.id !== s.id))
                          }
                          className="p-1 text-zinc-400 hover:text-rose-500"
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

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-zinc-200/70 dark:border-white/[0.07]">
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
                  className={btnSecondary}
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className={btnPrimary}>
                  {submitting ? 'Saving...' : editingTask ? 'Update Task' : 'Save Task'}
                </button>
              </div>
            </div>
          </form>
        </Surface>
      )}

      {/* Tasks List */}
      <Surface className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] overflow-hidden">
        {filteredTasks.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="No tasks match this filter"
            description="Create a task for upcoming coursework, lab deadlines, or exam prep."
            action={
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className={btnPrimary}
              >
                <Plus className="w-4 h-4" />
                <span>Add Task</span>
              </button>
            }
          />
        ) : (
          filteredTasks.map((task) => {
            const overdue = isTaskOverdue(task, today);
            const isRescheduling = openRescheduleId === task.id;
            return (
              <div
                key={task.id}
                className="p-4 sm:p-5 hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] transition-colors space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task)}
                      aria-label={`Toggle completion for ${task.title}`}
                      className="w-8 h-8 -ml-1 -mt-0.5 rounded-lg flex items-center justify-center text-zinc-400 hover:text-emerald-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors shrink-0"
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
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
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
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
                        className={`${btnSecondary} min-h-[34px] px-2.5 text-xs`}
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>GCal</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => startEditTask(task)}
                      aria-label={`Edit task ${task.title}`}
                      title="Edit task"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-blue-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryTask(task)}
                      aria-label={`Task history for ${task.title}`}
                      title="View history"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                    >
                      <History className="w-4 h-4" />
                    </button>
                    {task.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => setOpenRescheduleId(isRescheduling ? null : task.id)}
                        className={`${btnSecondary} min-h-[34px] px-3 text-xs shrink-0`}
                      >
                        <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Reschedule</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(task)}
                      aria-label={`Delete task ${task.title}`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isRescheduling && task.status === 'pending' && (
                  <div className="pl-11 flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={rescheduleDates[task.id] ?? task.dueDate ?? today}
                      onChange={(e) =>
                        setRescheduleDates((p) => ({ ...p, [task.id]: e.target.value }))
                      }
                      aria-label={`New due date for ${task.title}`}
                      className={`${inputClass} w-auto min-h-[36px] h-9`}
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
                      className={`${btnPrimary} min-h-[36px] px-3 text-xs`}
                    >
                      Apply Date
                    </button>
                  </div>
                )}

                {task.subtasks && task.subtasks.length > 0 && (
                  <div className="pl-11 space-y-1.5 pt-1">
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
      </Surface>

      {/* Task History Modal */}
      {historyTask && (
        <ModalShell
          title="Task Activity History"
          subtitle={historyTask.title}
          onClose={() => setHistoryTask(null)}
          maxWidth="max-w-md"
        >
          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.07] max-h-64 overflow-y-auto text-xs">
            {(historyTask.history && historyTask.history.length > 0
              ? historyTask.history
              : [
                  {
                    at: historyTask.completedAt || `${historyTask.dueDate || today}`,
                    action: `Status: ${historyTask.status} · Priority: ${historyTask.priority}`,
                  },
                ]
            ).map((entry, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-zinc-800 dark:text-zinc-200">{entry.action}</span>
                <span className="font-mono text-[11px] text-zinc-400 shrink-0 tabular-nums">
                  {entry.at.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        </ModalShell>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <ConfirmModal
          title="Delete task"
          message={`Delete "${deleteTarget.title}" permanently? This cannot be undone.`}
          confirmLabel="Delete Task"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            const targetId = deleteTarget.id;
            setDeleteTarget(null);
            await onDeleteTask(targetId);
          }}
        />
      )}
    </div>
  );
};
