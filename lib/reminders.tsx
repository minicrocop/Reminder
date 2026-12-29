import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';

import {
  ApiError,
  clearHistory,
  completeReminder,
  createGroup,
  createReminder,
  deleteCompletion,
  deleteGroup,
  deleteReminder,
  fetchSnapshot,
  skipReminder,
  uncompleteReminder,
  updateGroup,
  updateReminder,
} from './api';
import { readCache, writeCache } from './cache';
import { syncHabitDay } from './habitDay';
import { rescheduleNotifications } from './notifications';
import { useSession } from './session';
import type { Group, Reminder, Snapshot } from './types';

type ReminderInput = {
  title: string;
  kind: Reminder['kind'];
  minutes: number;
  days: number;
  scheduledAt: number | null;
  groupId: string | null;
};

type RemindersValue = {
  snapshot: Snapshot;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  saveReminder: (input: ReminderInput, id?: string) => Promise<Reminder>;
  removeReminder: (id: string) => Promise<void>;
  removeHistory: (id: string) => Promise<void>;
  clearCompletedHistory: () => Promise<void>;
  checkReminder: (id: string, scheduledFor?: number) => Promise<void>;
  skipHabit: (id: string, scheduledFor: number) => Promise<void>;
  uncheckHabit: (id: string, scheduledFor: number) => Promise<void>;
  saveGroup: (input: { name: string; color: string }, id?: string) => Promise<Group>;
  createdGroupId: string | null;
  clearCreatedGroupId: () => void;
  removeGroup: (id: string) => Promise<void>;
};

const emptySnapshot: Snapshot = { reminders: [], completions: [], groups: [] };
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
  const [createdGroupId, setCreatedGroupId] = useState<string | null>(null);
  const refreshQueue = useRef(Promise.resolve());

  const applySnapshot = useCallback(
    async (next: Snapshot) => {
      const normalized = {
        ...next,
        groups: next.groups ?? [],
        completions: (next.completions ?? []).map((completion) => ({
          ...completion,
          status: completion.status === 'skipped' ? ('skipped' as const) : ('done' as const),
        })),
      };
      setSnapshot(normalized);
      let cacheError: unknown = null;
      if (user) {
        try {
          await writeCache(user.id, normalized);
        } catch (caught) {
          cacheError = caught;
        }
      }
      await rescheduleNotifications(normalized);
      if (cacheError) throw cacheError;
    },
    [user]
  );

  const refresh = useCallback(() => {
    const run = refreshQueue.current.then(async () => {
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
    });
    refreshQueue.current = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }, [applySnapshot, token, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncHabitDay();
        refresh();
      }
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
        try {
          await deleteReminder(token, id);
          await refresh();
          setError(null);
        } catch (caught) {
          if (caught instanceof ApiError) setError(caught.message);
          throw caught;
        }
      },
      removeHistory: async (id) => {
        if (!token) throw new Error('Sign in required');
        try {
          const result = await deleteCompletion(token, id);
          await applySnapshot(result.snapshot);
          setError(null);
        } catch (caught) {
          if (caught instanceof ApiError) setError(caught.message);
          throw caught;
        }
      },
      clearCompletedHistory: async () => {
        if (!token) throw new Error('Sign in required');
        try {
          const result = await clearHistory(token);
          await applySnapshot(result.snapshot);
          setError(null);
        } catch (caught) {
          if (caught instanceof ApiError) setError(caught.message);
          throw caught;
        }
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
      skipHabit: async (id, scheduledFor) => {
        if (!token) throw new Error('Sign in required');
        try {
          const result = await skipReminder(token, id, scheduledFor);
          await applySnapshot(result.snapshot);
          setError(null);
        } catch (caught) {
          if (caught instanceof ApiError) setError(caught.message);
          throw caught;
        }
      },
      uncheckHabit: async (id, scheduledFor) => {
        if (!token) throw new Error('Sign in required');
        try {
          const result = await uncompleteReminder(token, id, scheduledFor);
          await applySnapshot(result.snapshot);
          setError(null);
        } catch (caught) {
          if (caught instanceof ApiError) setError(caught.message);
          throw caught;
        }
      },
      createdGroupId,
      clearCreatedGroupId: () => setCreatedGroupId(null),
      saveGroup: async (input, id) => {
        if (!token) throw new Error('Sign in required');
        const result = id
          ? await updateGroup(token, id, input)
          : await createGroup(token, { ...input, id: newId() });
        await applySnapshot(result.snapshot);
        if (!id) setCreatedGroupId(result.group.id);
        return result.group;
      },
      removeGroup: async (id) => {
        if (!token) throw new Error('Sign in required');
        const result = await deleteGroup(token, id);
        await applySnapshot(result.snapshot);
      },
    }),
    [applySnapshot, createdGroupId, error, loading, refresh, snapshot, token]
  );

  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>;
}

export function useReminders() {
  const value = use(RemindersContext);
  if (!value) throw new Error('useReminders must be used within RemindersProvider');
  return value;
}
