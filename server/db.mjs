import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function ensureColumn(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((entry) => entry.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  }
}

export function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS identities (
      provider TEXT NOT NULL,
      subject TEXT NOT NULL,
      user_id TEXT NOT NULL,
      PRIMARY KEY (provider, subject),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('once', 'daily')),
      scheduled_at INTEGER,
      minutes INTEGER NOT NULL CHECK (minutes >= 0 AND minutes <= 1439),
      days INTEGER NOT NULL DEFAULT 0 CHECK (days >= 0 AND days <= 127),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      completed_at INTEGER,
      group_id TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS completions (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      reminder_id TEXT,
      title TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('once', 'daily')),
      scheduled_for INTEGER NOT NULL,
      completed_at INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'done',
      group_id TEXT,
      group_name TEXT,
      group_color TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE UNIQUE INDEX IF NOT EXISTS completions_occurrence
      ON completions(user_id, reminder_id, scheduled_for);

    CREATE INDEX IF NOT EXISTS reminders_user ON reminders(user_id, completed_at);
    CREATE INDEX IF NOT EXISTS completions_user ON completions(user_id, completed_at);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS groups_user ON groups(user_id, created_at);
  `);

  ensureColumn(db, 'reminders', 'group_id', 'group_id TEXT');
  ensureColumn(db, 'completions', 'group_id', 'group_id TEXT');
  ensureColumn(db, 'completions', 'group_name', 'group_name TEXT');
  ensureColumn(db, 'completions', 'group_color', 'group_color TEXT');
  ensureColumn(db, 'completions', 'status', "status TEXT NOT NULL DEFAULT 'done'");

  return db;
}

export function withTransaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
