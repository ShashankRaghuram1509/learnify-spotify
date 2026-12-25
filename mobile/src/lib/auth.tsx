import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { api, logout, onSessionChange, restoreSession, storeSession } from './api';
import { clearDrafts } from './drafts';
import { unregisterPush } from './push';
import type { AuthResponse, Role, User } from './types';

/** unreachable: there is a saved session, but the server could not be asked about it yet. */
type Status = 'loading' | 'signedOut' | 'signedIn' | 'unreachable';

interface AuthContextValue {
  status: Status;
  user: User | null;
  /** The role that decides which home and tabs the user sees. */
  role: Role;
  signIn(email: string, password: string): Promise<void>;
  signUp(fullName: string, email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Deletes the account and everything personal in it, then signs out. */
  deleteAccount(password: string): Promise<void>;
  /** Tries the saved session again after the server could not be reached. */
  retry(): void;
  /** Reloads the profile, e.g. after a plan purchase. */
  refreshUser(): Promise<User | null>;
  setUser(user: User): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function primaryRole(user: User | null): Role {
  if (user?.roles.includes('admin')) return 'admin';
  if (user?.roles.includes('teacher')) return 'teacher';
  return 'student';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const userId = useRef<string | null>(null);

  const apply = useCallback(
    (session: AuthResponse | null) => {
      const id = session?.user.id ?? null;
      if (id !== userId.current) {
        // Nothing loaded for one person may be shown to the next (another tab can switch accounts too).
        queryClient.clear();
        userId.current = id;
      }
      setUser(session?.user ?? null);
      setStatus(session ? 'signedIn' : 'signedOut');
    },
    [queryClient],
  );

  const restore = useCallback(() => {
    restoreSession()
      .then(apply)
      .catch(() => setStatus('unreachable'));
  }, [apply]);

  useEffect(() => {
    onSessionChange(apply);
    restore();
  }, [apply, restore]);

  const start = useCallback(
    async (session: AuthResponse) => {
      await storeSession(session);
      apply(session);
    },
    [apply],
  );

  const signIn = useCallback(
    async (email: string, password: string) =>
      start(await api.post<AuthResponse>('/api/auth/login', { email: email.trim(), password }, { auth: false })),
    [start],
  );

  const signUp = useCallback(
    async (fullName: string, email: string, password: string) =>
      start(
        await api.post<AuthResponse>(
          '/api/auth/register',
          { fullName: fullName.trim(), email: email.trim(), password },
          { auth: false },
        ),
      ),
    [start],
  );

  const signOut = useCallback(async () => {
    await unregisterPush();
    await logout();
    await clearDrafts();
    apply(null);
  }, [apply]);

  const deleteAccount = useCallback(
    async (password: string) => {
      await api.post('/api/users/me/delete', { password });
      await storeSession(null);
      await clearDrafts();
      apply(null);
    },
    [apply],
  );

  const retry = useCallback(() => {
    setStatus('loading');
    restore();
  }, [restore]);

  const refreshUser = useCallback(async () => {
    const fresh = await api.get<User>('/api/users/me');
    setUser(fresh);
    return fresh;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, role: primaryRole(user), signIn, signUp, signOut, deleteAccount, retry, refreshUser, setUser }),
    [status, user, signIn, signUp, signOut, deleteAccount, retry, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}

/**
 * The signed-in user, for screens behind the sign-in guard. While signing out those screens may render
 * once more before they unmount, so the last known user is kept for that render.
 */
export function useUser(): User {
  const { user } = useAuth();
  const [last, setLast] = useState(user);
  if (user && user !== last) {
    setLast(user); // remember it for the render after sign-out
  }
  const current = user ?? last;
  if (!current) {
    throw new Error('No signed-in user');
  }
  return current;
}

/** Whether the user's plan includes instructor chat, live sessions and the AI assistant. */
export function hasMentoring(user: User): boolean {
  if (user.roles.includes('teacher') || user.roles.includes('admin')) return true;
  return user.subscription.active && /premium/i.test(user.subscription.tier ?? '');
}
