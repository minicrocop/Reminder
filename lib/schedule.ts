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

export function completionSet(completions: Completion[]): Set<string> {
  const keys = new Set<string>();
  for (const completion of completions) {
    if (completion.reminderId) {
      keys.add(completionKey(completion.reminderId, completion.scheduledFor));
    }
  }
  return keys;
}

export type HabitRow = {
  reminder: Reminder;
  scheduledFor: number;
  overdue: boolean;
  missed: boolean;
};

export function habitRows(reminders: Reminder[], completions: Completion[], now: Date): {
  today: HabitRow[];
  missed: HabitRow[];
  otherDays: Reminder[];
} {
  const done = completionSet(completions);
  const todayStart = startOfLocalDay(now);
  const today: HabitRow[] = [];
  const missed: HabitRow[] = [];
  const otherDays: Reminder[] = [];

  for (const reminder of reminders) {
    if (reminder.kind !== 'daily') continue;

    if (habitOccursOn(reminder.days, now)) {
      const scheduledFor = occurrenceAt(now, reminder.minutes);
      if (!done.has(completionKey(reminder.id, scheduledFor))) {
        today.push({
          reminder,
          scheduledFor,
          overdue: isPastDue(scheduledFor, now.getTime()),
          missed: false,
        });
      }
    } else {
      otherDays.push(reminder);
    }

    const createdDay = startOfLocalDay(new Date(reminder.createdAt));
    for (let offset = 1; offset <= MISSED_LOOKBACK_DAYS; offset += 1) {
      const day = addDays(todayStart, -offset);
      if (day.getTime() < createdDay.getTime()) break;
      if (!habitOccursOn(reminder.days, day)) continue;
      const scheduledFor = occurrenceAt(day, reminder.minutes);
      if (done.has(completionKey(reminder.id, scheduledFor))) continue;
      missed.push({
        reminder,
        scheduledFor,
        overdue: true,
        missed: true,
      });
    }
  }

  today.sort((a, b) => a.scheduledFor - b.scheduledFor || a.reminder.title.localeCompare(b.reminder.title));
  missed.sort((a, b) => a.scheduledFor - b.scheduledFor);
  otherDays.sort((a, b) => a.minutes - b.minutes || a.title.localeCompare(b.title));

  return { today, missed, otherDays };
}

export function historyRows(completions: Completion[]): Completion[] {
  return [...completions].sort((a, b) => b.completedAt - a.completedAt);
}
