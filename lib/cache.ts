import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import type { Completion, Reminder, Snapshot } from './types';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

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
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS completions (
          id TEXT PRIMARY KEY NOT NULL,
          reminder_id TEXT,
          title TEXT NOT NULL,
          kind TEXT NOT NULL,
          scheduled_for INTEGER NOT NULL,
          completed_at INTEGER NOT NULL
        );
      `);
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
}): Reminder {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    scheduledAt: row.scheduled_at,
    minutes: row.minutes,
    days: row.days,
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
}): Completion {
  return {
    id: row.id,
    reminderId: row.reminder_id,
    title: row.title,
    kind: row.kind,
    scheduledFor: row.scheduled_for,
    completedAt: row.completed_at,
  };
}

export async function readCache(userId: string): Promise<Snapshot | null> {
  if (Platform.OS === 'web') return null;
  const db = await getDatabase();
  const owner = await db.getFirstAsync<{ value: string }>('SELECT value FROM cache_meta WHERE key = ?', 'userId');
  if (!owner || owner.value !== userId) return null;

  const reminders = await db.getAllAsync<Parameters<typeof mapReminder>[0]>('SELECT * FROM reminders');
  const completions = await db.getAllAsync<Parameters<typeof mapCompletion>[0]>(
    'SELECT * FROM completions ORDER BY completed_at DESC'
  );
  return {
    reminders: reminders.map(mapReminder),
    completions: completions.map(mapCompletion),
  };
}

export async function writeCache(userId: string, snapshot: Snapshot): Promise<void> {
  if (Platform.OS === 'web') return;
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM reminders');
    await db.runAsync('DELETE FROM completions');
    await db.runAsync('INSERT OR REPLACE INTO cache_meta (key, value) VALUES (?, ?)', 'userId', userId);
    for (const reminder of snapshot.reminders) {
      await db.runAsync(
        `INSERT INTO reminders (id, title, kind, scheduled_at, minutes, days, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        reminder.id,
        reminder.title,
        reminder.kind,
        reminder.scheduledAt,
        reminder.minutes,
        reminder.days,
        reminder.createdAt,
        reminder.updatedAt
      );
    }
    for (const completion of snapshot.completions) {
      await db.runAsync(
        `INSERT INTO completions (id, reminder_id, title, kind, scheduled_for, completed_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        completion.id,
        completion.reminderId,
        completion.title,
        completion.kind,
        completion.scheduledFor,
        completion.completedAt
      );
    }
  });
}

export async function clearCache(): Promise<void> {
  if (Platform.OS === 'web') return;
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM reminders');
    await db.runAsync('DELETE FROM completions');
    await db.runAsync('DELETE FROM cache_meta');
  });
}
