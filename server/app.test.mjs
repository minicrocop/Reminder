import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createApp } from './app.mjs';
import { oauthAudiences } from './oauth.mjs';

async function withServer(run, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'reminders-'));
  const app = createApp({ dbPath: join(dir, 'test.db'), ...options });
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
    assert.equal(completed.data.snapshot.completions[0].status, 'done');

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

    const completionId = completed.data.snapshot.completions[0].id;
    const other = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'other-history@example.com', password: 'password1' },
    });
    const stolen = await request(`/completions/${completionId}`, {
      method: 'DELETE',
      token: other.data.token,
    });
    assert.equal(stolen.status, 404);

    const removed = await request(`/completions/${completionId}`, {
      method: 'DELETE',
      token: account.data.token,
    });
    assert.equal(removed.status, 200);
    assert.equal(removed.data.snapshot.completions.length, 0);
  });
});

test('clearing history and deleting an account stay scoped to that user', async () => {
  await withServer(async ({ request }) => {
    const account = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'settings@example.com', password: 'password1' },
    });
    const created = await request('/reminders', {
      method: 'POST',
      token: account.data.token,
      body: { title: 'Pay rent', kind: 'once', minutes: 9 * 60, scheduledAt: Date.now() - 1000 },
    });
    await request(`/reminders/${created.data.reminder.id}/complete`, {
      method: 'POST',
      token: account.data.token,
      body: {},
    });
    const habit = await request('/reminders', {
      method: 'POST',
      token: account.data.token,
      body: { title: 'Walk', kind: 'daily', minutes: 8 * 60, days: 127 },
    });
    const scheduledFor = new Date();
    scheduledFor.setHours(8, 0, 0, 0);
    await request(`/reminders/${habit.data.reminder.id}/complete`, {
      method: 'POST',
      token: account.data.token,
      body: { scheduledFor: scheduledFor.getTime() },
    });

    const cleared = await request('/completions', { method: 'DELETE', token: account.data.token });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.data.snapshot.completions.length, 1);
    assert.equal(cleared.data.snapshot.completions[0].kind, 'daily');

    const wrong = await request('/auth/delete', {
      method: 'POST',
      token: account.data.token,
      body: { password: 'wrong-password' },
    });
    assert.equal(wrong.status, 401);

    const deleted = await request('/auth/delete', {
      method: 'POST',
      token: account.data.token,
      body: { password: 'password1' },
    });
    assert.equal(deleted.status, 200);

    const me = await request('/auth/me', { token: account.data.token });
    assert.equal(me.status, 401);
  });
});

test('default groups seed, custom groups stay scoped, and completions keep the group', async () => {
  await withServer(async ({ request }) => {
    const alice = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'groups@example.com', password: 'password1' },
    });
    const bob = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'other-groups@example.com', password: 'password1' },
    });

    const listed = await request('/reminders', { token: alice.data.token });
    assert.deepEqual(
      listed.data.groups.map((group) => group.name),
      ['Personal', 'Work', 'Shopping', 'Health']
    );

    const personal = listed.data.groups.find((group) => group.name === 'Personal');
    const created = await request('/reminders', {
      method: 'POST',
      token: alice.data.token,
      body: {
        title: 'Buy milk',
        kind: 'once',
        minutes: 9 * 60,
        scheduledAt: Date.now() + 60_000,
        groupId: personal.id,
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.reminder.groupId, personal.id);

    const stolen = await request('/reminders', {
      method: 'POST',
      token: bob.data.token,
      body: {
        title: 'Nope',
        kind: 'once',
        minutes: 9 * 60,
        scheduledAt: Date.now() + 60_000,
        groupId: personal.id,
      },
    });
    assert.equal(stolen.status, 400);

    const custom = await request('/groups', {
      method: 'POST',
      token: alice.data.token,
      body: { name: 'Travel', color: '#3366FF' },
    });
    assert.equal(custom.status, 201);
    assert.equal(custom.data.group.color, '#3366FF');

    const completed = await request(`/reminders/${created.data.reminder.id}/complete`, {
      method: 'POST',
      token: alice.data.token,
      body: {},
    });
    assert.equal(completed.data.snapshot.completions[0].groupName, 'Personal');
    assert.equal(completed.data.snapshot.completions[0].groupColor, '#3AA37B');

    const removed = await request(`/groups/${personal.id}`, {
      method: 'DELETE',
      token: alice.data.token,
    });
    assert.equal(removed.status, 200);
    assert.equal(
      removed.data.snapshot.groups.some((group) => group.id === personal.id),
      false
    );
    assert.equal(removed.data.snapshot.completions[0].groupName, 'Personal');
  });
});

