import type { Completion, Reminder } from './types';

export const DAY_OPTIONS = [
  { key: 'mon', label: 'M', name: 'Monday', bit: 1, jsDay: 1, notifyWeekday: 2 },
  { key: 'tue', label: 'T', name: 'Tuesday', bit: 2, jsDay: 2, notifyWeekday: 3 },
  { key: 'wed', label: 'W', name: 'Wednesday', bit: 4, jsDay: 3, notifyWeekday: 4 },
  { key: 'thu', label: 'T', name: 'Thursday', bit: 8, jsDay: 4, notifyWeekday: 5 },
  { key: 'fri', label: 'F', name: 'Friday', bit: 16, jsDay: 5, notifyWeekday: 6 },
  { key: 'sat', label: 'S', name: 'Saturday', bit: 32, jsDay: 6, notifyWeekday: 7 },
  { key: 'sun', label: 'S', name: 'Sunday', bit: 64, jsDay: 0, notifyWeekday: 1 },
] as const;

export const ALL_DAYS_MASK = 127;
export const MISSED_LOOKBACK_DAYS = 14;
export const HABIT_GRACE_MS = 60 * 60 * 1000;

export function minutesFromDate(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function dateWithMinutes(base: Date, minutes: number): Date {
  const next = new Date(base);
  next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return next;
}

export function startOfLocalDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function occurrenceAt(day: Date, minutes: number): number {
  return dateWithMinutes(startOfLocalDay(day), minutes).getTime();
}

export function dayBit(date: Date): number {
  const match = DAY_OPTIONS.find((day) => day.jsDay === date.getDay());
  return match?.bit ?? 0;
}

export function habitOccursOn(days: number, date: Date): boolean {
  return (days & dayBit(date)) !== 0;
}

export function selectedDayNames(days: number): string {
  return DAY_OPTIONS.filter((day) => (days & day.bit) !== 0)
    .map((day) => day.label)
    .join(' ');
}

export function formatClock(minutes: number): string {
  const date = dateWithMinutes(new Date(), minutes);
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function formatWhen(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatHistoryStamp(timestamp: number): string {
  const date = new Date(timestamp);
  const day = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day} · ${time}`;
}

export function isPastDue(scheduledFor: number, now: number): boolean {
  return scheduledFor <= now;
}

export function activeOnceReminders(reminders: Reminder[]): Reminder[] {
  return reminders
    .filter((reminder) => reminder.kind === 'once' && reminder.scheduledAt != null)
    .sort((a, b) => (a.scheduledAt ?? 0) - (b.scheduledAt ?? 0));
}

function completionKey(reminderId: string, scheduledFor: number): string {
  return `${reminderId}:${scheduledFor}`;
}

export function completionMap(completions: Completion[]): Map<string, Completion> {
  const rows = new Map<string, Completion>();
  for (const completion of completions) {
    if (completion.reminderId) {
      rows.set(completionKey(completion.reminderId, completion.scheduledFor), completion);
    }
  }
  return rows;
}

export function completionSet(completions: Completion[]): Set<string> {
  return new Set(completionMap(completions).keys());
}

export function isHabitLate(scheduledFor: number, now: number): boolean {
  return now >= scheduledFor + HABIT_GRACE_MS;
}

export type HabitStatus = 'pending' | 'done' | 'skipped';

export type HabitRow = {
  reminder: Reminder;
  scheduledFor: number;
  overdue: boolean;
  missed: boolean;
  status: HabitStatus;
};

export function habitRows(
  reminders: Reminder[],
  completions: Completion[],
  viewDay: Date,
  clock: Date = viewDay
): {
  today: HabitRow[];
  missed: HabitRow[];
  otherDays: Reminder[];
} {
  const recorded = completionMap(completions);
  const viewStart = startOfLocalDay(viewDay);
  const clockStart = startOfLocalDay(clock);
  const viewingPast = viewStart.getTime() < clockStart.getTime();
  const viewingToday = viewStart.getTime() === clockStart.getTime();
  const today: HabitRow[] = [];
  const missed: HabitRow[] = [];
  const otherDays: Reminder[] = [];

  for (const reminder of reminders) {
    if (reminder.kind !== 'daily') continue;

    const createdDay = startOfLocalDay(new Date(reminder.createdAt));
    if (habitOccursOn(reminder.days, viewDay) && viewStart.getTime() >= createdDay.getTime()) {
      const scheduledFor = occurrenceAt(viewDay, reminder.minutes);
      const completion = recorded.get(completionKey(reminder.id, scheduledFor));
      const status: HabitStatus = completion ? (completion.status === 'skipped' ? 'skipped' : 'done') : 'pending';
      today.push({
        reminder,
        scheduledFor,
        overdue:
          status === 'pending' &&
          (viewingPast || (viewingToday && isHabitLate(scheduledFor, clock.getTime()))),
        missed: false,
        status,
      });
    } else {
      otherDays.push(reminder);
    }

    if (!viewingToday) continue;
    for (let offset = 1; offset <= MISSED_LOOKBACK_DAYS; offset += 1) {
      const day = addDays(clockStart, -offset);
      if (day.getTime() < createdDay.getTime()) break;
      if (!habitOccursOn(reminder.days, day)) continue;
      const scheduledFor = occurrenceAt(day, reminder.minutes);
      if (recorded.has(completionKey(reminder.id, scheduledFor))) continue;
      missed.push({
        reminder,
        scheduledFor,
        overdue: true,
        missed: true,
        status: 'pending',
      });
    }
  }

  today.sort((a, b) => a.scheduledFor - b.scheduledFor || a.reminder.title.localeCompare(b.reminder.title));
  missed.sort((a, b) => a.scheduledFor - b.scheduledFor);
  otherDays.sort((a, b) => a.minutes - b.minutes || a.title.localeCompare(b.title));

  return { today, missed, otherDays };
}

export function historyRows(completions: Completion[]): Completion[] {
  return completions
    .filter((completion) => completion.kind === 'once')
    .sort((a, b) => b.completedAt - a.completedAt);
}

export function isoDay(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDay(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return null;
  return startOfLocalDay(parsed);
}

export function sameLocalDay(left: Date, right: Date): boolean {
  return startOfLocalDay(left).getTime() === startOfLocalDay(right).getTime();
}

export function monthCells(year: number, month: number): (Date | null)[] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let index = 0; index < startOffset; index += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(new Date(year, month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
