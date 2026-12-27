import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createApp } from './app.mjs';

async function withServer(run) {
  const dir = mkdtempSync(join(tmpdir(), 'reminders-'));
  const app = createApp({ dbPath: join(dir, 'test.db') });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const base = `http://127.0.0.1:${port}`;

  async function request(path, { method = 'GET', token, body } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    return { status: response.status, data };
  }

  try {
    await run({ request, app });
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    app.db.close();
  }
}

test('signup, login, and isolated reminder access', async () => {
  await withServer(async ({ request }) => {
    const alice = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'Alice@Example.com', password: 'password1' },
    });
    assert.equal(alice.status, 201);
    assert.equal(alice.data.user.email, 'alice@example.com');

    const bob = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'bob@example.com', password: 'password1' },
    });
    assert.equal(bob.status, 201);

    const created = await request('/reminders', {
      method: 'POST',
      token: alice.data.token,
      body: {
        title: 'Pay rent',
        kind: 'once',
        minutes: 9 * 60,
        scheduledAt: Date.now() + 60_000,
      },
    });
    assert.equal(created.status, 201);

    const aliceList = await request('/reminders', { token: alice.data.token });
    assert.equal(aliceList.data.reminders.length, 1);

    const bobList = await request('/reminders', { token: bob.data.token });
    assert.equal(bobList.data.reminders.length, 0);

    const stolen = await request(`/reminders/${created.data.reminder.id}`, {
      method: 'DELETE',
      token: bob.data.token,
    });
    assert.equal(stolen.status, 404);

    const anonymous = await request('/reminders');
    assert.equal(anonymous.status, 401);
  });
});

test('rejects bad credentials and short passwords', async () => {
  await withServer(async ({ request }) => {
    const short = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'sam@example.com', password: 'short' },
    });
    assert.equal(short.status, 400);

    await request('/auth/signup', {
      method: 'POST',
      body: { email: 'sam@example.com', password: 'password1' },
    });
    const bad = await request('/auth/login', {
      method: 'POST',
      body: { email: 'sam@example.com', password: 'wrong-password' },
    });
    assert.equal(bad.status, 401);
  });
});

test('daily habit requires weekdays and completing today writes history', async () => {
  await withServer(async ({ request }) => {
    const account = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'habit@example.com', password: 'password1' },
    });
    const token = account.data.token;

    const missingDays = await request('/reminders', {
      method: 'POST',
      token,
      body: { title: 'Walk', kind: 'daily', minutes: 8 * 60, days: 0 },
    });
    assert.equal(missingDays.status, 400);

    const created = await request('/reminders', {
      method: 'POST',
      token,
      body: { title: 'Walk', kind: 'daily', minutes: 8 * 60, days: 127 },
    });
    assert.equal(created.status, 201);

    const now = new Date();
    const scheduledFor = new Date(now);
    scheduledFor.setHours(8, 0, 0, 0);

    const completed = await request(`/reminders/${created.data.reminder.id}/complete`, {
      method: 'POST',
      token,
      body: { scheduledFor: scheduledFor.getTime() },
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.data.snapshot.reminders.length, 1);
    assert.equal(completed.data.snapshot.completions.length, 1);
    assert.equal(completed.data.snapshot.completions[0].title, 'Walk');
    assert.equal(completed.data.snapshot.completions[0].scheduledFor, scheduledFor.getTime());

    const again = await request(`/reminders/${created.data.reminder.id}/complete`, {
      method: 'POST',
      token,
      body: { scheduledFor: scheduledFor.getTime() },
    });
    assert.equal(again.status, 200);
    assert.equal(again.data.snapshot.completions.length, 1);
  });
});

test('one-time completion leaves the active list and stays in history', async () => {
  await withServer(async ({ request }) => {
    const account = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'once@example.com', password: 'password1' },
    });
    const scheduledAt = Date.now() - 60_000;
    const created = await request('/reminders', {
      method: 'POST',
      token: account.data.token,
      body: { title: 'Call', kind: 'once', minutes: 12 * 60, scheduledAt },
    });
    const completed = await request(`/reminders/${created.data.reminder.id}/complete`, {
      method: 'POST',
      token: account.data.token,
      body: {},
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.data.snapshot.reminders.length, 0);
    assert.equal(completed.data.snapshot.completions[0].scheduledFor, scheduledAt);
  });
});