test('skipping a habit records a skipped completion and stays scoped', async () => {
  await withServer(async ({ request }) => {
    const account = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'skip@example.com', password: 'password1' },
    });
    const created = await request('/reminders', {
      method: 'POST',
      token: account.data.token,
      body: { title: 'Walk', kind: 'daily', minutes: 8 * 60, days: 127 },
    });
    const scheduledFor = new Date();
    scheduledFor.setHours(8, 0, 0, 0);

    const skipped = await request(`/reminders/${created.data.reminder.id}/skip`, {
      method: 'POST',
      token: account.data.token,
      body: { scheduledFor: scheduledFor.getTime() },
    });
    assert.equal(skipped.status, 200);
    assert.equal(skipped.data.snapshot.completions[0].status, 'skipped');
    assert.equal(skipped.data.snapshot.reminders.length, 1);

    const other = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'other-skip@example.com', password: 'password1' },
    });
    const stolen = await request(`/reminders/${created.data.reminder.id}/skip`, {
      method: 'POST',
      token: other.data.token,
      body: { scheduledFor: scheduledFor.getTime() },
    });
    assert.equal(stolen.status, 404);

    const done = await request(`/reminders/${created.data.reminder.id}/complete`, {
      method: 'POST',
      token: account.data.token,
      body: { scheduledFor: scheduledFor.getTime() },
    });
    assert.equal(done.status, 200);
    assert.equal(done.data.snapshot.completions.length, 1);
    assert.equal(done.data.snapshot.completions[0].status, 'done');

    const stolenUncheck = await request(`/reminders/${created.data.reminder.id}/uncomplete`, {
      method: 'POST',
      token: other.data.token,
      body: { scheduledFor: scheduledFor.getTime() },
    });
    assert.equal(stolenUncheck.status, 404);

    const unchecked = await request(`/reminders/${created.data.reminder.id}/uncomplete`, {
      method: 'POST',
      token: account.data.token,
      body: { scheduledFor: scheduledFor.getTime() },
    });
    assert.equal(unchecked.status, 200);
    assert.equal(unchecked.data.snapshot.completions.length, 0);
    assert.equal(unchecked.data.snapshot.reminders.length, 1);
  });
});

test('google audiences come from the configured client IDs', () => {
  const audiences = oauthAudiences({
    GOOGLE_CLIENT_IDS: 'web-client.apps.googleusercontent.com, ios-client.apps.googleusercontent.com',
  });
  assert.deepEqual(audiences.google, [
    'web-client.apps.googleusercontent.com',
    'ios-client.apps.googleusercontent.com',
  ]);
});

test('google and apple sign-in create a session and stay scoped', async () => {
  await withServer(
    async ({ request }) => {
      const missing = await request('/auth/oauth', {
        method: 'POST',
        body: { provider: 'google', idToken: 'bad-token-value-that-is-long-enough' },
      });
      assert.equal(missing.status, 401);

      const google = await request('/auth/oauth', {
        method: 'POST',
        body: { provider: 'google', idToken: 'google-token-for-sam-example-com' },
      });
      assert.equal(google.status, 200);
      assert.equal(google.data.user.email, 'sam@example.com');
      assert.equal(google.data.user.hasPassword, false);

      const again = await request('/auth/oauth', {
        method: 'POST',
        body: { provider: 'google', idToken: 'google-token-for-sam-example-com' },
      });
      assert.equal(again.status, 200);
      assert.equal(again.data.user.id, google.data.user.id);

      const apple = await request('/auth/oauth', {
        method: 'POST',
        body: { provider: 'apple', idToken: 'apple-token-for-sam-example-com' },
      });
      assert.equal(apple.status, 200);
      assert.equal(apple.data.user.id, google.data.user.id);

      const outsider = await request('/reminders', { token: google.data.token });
      assert.equal(outsider.status, 200);
      assert.equal(outsider.data.reminders.length, 0);

      const deleted = await request('/auth/delete', {
        method: 'POST',
        token: google.data.token,
        body: {},
      });
      assert.equal(deleted.status, 200);
    },
    {
      verifyOAuth: async (provider, idToken) => {
        if (provider === 'google' && idToken === 'google-token-for-sam-example-com') {
          return { subject: 'google-sam', email: 'sam@example.com' };
        }
        if (provider === 'apple' && idToken === 'apple-token-for-sam-example-com') {
          return { subject: 'apple-sam', email: 'sam@example.com' };
        }
        const error = new Error('Sign-in token is invalid');
        error.status = 401;
        throw error;
      },
    }
  );
});

test('a user can add 50 custom groups and no more', async () => {
  await withServer(async ({ request }) => {
    const account = await request('/auth/signup', {
      method: 'POST',
      body: { email: 'many-groups@example.com', password: 'password1' },
    });
    for (let index = 1; index <= 50; index += 1) {
      const created = await request('/groups', {
        method: 'POST',
        token: account.data.token,
        body: { name: `Group ${index}`, color: '#112233' },
      });
      assert.equal(created.status, 201);
    }
    const extra = await request('/groups', {
      method: 'POST',
      token: account.data.token,
      body: { name: 'Group 51', color: '#112233' },
    });
    assert.equal(extra.status, 400);
  });
});
