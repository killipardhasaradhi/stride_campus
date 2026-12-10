import {
  CheckInRecord,
  CheckInStatus,
  HabitItem,
  OfflineCheckInDraft,
  TaskItem,
} from '../types/platform';

const OFFLINE_QUEUE_KEY = 'stridecampus_offline_checkins_v1';

export function todayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function yesterdayDateKey(date: Date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return todayDateKey(prev);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return todayDateKey(dt);
}

// TRK-16: Allow a grace period until 03:00 AM local time for logging yesterday's activity
export function isWithinYesterdayGracePeriod(now: Date = new Date()): boolean {
  return now.getHours() < 3;
}

// Rule #1: One-time tasks never have streaks; overdue is determined strictly by dueDate < today
export function isTaskOverdue(task: TaskItem, todayKey: string = todayDateKey()): boolean {
  if (task.status === 'completed') return false;
  if (!task.dueDate) return false;
  return task.dueDate < todayKey;
}

// Engine 2: Determine if a recurring habit is scheduled on a given dateKey
export function isHabitScheduledOnDate(habit: HabitItem, dateKey: string): boolean {
  if (habit.status !== 'active') return false;
  if (habit.startDate && dateKey < habit.startDate) return false;
  if (habit.endDate && dateKey > habit.endDate) return false;

  const [y, m, d] = dateKey.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay(); // 0=Sun..6=Sat

  if (habit.scheduleType === 'daily') return true;
  if (habit.scheduleType === 'weekly') {
    const allowed = habit.selectedDays && habit.selectedDays.length > 0 ? habit.selectedDays : [1];
    return allowed.includes(dayOfWeek);
  }
  if (habit.scheduleType === 'selected_days') {
    const allowed = habit.selectedDays || [];
    return allowed.includes(dayOfWeek);
  }
  if (habit.scheduleType === 'flexible_weekly') {
    return true; // Available on any day of the week to meet weeklyTarget
  }
  return true;
}

// Engine 2 (HAB-05, HAB-15, HAB-16, TRK-04): Compute status from logged quantity/duration
export function evaluateCheckInStatus(habit: HabitItem, loggedValue: number): CheckInStatus {
  if (habit.habitMode === 'reduce') {
    if (loggedValue <= habit.targetValue) return 'completed';
    if (loggedValue <= habit.targetValue * 1.25) return 'partial';
    return 'missed';
  }
  if (loggedValue >= habit.targetValue) return 'completed';
  if (loggedValue >= habit.minCompletion && habit.minCompletion > 0) return 'partial';
  return 'missed';
}

// Rule #11: Rest days and unscheduled days must NEVER break or decrement a streak
export function calculateHabitStreaks(
  habit: HabitItem,
  checkinsForHabit: CheckInRecord[],
  referenceDateKey: string = todayDateKey()
): { currentStreak: number; bestStreak: number } {
  const byDate = new Map<string, CheckInRecord>();
  for (const c of checkinsForHabit) {
    byDate.set(c.dateKey, c);
  }

  let currentStreak = 0;
  // Walk backwards up to 60 days from referenceDateKey
  for (let offset = 0; offset < 60; offset++) {
    const dk = shiftDateKey(referenceDateKey, -offset);
    const scheduled = isHabitScheduledOnDate(habit, dk);
    const rec = byDate.get(dk);

    if (rec?.status === 'rest' || !scheduled) {
      // Planned rest or unscheduled day: skip without breaking streak
      continue;
    }

    if (rec && (rec.status === 'completed' || rec.status === 'partial')) {
      currentStreak += 1;
    } else if (offset === 0 && !rec) {
      // Today is still pending; do not break yesterday's active streak yet
      continue;
    } else {
      break;
    }
  }

  // Compute best streak chronologically across recorded check-ins
  const sortedDates = Array.from(byDate.keys()).sort();
  let bestStreak = Math.max(habit.bestStreak || 0, currentStreak);
  let running = 0;

  if (sortedDates.length > 0) {
    let cursor = sortedDates[0];
    while (cursor <= referenceDateKey) {
      const rec = byDate.get(cursor);
      const scheduled = isHabitScheduledOnDate(habit, cursor);
      if (rec?.status === 'rest' || !scheduled) {
        cursor = shiftDateKey(cursor, 1);
        continue;
      }
      if (rec && (rec.status === 'completed' || rec.status === 'partial')) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
      cursor = shiftDateKey(cursor, 1);
    }
  }

  return { currentStreak, bestStreak };
}

// TRK-17 & Rule #14: Offline check-in queue stored locally with deterministic key
export function getOfflineQueue(): OfflineCheckInDraft[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineCheckInDraft(draft: OfflineCheckInDraft): OfflineCheckInDraft[] {
  const existing = getOfflineQueue();
  const filtered = existing.filter((item) => item.id !== draft.id);
  const next = [...filtered, draft];
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
  return next;
}

export function clearOfflineQueueIds(ids: string[]): OfflineCheckInDraft[] {
  const idSet = new Set(ids);
  const next = getOfflineQueue().filter((item) => !idSet.has(item.id));
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
  return next;
}

// INT-01: Generate downloadable iCalendar (.ics) file for tasks & active habits
export function generateICSExport(tasks: TaskItem[], habits: HabitItem[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StrideCampus//Student Habit & Challenge Platform//EN',
    'CALSCALE:GREGORIAN',
  ];

  const today = todayDateKey().replace(/-/g, '');

  tasks
    .filter((t) => t.status === 'pending' && t.dueDate)
    .forEach((t) => {
      const dt = (t.dueDate || '').replace(/-/g, '');
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:task-${t.id}@stridecampus`);
      lines.push(`DTSTART;VALUE=DATE:${dt}`);
      lines.push(`SUMMARY:[Task] ${t.title.replace(/[\r\n]/g, ' ')}`);
      lines.push(`DESCRIPTION:Priority ${t.priority} · Category ${t.category}`);
      lines.push('END:VEVENT');
    });

  habits
    .filter((h) => h.status === 'active')
    .forEach((h) => {
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:habit-${h.id}@stridecampus`);
      lines.push(`DTSTART;VALUE=DATE:${(h.startDate || today).replace(/-/g, '')}`);
      lines.push('RRULE:FREQ=DAILY');
      lines.push(`SUMMARY:[Habit] ${h.title.replace(/[\r\n]/g, ' ')} (${h.targetValue} ${h.unit})`);
      lines.push('END:VEVENT');
    });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
