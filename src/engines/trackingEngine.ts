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
    return true;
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
  for (let offset = 0; offset < 60; offset++) {
    const dk = shiftDateKey(referenceDateKey, -offset);
    const scheduled = isHabitScheduledOnDate(habit, dk);
    const rec = byDate.get(dk);

    if (rec?.status === 'rest' || !scheduled) {
      continue;
    }

    if (rec && (rec.status === 'completed' || rec.status === 'partial')) {
      currentStreak += 1;
    } else if (offset === 0 && !rec) {
      continue;
    } else {
      break;
    }
  }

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

const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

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
      if (t.dueTime && /^[0-9]{2}:[0-9]{2}/.test(t.dueTime)) {
        const hhmm = t.dueTime.replace(':', '').slice(0, 4);
        lines.push(`DTSTART:${dt}T${hhmm}00`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${dt}`);
      }
      lines.push(`SUMMARY:[Task] ${t.title.replace(/[\r\n]/g, ' ')}`);
      lines.push(`DESCRIPTION:Priority ${t.priority} · Category ${t.category}`);
      lines.push('END:VEVENT');
    });

  habits
    .filter((h) => h.status === 'active')
    .forEach((h) => {
      const startDt = (h.startDate || today).replace(/-/g, '');
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:habit-${h.id}@stridecampus`);
      if (h.reminderTime && /^[0-9]{2}:[0-9]{2}/.test(h.reminderTime)) {
        const hhmm = h.reminderTime.replace(':', '').slice(0, 4);
        lines.push(`DTSTART:${startDt}T${hhmm}00`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${startDt}`);
      }
      if (h.scheduleType === 'selected_days' && h.selectedDays && h.selectedDays.length > 0) {
        const byday = h.selectedDays.map((d) => ICS_DAYS[d] || 'MO').join(',');
        lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${byday}`);
      } else if (h.scheduleType === 'weekly') {
        lines.push('RRULE:FREQ=WEEKLY');
      } else {
        lines.push('RRULE:FREQ=DAILY');
      }
      lines.push(`SUMMARY:[Habit] ${h.title.replace(/[\r\n]/g, ' ')} (${h.targetValue} ${h.unit})`);
      lines.push('END:VEVENT');
    });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

// INT-01: Google Calendar single-event deep link
export function buildGoogleCalendarUrl(
  title: string,
  dateKey: string,
  time?: string,
  details?: string
): string {
  const dt = dateKey.replace(/-/g, '');
  let datesParam = `${dt}/${shiftDateKey(dateKey, 1).replace(/-/g, '')}`;
  if (time && /^[0-9]{2}:[0-9]{2}/.test(time)) {
    const [hh, mm] = time.split(':').map(Number);
    const startStr = `${dt}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    const endHour = (hh + 1) % 24;
    const endStr = `${dt}T${String(endHour).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    datesParam = `${startStr}/${endStr}`;
  }
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: datesParam,
    details: details || 'Scheduled from StrideCampus',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
