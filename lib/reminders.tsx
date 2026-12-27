import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';

import {
  ApiError,
  completeReminder,
  createReminder,
  deleteReminder,
  fetchSnapshot,
  updateReminder,
} from './api';
import { readCache, writeCache } from './cache';
import { rescheduleNotifications } from './notifications';
import { useSession } from './session';
import type { Reminder, Snapshot } from './types';

type ReminderInput = {
  title: string;
  kind: Reminder['kind'];
  minutes: number;
  days: number;
  scheduledAt: number | null;
};

type RemindersValue = {
  snapshot: Snapshot;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  saveReminder: (input: ReminderInput, id?: string) => Promise<Reminder>;
  removeReminder: (id: string) => Promise<void>;
  checkReminder: (id: string, scheduledFor?: number) => Promise<void>;
};

const emptySnapshot: Snapshot = { reminders: [], completions: [] };
const RemindersContext = createContext<RemindersValue | null>(null);

function newId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function RemindersProvider({ children }: PropsWithChildren) {
  const { token, user } = useSession();
  const [snapshot, setSnapshot] = useState<Snapshot>(emptySnapshot);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applySnapshot = useCallback(
    async (next: Snapshot) => {
      setSnapshot(next);
      if (user) await writeCache(user.id, next);
      await rescheduleNotifications(next);
    },
    [user]
  );

  const refresh = useCallback(async () => {
    if (!token || !user) {
      setSnapshot(emptySnapshot);
      return;
    }
    setLoading(true);
    try {
      const next = await fetchSnapshot(token);
      await applySnapshot(next);
      setError(null);
    } catch (caught) {
      const cached = await readCache(user.id);
      if (cached) {
        setSnapshot(cached);
        await rescheduleNotifications(cached);
      }
      setError(caught instanceof Error ? caught.message : 'Could not load reminders');
    } finally {
      setLoading(false);
    }
  }, [applySnapshot, token, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const value = useMemo<RemindersValue>(
    () => ({
      snapshot,
      loading,
      error,
      refresh,
      saveReminder: async (input, id) => {
        if (!token) throw new Error('Sign in required');
        const reminder = id
          ? (await updateReminder(token, id, input)).reminder
          : (await createReminder(token, { ...input, id: newId() })).reminder;
        await refresh();
        return reminder;
      },
      removeReminder: async (id) => {
        if (!token) throw new Error('Sign in required');
        await deleteReminder(token, id);
        await refresh();
      },
      checkReminder: async (id, scheduledFor) => {
        if (!token) throw new Error('Sign in required');
        try {
          const result = await completeReminder(token, id, scheduledFor);
          await applySnapshot(result.snapshot);
          setError(null);
        } catch (caught) {
          if (caught instanceof ApiError) setError(caught.message);
          throw caught;
        }
      },
    }),
    [applySnapshot, error, loading, refresh, snapshot, token]
  );

  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>;
}

export function useReminders() {
  const value = use(RemindersContext);
  if (!value) throw new Error('useReminders must be used within RemindersProvider');
  return value;
}
