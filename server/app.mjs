import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

import { openDatabase, withTransaction } from './db.mjs';

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BODY = 32_000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT = 20;

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

function readPassword(value) {
  if (typeof value !== 'string') return null;
  if (value.length < 8 || value.length > 128) return null;
  return value;
}

function readTitle(value) {
  if (typeof value !== 'string') return null;
  const title = value.trim();
  if (title.length < 1 || title.length > 200) return null;
  return title;
}

function readId(value) {
  if (typeof value !== 'string') return null;
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(value)) return null;
  return value;
}

function readMinutes(value) {
  if (!Number.isInteger(value) || value < 0 || value > 1439) return null;
  return value;
}

function readDays(value) {
  if (!Number.isInteger(value) || value < 1 || value > 127) return null;
  return value;
}

function readTimestamp(value) {
  if (!Number.isInteger(value) || value < 0) return null;
  return value;
}

function publicReminder(row) {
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

function publicCompletion(row) {
  return {
    id: row.id,
    reminderId: row.reminder_id,
    title: row.title,
    kind: row.kind,
    scheduledFor: row.scheduled_for,
    completedAt: row.completed_at,
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Request body is too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function allowOrigin(origin) {
  if (!origin) return null;
  try {
    const url = new URL(origin);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return origin;
  } catch {
    return null;
  }
  return null;
}

export function createApp({ dbPath }) {
  const db = openDatabase(dbPath);
  const loginAttempts = new Map();

  function tooManyLogins(ip) {
    const now = Date.now();
    const recent = (loginAttempts.get(ip) ?? []).filter((stamp) => now - stamp < LOGIN_WINDOW_MS);
    loginAttempts.set(ip, recent);
    return recent.length >= LOGIN_LIMIT;
  }

  function recordLogin(ip) {
    const recent = loginAttempts.get(ip) ?? [];
    recent.push(Date.now());
    loginAttempts.set(ip, recent);
  }

  function userFromRequest(req) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) return null;
    const token = header.slice('Bearer '.length).trim();
    if (!token) return null;
    const row = db
      .prepare(
        `SELECT users.id, users.email, sessions.expires_at
         FROM sessions
         JOIN users ON users.id = sessions.user_id
         WHERE sessions.token_hash = ?`
      )
      .get(hashToken(token));
    if (!row || row.expires_at <= Date.now()) {
      if (row) {
        db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
      }
      return null;
    }
    return { id: row.id, email: row.email, token };
  }

  function issueSession(userId) {
    const token = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
      hashToken(token),
      userId,
      Date.now() + SESSION_MS
    );
    return token;
  }

  function snapshot(userId) {
    const reminders = db
      .prepare(
        `SELECT * FROM reminders
         WHERE user_id = ? AND completed_at IS NULL
         ORDER BY created_at ASC`
      )
      .all(userId)
      .map(publicReminder);
    const completions = db
      .prepare(
        `SELECT * FROM completions
         WHERE user_id = ?
         ORDER BY completed_at DESC`
      )
      .all(userId)
      .map(publicCompletion);
    return { reminders, completions };
  }

  function parseReminderInput(body, { partial = false } = {}) {
    const input = {};
    if (!partial || body.title !== undefined) {
      const title = readTitle(body.title);
      if (!title) return { error: 'Title must be 1 to 200 characters' };
      input.title = title;
    }
    if (!partial || body.kind !== undefined) {
      if (body.kind !== 'once' && body.kind !== 'daily') return { error: 'Kind must be once or daily' };
      input.kind = body.kind;
    }
    if (!partial || body.minutes !== undefined) {
      const minutes = readMinutes(body.minutes);
      if (minutes == null) return { error: 'Time must be a minute of the day' };
      input.minutes = minutes;
    }
    if (!partial || body.days !== undefined || body.kind === 'daily') {
      if ((body.kind ?? input.kind) === 'daily' || body.days !== undefined) {
        const days = readDays(body.days);
        if ((body.kind ?? input.kind) === 'daily' && days == null) {
          return { error: 'Choose at least one weekday' };
        }
        if (days != null) input.days = days;
      }
    }
    if (!partial || body.scheduledAt !== undefined || body.kind === 'once') {
      if ((body.kind ?? input.kind) === 'once' || body.scheduledAt !== undefined) {
        const scheduledAt = readTimestamp(body.scheduledAt);
        if ((body.kind ?? input.kind) === 'once' && scheduledAt == null) {
          return { error: 'A one-time reminder needs a date and time' };
        }
        if (scheduledAt != null) input.scheduledAt = scheduledAt;
      }
    }
    return { input };
  }

  async function handle(req, res) {
    const origin = allowOrigin(req.headers.origin);
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    const ip = req.socket.remoteAddress ?? 'unknown';

    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        json(res, 200, { ok: true });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/auth/signup') {
        const body = await readBody(req);
        const email = normalizeEmail(body.email);
        const password = readPassword(body.password);
        if (!email || !password) {
          json(res, 400, { error: 'Enter a valid email and a password of at least 8 characters' });
          return;
        }
        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (existing) {
          json(res, 409, { error: 'An account with that email already exists' });
          return;
        }
        const user = { id: randomUUID(), email };
        db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)').run(
          user.id,
          email,
          hashPassword(password),
          Date.now()
        );
        json(res, 201, { token: issueSession(user.id), user });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/auth/login') {
        if (tooManyLogins(ip)) {
          json(res, 429, { error: 'Too many sign-in attempts. Try again later.' });
          return;
        }
        recordLogin(ip);
        const body = await readBody(req);
        const email = normalizeEmail(body.email);
        const password = typeof body.password === 'string' ? body.password : '';
        const row = email ? db.prepare('SELECT * FROM users WHERE email = ?').get(email) : null;
        if (!row || !verifyPassword(password, row.password_hash)) {
          json(res, 401, { error: 'Email or password is incorrect' });
          return;
        }
        json(res, 200, { token: issueSession(row.id), user: { id: row.id, email: row.email } });
        return;
      }

      const user = userFromRequest(req);
      if (!user) {
        json(res, 401, { error: 'Sign in required' });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/auth/logout') {
        db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(user.token));
        json(res, 200, { ok: true });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/auth/me') {
        json(res, 200, { user: { id: user.id, email: user.email } });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/reminders') {
        json(res, 200, snapshot(user.id));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/reminders') {
        const body = await readBody(req);
        const parsed = parseReminderInput(body);
        if (parsed.error) {
          json(res, 400, { error: parsed.error });
          return;
        }
        const id = body.id == null ? randomUUID() : readId(body.id);
        if (!id) {
          json(res, 400, { error: 'Reminder id is invalid' });
          return;
        }
        const existing = db.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
        if (existing) {
          if (existing.user_id !== user.id) {
            json(res, 409, { error: 'Reminder id is already in use' });
            return;
          }
          json(res, 200, { reminder: publicReminder(existing) });
          return;
        }
        const now = Date.now();
        const kind = parsed.input.kind;
        db.prepare(
          `INSERT INTO reminders
            (id, user_id, title, kind, scheduled_at, minutes, days, created_at, updated_at, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
        ).run(
          id,
          user.id,
          parsed.input.title,
          kind,
          kind === 'once' ? parsed.input.scheduledAt : null,
          parsed.input.minutes,
          kind === 'daily' ? parsed.input.days : 0,
          now,
          now
        );
        const created = db.prepare('SELECT * FROM reminders WHERE id = ? AND user_id = ?').get(id, user.id);
        json(res, 201, { reminder: publicReminder(created) });
        return;
      }

      const reminderMatch = url.pathname.match(/^\/reminders\/([^/]+)$/);
      if (reminderMatch && (req.method === 'PATCH' || req.method === 'DELETE')) {
        const id = decodeURIComponent(reminderMatch[1]);
        const current = db.prepare('SELECT * FROM reminders WHERE id = ? AND user_id = ?').get(id, user.id);
        if (!current || current.completed_at != null) {
          json(res, 404, { error: 'Reminder not found' });
          return;
        }

        if (req.method === 'DELETE') {
          db.prepare('DELETE FROM reminders WHERE id = ? AND user_id = ?').run(id, user.id);
          json(res, 200, { ok: true });
          return;
        }

        const body = await readBody(req);
        const merged = {
          title: body.title ?? current.title,
          kind: body.kind ?? current.kind,
          minutes: body.minutes ?? current.minutes,
          days: body.days ?? current.days,
          scheduledAt: body.scheduledAt ?? current.scheduled_at,
        };
        const parsed = parseReminderInput(merged);
        if (parsed.error) {
          json(res, 400, { error: parsed.error });
          return;
        }
        db.prepare(
          `UPDATE reminders
           SET title = ?, kind = ?, scheduled_at = ?, minutes = ?, days = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`
        ).run(
          parsed.input.title,
          parsed.input.kind,
          parsed.input.kind === 'once' ? parsed.input.scheduledAt : null,
          parsed.input.minutes,
          parsed.input.kind === 'daily' ? parsed.input.days : 0,
          Date.now(),
          id,
          user.id
        );
        const updated = db.prepare('SELECT * FROM reminders WHERE id = ? AND user_id = ?').get(id, user.id);
        json(res, 200, { reminder: publicReminder(updated) });
        return;
      }

      const completeMatch = url.pathname.match(/^\/reminders\/([^/]+)\/complete$/);
      if (completeMatch && req.method === 'POST') {
        const id = decodeURIComponent(completeMatch[1]);
        const body = await readBody(req);
        const current = db.prepare('SELECT * FROM reminders WHERE id = ? AND user_id = ?').get(id, user.id);
        if (!current || current.completed_at != null) {
          json(res, 404, { error: 'Reminder not found' });
          return;
        }

        const scheduledFor =
          current.kind === 'once' ? current.scheduled_at : readTimestamp(body.scheduledFor);
        if (scheduledFor == null) {
          json(res, 400, { error: 'Choose which occurrence to complete' });
          return;
        }

        if (current.kind === 'daily') {
          const day = new Date(scheduledFor);
          const bit = [64, 1, 2, 4, 8, 16, 32][day.getDay()];
          if ((current.days & bit) === 0) {
            json(res, 400, { error: 'That day is not part of this habit' });
            return;
          }
          const expected = new Date(day);
          expected.setHours(Math.floor(current.minutes / 60), current.minutes % 60, 0, 0);
          if (expected.getTime() !== scheduledFor) {
            json(res, 400, { error: 'Occurrence time does not match this habit' });
            return;
          }
        }

        const completion = withTransaction(db, () => {
          const existing = db
            .prepare(
              `SELECT * FROM completions
               WHERE user_id = ? AND reminder_id = ? AND scheduled_for = ?`
            )
            .get(user.id, id, scheduledFor);
          if (existing) return existing;

          const row = {
            id: randomUUID(),
            user_id: user.id,
            reminder_id: id,
            title: current.title,
            kind: current.kind,
            scheduled_for: scheduledFor,
            completed_at: Date.now(),
          };
          db.prepare(
            `INSERT INTO completions
              (id, user_id, reminder_id, title, kind, scheduled_for, completed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).run(
            row.id,
            row.user_id,
            row.reminder_id,
            row.title,
            row.kind,
            row.scheduled_for,
            row.completed_at
          );
          if (current.kind === 'once') {
            db.prepare('UPDATE reminders SET completed_at = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
              row.completed_at,
              row.completed_at,
              id,
              user.id
            );
          }
          return row;
        });

        json(res, 200, { completion: publicCompletion(completion), snapshot: snapshot(user.id) });
        return;
      }

      json(res, 404, { error: 'Not found' });
    } catch (error) {
      const status = error && typeof error === 'object' && 'status' in error ? error.status : 500;
      const message = status === 500 ? 'Server error' : error.message;
      if (status === 500) console.error(error);
      if (!res.headersSent) json(res, status, { error: message });
    }
  }

  const server = createServer((req, res) => {
    handle(req, res);
  });

  return {
    db,
    server,
    close() {
      server.close();
      db.close();
    },
  };
}
