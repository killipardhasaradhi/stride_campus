import type { TaskItem, TimetableSlot } from '../types/platform';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const ICS_DAY_MAP: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, ' ')
    .replace(/\\;/g, ';')
    .replace(/\\,/g, ',')
    .replace(/\\\\/g, '\\')
    .trim();
}

function formatIcsTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(
    date.getUTCHours()
  )}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function formatLocalDateTime(dateStr: string, timeStr: string): string {
  const cleanDate = dateStr.replace(/-/g, '');
  const [hh = '09', mm = '00'] = (timeStr || '09:00').split(':');
  return `${cleanDate}T${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`;
}

function addMinutesToTimeStr(timeStr: string, minsToAdd: number): string {
  const [hhRaw, mmRaw] = (timeStr || '09:00').split(':');
  const total = (Number(hhRaw) || 9) * 60 + (Number(mmRaw) || 0) + minsToAdd;
  const hh = Math.floor((total % (24 * 60)) / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function buildGoogleCalendarUrl(task: TaskItem): string {
  const baseDate = task.dueDate || new Date().toISOString().slice(0, 10);
  const startTime = task.dueTime || '18:00';
  const endTime = addMinutesToTimeStr(startTime, 60);
  const start = formatLocalDateTime(baseDate, startTime);
  const end = formatLocalDateTime(baseDate, endTime);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: task.title,
    dates: `${start}/${end}`,
    details: `${task.description ? `${task.description}\n\n` : ''}Category: ${task.category} | Priority: ${task.priority} | Scheduled via StrideCampus`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function generateScheduleIcs(
  tasks: TaskItem[],
  timetable: TimetableSlot[]
): string {
  const nowStamp = formatIcsTimestamp(new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StrideCampus//Student Productivity//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  tasks
    .filter((t) => t.status === 'pending' && t.dueDate)
    .forEach((task) => {
      const dueDate = task.dueDate!;
      const startTime = task.dueTime || '18:00';
      const endTime = addMinutesToTimeStr(startTime, 45);
      lines.push(
        'BEGIN:VEVENT',
        `UID:task-${task.id}@stridecampus.app`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${formatLocalDateTime(dueDate, startTime)}`,
        `DTEND:${formatLocalDateTime(dueDate, endTime)}`,
        `SUMMARY:${escapeIcsText(task.title)}`,
        `DESCRIPTION:${escapeIcsText(
          `${task.description || 'StrideCampus Task'} (Priority: ${task.priority})`
        )}`,
        `CATEGORIES:${escapeIcsText(task.category)}`,
        'END:VEVENT'
      );
    });

  // Export weekly classes starting from the next matching weekday
  const today = new Date();
  const rruleDays = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  timetable.forEach((slot) => {
    const targetDay = ((slot.dayOfWeek % 7) + 7) % 7;
    const diff = (targetDay - today.getDay() + 7) % 7;
    const base = new Date(today.getFullYear(), today.getMonth(), today.getDate() + diff);
    const yyyy = base.getFullYear();
    const mm = String(base.getMonth() + 1).padStart(2, '0');
    const dd = String(base.getDate()).padStart(2, '0');
    const dateKey = `${yyyy}-${mm}-${dd}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:class-${slot.id}@stridecampus.app`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${formatLocalDateTime(dateKey, slot.startTime)}`,
      `DTEND:${formatLocalDateTime(dateKey, slot.endTime)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${rruleDays[targetDay]}`,
      `SUMMARY:${escapeIcsText(slot.title)}`,
      slot.location ? `LOCATION:${escapeIcsText(slot.location)}` : 'LOCATION:Campus',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcsFile(content: string, filename = 'stridecampus-schedule.ics'): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function extractTimeFromIcsDate(raw: string): { date?: Date; timeStr: string } {
  // Matches YYYYMMDD or YYYYMMDDTHHMMSS(Z)
  const clean = raw.trim();
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/.exec(clean);
  if (!match) {
    return { timeStr: '09:00' };
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hh = match[4] || '09';
  const mm = match[5] || '00';
  const d = new Date(year, month, day, Number(hh), Number(mm));
  return {
    date: d,
    timeStr: `${hh.padStart(2, '0')}:${mm.padStart(2, '0')}`,
  };
}

export function parseIcsTimetable(icsContent: string): TimetableSlot[] {
  // Unfold RFC 5545 folded lines
  const unfolded = icsContent.replace(/\r?\n[ \t]/g, '');
  const rawLines = unfolded.split(/\r?\n/);

  const parsedSlots: TimetableSlot[] = [];
  let inEvent = false;
  let summary = '';
  let location = '';
  let dtStart = '';
  let dtEnd = '';
  let rrule = '';

  const flushEvent = () => {
    if (!summary || !dtStart) return;
    const startParsed = extractTimeFromIcsDate(dtStart);
    const endParsed = dtEnd ? extractTimeFromIcsDate(dtEnd) : null;
    const endTime = endParsed ? endParsed.timeStr : addMinutesToTimeStr(startParsed.timeStr, 50);

    let days: number[] = [];
    const byDayMatch = /BYDAY=([A-Z,]+)/i.exec(rrule);
    if (byDayMatch) {
      days = byDayMatch[1]
        .split(',')
        .map((code) => ICS_DAY_MAP[code.trim().toUpperCase().slice(-2)])
        .filter((d): d is number => typeof d === 'number');
    } else if (startParsed.date) {
      days = [startParsed.date.getDay()];
    }

    days.forEach((dayOfWeek, idx) => {
      if (parsedSlots.length >= 40) return;
      parsedSlots.push({
        id: `ics_${Date.now().toString(36)}_${parsedSlots.length}_${idx}`,
        title: summary.slice(0, 80),
        dayOfWeek,
        startTime: startParsed.timeStr,
        endTime,
        location: location.slice(0, 60) || undefined,
      });
    });
  };

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (trimmed === 'BEGIN:VEVENT') {
      inEvent = true;
      summary = '';
      location = '';
      dtStart = '';
      dtEnd = '';
      rrule = '';
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      if (inEvent) flushEvent();
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = trimmed.slice(0, colonIdx).toUpperCase();
    const valPart = trimmed.slice(colonIdx + 1);
    const baseKey = keyPart.split(';')[0];

    if (baseKey === 'SUMMARY') summary = unescapeIcsText(valPart);
    else if (baseKey === 'LOCATION') location = unescapeIcsText(valPart);
    else if (baseKey === 'DTSTART') dtStart = valPart;
    else if (baseKey === 'DTEND') dtEnd = valPart;
    else if (baseKey === 'RRULE') rrule = valPart;
  }

  return parsedSlots.slice(0, 40);
}

export function getDayLabel(dayOfWeek: number): string {
  return DAY_NAMES[((dayOfWeek % 7) + 7) % 7];
}

export function getTodaysClasses(timetable: TimetableSlot[], date = new Date()): TimetableSlot[] {
  const dow = date.getDay();
  return timetable
    .filter((slot) => slot.dayOfWeek === dow)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}
