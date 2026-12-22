import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { api, logout, onSessionChange, restoreSession, storeSession } from './api';
import type { AuthResponse, Role, User } from './types';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: Status;
  user: User | null;
  /** The role that decides which home and tabs the user sees. */
  role: Role;
  signIn(email: string, password: string): Promise<void>;
  signUp(fullName: string, email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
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

  const apply = useCallback((session: AuthResponse | null) => {
    setUser(session?.user ?? null);
    setStatus(session ? 'signedIn' : 'signedOut');
  }, []);

  useEffect(() => {
    onSessionChange((session) => {
      if (!session) {
        queryClient.clear();
      }
      apply(session);
    });
    restoreSession()
      .then(apply)
      // Offline at start-up: show sign-in; the saved session is kept for the next launch.
      .catch(() => setStatus('signedOut'));
  }, [apply, queryClient]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const session = await api.post<AuthResponse>('/api/auth/login', { email: email.trim(), password }, { auth: false });
      await storeSession(session);
      queryClient.clear();
      apply(session);
    },
    [apply, queryClient],
  );

  const signUp = useCallback(
    async (fullName: string, email: string, password: string) => {
      const session = await api.post<AuthResponse>(
        '/api/auth/register',
        { fullName: fullName.trim(), email: email.trim(), password },
        { auth: false },
      );
      await storeSession(session);
      queryClient.clear();
      apply(session);
    },
    [apply, queryClient],
  );

  const signOut = useCallback(async () => {
    await logout();
    queryClient.clear();
    apply(null);
  }, [apply, queryClient]);

  const refreshUser = useCallback(async () => {
    const fresh = await api.get<User>('/api/users/me');
    setUser(fresh);
    return fresh;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, role: primaryRole(user), signIn, signUp, signOut, refreshUser, setUser }),
    [status, user, signIn, signUp, signOut, refreshUser],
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
