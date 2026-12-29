import { Platform } from 'react-native';

import type { Completion, Group, Reminder, Snapshot, User } from './types';

// Web talks to the page origin so Metro can forward account requests to the API.
// Native still calls the local account server directly.
const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : 'http://127.0.0.1:8787');

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: { method?: string; token?: string | null; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the reminders server');
  }

  const data = (await response.json().catch(() => null)) as ({ error?: string } & T) | null;
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? 'The reminders server returned an unexpected response');
  }
  if (!data) {
    throw new ApiError(response.status, 'The reminders server returned an unexpected response');
  }
  return data;
}

export function signUp(email: string, password: string) {
  return request<{ token: string; user: User }>('/auth/signup', {
    method: 'POST',
    body: { email, password },
  });
}

export function signIn(email: string, password: string) {
  return request<{ token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function signInWithProvider(provider: 'google' | 'apple', idToken: string) {
  return request<{ token: string; user: User }>('/auth/oauth', {
    method: 'POST',
    body: { provider, idToken },
  });
}

export function signOut(token: string) {
  return request<{ ok: boolean }>('/auth/logout', { method: 'POST', token });
}

export function deleteAccount(token: string, password: string) {
  return request<{ ok: boolean }>('/auth/delete', { method: 'POST', token, body: { password } });
}

export function fetchMe(token: string) {
  return request<{ user: User }>('/auth/me', { token });
}

export function fetchSnapshot(token: string) {
  return request<Snapshot>('/reminders', { token });
}

export function createReminder(
  token: string,
  body: {
    id: string;
    title: string;
    kind: Reminder['kind'];
    minutes: number;
    days: number;
    scheduledAt: number | null;
    groupId: string | null;
  }
) {
  return request<{ reminder: Reminder }>('/reminders', { method: 'POST', token, body });
}

export function updateReminder(
  token: string,
  id: string,
  body: {
    title: string;
    kind: Reminder['kind'];
    minutes: number;
    days: number;
    scheduledAt: number | null;
    groupId: string | null;
  }
) {
  return request<{ reminder: Reminder }>(`/reminders/${id}`, { method: 'PATCH', token, body });
}

export function deleteReminder(token: string, id: string) {
  return request<{ ok: boolean }>(`/reminders/${id}`, { method: 'DELETE', token });
}

export function completeReminder(token: string, id: string, scheduledFor?: number) {
  return request<{ completion: Completion; snapshot: Snapshot }>(`/reminders/${id}/complete`, {
    method: 'POST',
    token,
    body: scheduledFor == null ? {} : { scheduledFor },
  });
}

export function skipReminder(token: string, id: string, scheduledFor: number) {
  return request<{ completion: Completion; snapshot: Snapshot }>(`/reminders/${id}/skip`, {
    method: 'POST',
    token,
    body: { scheduledFor },
  });
}

export function uncompleteReminder(token: string, id: string, scheduledFor: number) {
  return request<{ snapshot: Snapshot }>(`/reminders/${id}/uncomplete`, {
    method: 'POST',
    token,
    body: { scheduledFor },
  });
}

export function deleteCompletion(token: string, id: string) {
  return request<{ snapshot: Snapshot }>(`/completions/${id}`, { method: 'DELETE', token });
}

export function clearHistory(token: string) {
  return request<{ snapshot: Snapshot }>('/completions', { method: 'DELETE', token });
}

export function createGroup(token: string, body: { id: string; name: string; color: string }) {
  return request<{ group: Group; snapshot: Snapshot }>('/groups', { method: 'POST', token, body });
}

export function updateGroup(token: string, id: string, body: { name: string; color: string }) {
  return request<{ group: Group; snapshot: Snapshot }>(`/groups/${id}`, { method: 'PATCH', token, body });
}

export function deleteGroup(token: string, id: string) {
  return request<{ snapshot: Snapshot }>(`/groups/${id}`, { method: 'DELETE', token });
}
