import assert from 'node:assert/strict';
import test from 'node:test';

import {
  activeOnceReminders,
  habitOccursOn,
  habitRows,
  historyRows,
  monthCells,
  occurrenceAt,
  parseIsoDay,
} from './schedule.ts';
import type { Completion, Reminder } from './types.ts';

function reminder(partial: Partial<Reminder> & Pick<Reminder, 'id' | 'kind'>): Reminder {
  return {
    title: partial.title ?? 'Item',
    scheduledAt: partial.scheduledAt ?? null,
    minutes: partial.minutes ?? 9 * 60,
    days: partial.days ?? 0,
    groupId: partial.groupId ?? null,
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
  const now = new Date('2026-12-28T10:01:00'); // Monday 10:01, more than 60 minutes after 9:00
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

test('checking today keeps that habit on the today list', () => {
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
      status: 'done',
      groupId: null,
      groupName: null,
      groupColor: null,
    },
  ];
  const rows = habitRows([habit], completions, now);
  assert.equal(rows.today.length, 1);
  assert.equal(rows.today[0]?.status, 'done');
  assert.equal(rows.today[0]?.overdue, false);
  assert.deepEqual(
    historyRows(completions).map((item) => item.id),
    []
  );
});

test('habits stay pending until 60 minutes after the scheduled time', () => {
  const habit = reminder({
    id: 'habit',
    kind: 'daily',
    days: 1,
    minutes: 9 * 60,
    createdAt: new Date('2026-12-28T07:00:00').getTime(),
  });
  const before = habitRows([habit], [], new Date('2026-12-28T09:59:00'));
  assert.equal(before.today[0]?.overdue, false);
  assert.equal(before.today[0]?.status, 'pending');

  const after = habitRows([habit], [], new Date('2026-12-28T10:00:00'));
  assert.equal(after.today[0]?.overdue, true);
});

test('unchecked habits return to pending and keep the 60 minute rule', () => {
  const habit = reminder({
    id: 'habit',
    kind: 'daily',
    days: 1,
    minutes: 9 * 60,
    createdAt: new Date('2026-12-28T07:00:00').getTime(),
  });
  const late = habitRows([habit], [], new Date('2026-12-28T10:00:00'));
  assert.equal(late.today[0]?.status, 'pending');
  assert.equal(late.today[0]?.overdue, true);
});

test('skipped habits stay on today with skipped status', () => {
  const now = new Date('2026-12-28T08:00:00');
  const habit = reminder({
    id: 'habit',
    kind: 'daily',
    days: 1,
    minutes: 9 * 60,
    createdAt: new Date('2026-12-28T07:00:00').getTime(),
  });
  const scheduledFor = occurrenceAt(now, 9 * 60);
  const rows = habitRows(
    [habit],
    [
      {
        id: 'skip',
        reminderId: 'habit',
        title: 'Item',
        kind: 'daily',
        scheduledFor,
        completedAt: now.getTime(),
        status: 'skipped',
        groupId: null,
        groupName: null,
        groupColor: null,
      },
    ],
    now
  );
  assert.equal(rows.today[0]?.status, 'skipped');
  assert.equal(rows.today[0]?.overdue, false);
});

test('history keeps one-time reminders and leaves habits out', () => {
  const completions: Completion[] = [
    {
      id: 'habit-done',
      reminderId: 'habit',
      title: 'Stretch',
      kind: 'daily',
      scheduledFor: 1,
      completedAt: 2,
      status: 'done',
      groupId: null,
      groupName: null,
      groupColor: null,
    },
    {
      id: 'once-done',
      reminderId: 'once',
      title: 'Pay rent',
      kind: 'once',
      scheduledFor: 3,
      completedAt: 4,
      status: 'done',
      groupId: null,
      groupName: null,
      groupColor: null,
    },
  ];
  assert.deepEqual(
    historyRows(completions).map((item) => item.id),
    ['once-done']
  );
});

test('habit rows follow the selected day in either direction', () => {
  const habit = reminder({
    id: 'habit',
    kind: 'daily',
    days: 127,
    minutes: 9 * 60,
    createdAt: new Date('2026-12-01T08:00:00').getTime(),
  });
  const clock = new Date('2026-12-28T10:00:00');
  const past = habitRows([habit], [], new Date('2026-12-20T12:00:00'), clock);
  assert.equal(past.today.length, 1);
  assert.equal(past.today[0]?.overdue, true);
  assert.equal(past.missed.length, 0);

  const future = habitRows([habit], [], new Date('2027-01-04T12:00:00'), clock);
  assert.equal(future.today.length, 1);
  assert.equal(future.today[0]?.overdue, false);
  assert.equal(future.today[0]?.status, 'pending');
});

test('calendar helpers parse days and build a Monday-first month', () => {
  assert.equal(parseIsoDay('2026-12-27')?.getDate(), 27);
  assert.equal(parseIsoDay('2026-13-01'), null);
  const cells = monthCells(2026, 11);
  assert.equal(cells[0], null);
  assert.equal(cells[1]?.getDate(), 1);
  assert.equal(cells.filter(Boolean).length, 31);
});
