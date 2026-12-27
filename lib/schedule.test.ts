import assert from 'node:assert/strict';
import test from 'node:test';

import {
  activeOnceReminders,
  habitOccursOn,
  habitRows,
  historyRows,
  occurrenceAt,
} from './schedule.ts';
import type { Completion, Reminder } from './types.ts';

function reminder(partial: Partial<Reminder> & Pick<Reminder, 'id' | 'kind'>): Reminder {
  return {
    title: partial.title ?? 'Item',
    scheduledAt: partial.scheduledAt ?? null,
    minutes: partial.minutes ?? 9 * 60,
    days: partial.days ?? 0,
    createdAt: partial.createdAt ?? new Date('2026-12-01T08:00:00').getTime(),
    updatedAt: partial.updatedAt ?? new Date('2026-12-01T08:00:00').getTime(),
    ...partial,
  };
}

test('one-time reminders sort chronologically', () => {
  const later = reminder({
    id: 'b',
    kind: 'once',
    scheduledAt: new Date('2026-12-28T10:00:00').getTime(),
  });
  const sooner = reminder({
    id: 'a',
    kind: 'once',
    scheduledAt: new Date('2026-12-27T10:00:00').getTime(),
  });
  const habit = reminder({ id: 'c', kind: 'daily', days: 127 });
  assert.deepEqual(
    activeOnceReminders([later, habit, sooner]).map((item) => item.id),
    ['a', 'b']
  );
});

test('weekday mask matches Monday through Friday only', () => {
  const weekdays = 1 + 2 + 4 + 8 + 16;
  assert.equal(habitOccursOn(weekdays, new Date('2026-12-28T12:00:00')), true); // Monday
  assert.equal(habitOccursOn(weekdays, new Date('2026-12-27T12:00:00')), false); // Sunday
});

test('habits show today, keep missed days red, and park other days', () => {
  const now = new Date('2026-12-28T10:00:00'); // Monday 10:00
  const weekdayHabit = reminder({
    id: 'habit',
    kind: 'daily',
    title: 'Stretch',
    days: 1 + 2 + 4 + 8 + 16,
    minutes: 9 * 60,
    createdAt: new Date('2026-12-21T08:00:00').getTime(),
  });
  const sundayOnly = reminder({
    id: 'sunday',
    kind: 'daily',
    title: 'Call home',
    days: 64,
    minutes: 18 * 60,
    createdAt: new Date('2026-12-21T08:00:00').getTime(),
  });
  const friday = occurrenceAt(new Date('2026-12-25T00:00:00'), 9 * 60);
  const completions: Completion[] = [];

  const rows = habitRows([weekdayHabit, sundayOnly], completions, now);
  assert.equal(rows.today.length, 1);
  assert.equal(rows.today[0]?.reminder.id, 'habit');
  assert.equal(rows.today[0]?.overdue, true);
  assert.equal(rows.otherDays[0]?.id, 'sunday');
  assert.equal(rows.missed.some((row) => row.scheduledFor === friday), true);
});

test('checking today removes that habit from the today list', () => {
  const now = new Date('2026-12-28T08:00:00');
  const habit = reminder({
    id: 'habit',
    kind: 'daily',
    days: 1,
    minutes: 9 * 60,
    createdAt: new Date('2026-12-28T07:00:00').getTime(),
  });
  const scheduledFor = occurrenceAt(now, 9 * 60);
  const completions: Completion[] = [
    {
      id: 'done',
      reminderId: 'habit',
      title: 'Item',
      kind: 'daily',
      scheduledFor,
      completedAt: now.getTime(),
    },
  ];
  const rows = habitRows([habit], completions, now);
  assert.equal(rows.today.length, 0);
  assert.deepEqual(
    historyRows(completions).map((item) => item.id),
    ['done']
  );
});
