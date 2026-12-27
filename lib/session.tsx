import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { ApiError, deleteAccount, fetchMe, signIn, signInWithProvider, signOut, signUp } from './api';
import { clearCache } from './cache';
import { readToken, writeToken } from './storage';
import type { User } from './types';

type SessionValue = {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithProvider: (provider: 'google' | 'apple', idToken: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await readToken();
        if (!stored) return;
        const me = await fetchMe(stored);
        if (!cancelled) {
          setToken(stored);
          setUser(me.user);
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await writeToken(null);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const applySession = useCallback(async (nextToken: string, nextUser: User) => {
    await writeToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      user,
      token,
      isLoading,
      signIn: async (email, password) => {
        const result = await signIn(email, password);
        await applySession(result.token, result.user);
      },
      signInWithProvider: async (provider, idToken) => {
        const result = await signInWithProvider(provider, idToken);
        await applySession(result.token, result.user);
      },
      signUp: async (email, password) => {
        const result = await signUp(email, password);
        await applySession(result.token, result.user);
      },
      signOut: async () => {
        if (token) {
          try {
            await signOut(token);
          } catch {
            // Local sign-out still proceeds if the server is unreachable.
          }
        }
        await writeToken(null);
        await clearCache();
        setToken(null);
        setUser(null);
      },
      deleteAccount: async (password) => {
        if (!token) throw new Error('Sign in required');
        await deleteAccount(token, password);
        await writeToken(null);
        await clearCache();
        setToken(null);
        setUser(null);
      },
    }),
    [applySession, isLoading, token, user]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used within SessionProvider');
  return value;
}
