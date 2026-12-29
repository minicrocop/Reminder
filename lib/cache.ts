import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import type { Completion, Group, Reminder, Snapshot } from './types';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
let cacheQueue: Promise<unknown> = Promise.resolve();

function enqueueCache<T>(work: () => Promise<T>): Promise<T> {
  const run = cacheQueue.then(work, work);
  cacheQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function ensureColumn(db: SQLite.SQLiteDatabase, table: string, column: string, definition: string) {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some((entry) => entry.name === column)) {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  }
}

async function getDatabase() {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await SQLite.openDatabaseAsync('reminders-cache.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS cache_meta (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS reminders (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          kind TEXT NOT NULL,
          scheduled_at INTEGER,
          minutes INTEGER NOT NULL,
          days INTEGER NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          group_id TEXT
        );
        CREATE TABLE IF NOT EXISTS completions (
          id TEXT PRIMARY KEY NOT NULL,
          reminder_id TEXT,
          title TEXT NOT NULL,
          kind TEXT NOT NULL,
          scheduled_for INTEGER NOT NULL,
          completed_at INTEGER NOT NULL,
          status TEXT NOT NULL DEFAULT 'done',
          group_id TEXT,
          group_name TEXT,
          group_color TEXT
        );
        CREATE TABLE IF NOT EXISTS groups (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          color TEXT NOT NULL,
          is_default INTEGER NOT NULL,
          created_at INTEGER NOT NULL
        );
      `);
      await ensureColumn(db, 'reminders', 'group_id', 'group_id TEXT');
      await ensureColumn(db, 'completions', 'group_id', 'group_id TEXT');
      await ensureColumn(db, 'completions', 'group_name', 'group_name TEXT');
      await ensureColumn(db, 'completions', 'group_color', 'group_color TEXT');
      await ensureColumn(db, 'completions', 'status', "status TEXT NOT NULL DEFAULT 'done'");
      return db;
    })();
  }
  return databasePromise;
}

function mapReminder(row: {
  id: string;
  title: string;
  kind: Reminder['kind'];
  scheduled_at: number | null;
  minutes: number;
  days: number;
  created_at: number;
  updated_at: number;
  group_id: string | null;
}): Reminder {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    scheduledAt: row.scheduled_at,
    minutes: row.minutes,
    days: row.days,
    groupId: row.group_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCompletion(row: {
  id: string;
  reminder_id: string | null;
  title: string;
  kind: Completion['kind'];
  scheduled_for: number;
  completed_at: number;
  status?: string | null;
  group_id: string | null;
  group_name: string | null;
  group_color: string | null;
}): Completion {
  return {
    id: row.id,
    reminderId: row.reminder_id,
    title: row.title,
    kind: row.kind,
    scheduledFor: row.scheduled_for,
    completedAt: row.completed_at,
    status: row.status === 'skipped' ? 'skipped' : 'done',
    groupId: row.group_id ?? null,
    groupName: row.group_name ?? null,
    groupColor: row.group_color ?? null,
  };
}

function mapGroup(row: {
  id: string;
  name: string;
  color: string;
  is_default: number;
  created_at: number;
}): Group {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    isDefault: row.is_default === 1,
    createdAt: row.created_at,
  };
}

export async function readCache(userId: string): Promise<Snapshot | null> {
  if (Platform.OS === 'web') return null;
  return enqueueCache(async () => {
    const db = await getDatabase();
    const owner = await db.getFirstAsync<{ value: string }>('SELECT value FROM cache_meta WHERE key = ?', 'userId');
    if (!owner || owner.value !== userId) return null;

    const reminders = await db.getAllAsync<Parameters<typeof mapReminder>[0]>('SELECT * FROM reminders');
    const completions = await db.getAllAsync<Parameters<typeof mapCompletion>[0]>(
      'SELECT * FROM completions ORDER BY completed_at DESC'
    );
    const groups = await db.getAllAsync<Parameters<typeof mapGroup>[0]>(
      'SELECT * FROM groups ORDER BY is_default DESC, created_at ASC'
    );
    return {
      reminders: reminders.map(mapReminder),
      completions: completions.map(mapCompletion),
      groups: groups.map(mapGroup),
    };
  });
}

export async function writeCache(userId: string, snapshot: Snapshot): Promise<void> {
  if (Platform.OS === 'web') return;
  await enqueueCache(async () => {
    const db = await getDatabase();
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync('DELETE FROM reminders');
      await txn.runAsync('DELETE FROM completions');
      await txn.runAsync('DELETE FROM groups');
      await txn.runAsync('INSERT OR REPLACE INTO cache_meta (key, value) VALUES (?, ?)', 'userId', userId);
      for (const reminder of snapshot.reminders) {
        await txn.runAsync(
          `INSERT OR REPLACE INTO reminders (id, title, kind, scheduled_at, minutes, days, created_at, updated_at, group_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          reminder.id,
          reminder.title,
          reminder.kind,
          reminder.scheduledAt,
          reminder.minutes,
          reminder.days,
          reminder.createdAt,
          reminder.updatedAt,
          reminder.groupId
        );
      }
      for (const completion of snapshot.completions) {
        await txn.runAsync(
          `INSERT OR REPLACE INTO completions (id, reminder_id, title, kind, scheduled_for, completed_at, status, group_id, group_name, group_color)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          completion.id,
          completion.reminderId,
          completion.title,
          completion.kind,
          completion.scheduledFor,
          completion.completedAt,
          completion.status === 'skipped' ? 'skipped' : 'done',
          completion.groupId,
          completion.groupName,
          completion.groupColor
        );
      }
      for (const group of snapshot.groups ?? []) {
        await txn.runAsync(
          `INSERT OR REPLACE INTO groups (id, name, color, is_default, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          group.id,
          group.name,
          group.color,
          group.isDefault ? 1 : 0,
          group.createdAt
        );
      }
    });
  });
}

export async function clearCache(): Promise<void> {
  if (Platform.OS === 'web') return;
  await enqueueCache(async () => {
    const db = await getDatabase();
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync('DELETE FROM reminders');
      await txn.runAsync('DELETE FROM completions');
      await txn.runAsync('DELETE FROM groups');
      await txn.runAsync('DELETE FROM cache_meta');
    });
  });
}
