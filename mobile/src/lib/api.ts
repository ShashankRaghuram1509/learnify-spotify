import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthResponse } from './types';

/**
 * The API gateway. EXPO_PUBLIC_API_URL wins; otherwise development builds use port 8080 on the machine
 * that serves the JavaScript bundle, so Expo Go on a phone, emulators and the web build all reach a
 * backend started with `docker compose up` without extra setup.
 */
function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:8080`;
  }
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:8080` : 'http://localhost:8080';
}

export const API_URL = resolveApiUrl();

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const fields = Object.values(error.fieldErrors);
    return fields.length > 0 && error.message === 'Validation failed' ? fields.join('\n') : error.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}

// ---- Session tokens: the refresh token is persisted, the access token lives in memory. ----

const REFRESH_KEY = 'learnify.refreshToken';

const tokenStore = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(REFRESH_KEY);
    }
    return SecureStore.getItemAsync(REFRESH_KEY);
  },
  async set(value: string | null): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        if (value) localStorage.setItem(REFRESH_KEY, value);
        else localStorage.removeItem(REFRESH_KEY);
      }
      return;
    }
    if (value) {
      await SecureStore.setItemAsync(REFRESH_KEY, value);
    } else {
      await SecureStore.deleteItemAsync(REFRESH_KEY);
    }
  },
};

let accessToken: string | null = null;
let accessExpiresAt = 0;
let refreshToken: string | null = null;
let refreshing: Promise<AuthResponse | null> | null = null;
let sessionListener: ((session: AuthResponse | null) => void) | null = null;
/** Server clock minus device clock, from the Date header; keeps test timers honest on badly set phones. */
let clockOffsetMs = 0;

export function serverNow(): number {
  return Date.now() + clockOffsetMs;
}

export function onSessionChange(listener: (session: AuthResponse | null) => void) {
  sessionListener = listener;
}

export async function storeSession(session: AuthResponse | null): Promise<void> {
  accessToken = session?.accessToken ?? null;
  accessExpiresAt = session ? Date.now() + session.expiresIn * 1000 : 0;
  refreshToken = session?.refreshToken ?? null;
  await tokenStore.set(refreshToken);
}

/** Restores the saved session at start-up. Returns null when there is none or it has expired. */
export async function restoreSession(): Promise<AuthResponse | null> {
  refreshToken = await tokenStore.get();
  if (!refreshToken) {
    return null;
  }
  return refreshSession();
}

function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshing) {
    const token = refreshToken;
    refreshing = (async () => {
      if (!token) {
        return null;
      }
      try {
        const session = await request<AuthResponse>('/api/auth/refresh', {
          method: 'POST',
          body: { refreshToken: token },
          auth: false,
        });
        await storeSession(session);
        sessionListener?.(session);
        return session;
      } catch (error) {
        // A network failure keeps the session for a retry; a rejected token ends it.
        if (error instanceof ApiError && error.status > 0) {
          await storeSession(null);
          sessionListener?.(null);
          return null;
        }
        throw error;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

/** A valid access token, refreshed first when it is about to expire. */
export async function getAccessToken(): Promise<string | null> {
  if (accessToken && Date.now() < accessExpiresAt - 30_000) {
    return accessToken;
  }
  if (!refreshToken) {
    return null;
  }
  const session = await refreshSession();
  return session?.accessToken ?? null;
}

export async function logout(): Promise<void> {
  const token = refreshToken;
  await storeSession(null);
  if (token) {
    request('/api/auth/logout', { method: 'POST', body: { refreshToken: token }, auth: false }).catch(() => undefined);
  }
}

// ---- Requests ----

type Query = Record<string, string | number | boolean | null | undefined | string[]>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** Send the access token (default true). */
  auth?: boolean;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Query): string {
  const params: string[] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    const values = Array.isArray(value) ? value : [value];
    for (const v of values) {
      params.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
    }
  }
  return `${API_URL}${path}${params.length ? `?${params.join('&')}` : ''}`;
}

async function request<T>(path: string, options: RequestOptions = {}, retried = false): Promise<T> {
  const { method = 'GET', body, query, auth = true, signal } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = await getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') {
      throw error;
    }
    throw new ApiError(0, "Can't reach Learnify. Check your connection and try again.");
  }
  const serverDate = response.headers.get('date');
  if (serverDate) {
    const parsed = Date.parse(serverDate);
    if (!Number.isNaN(parsed)) {
      clockOffsetMs = parsed - Date.now();
    }
  }
  if (response.status === 401 && auth && !retried && refreshToken) {
    accessToken = null;
    const session = await refreshSession();
    if (session) {
      return request<T>(path, options, true);
    }
  }
  if (!response.ok) {
    let message = response.statusText || `Request failed (${response.status})`;
    let fieldErrors: Record<string, string> = {};
    try {
      const problem = await response.json();
      message = problem.detail || problem.title || message;
      fieldErrors = problem.errors ?? {};
    } catch {
      // not JSON
    }
    throw new ApiError(response.status, message, fieldErrors);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const type = response.headers.get('content-type') ?? '';
  return (type.includes('json') ? response.json() : response.text()) as Promise<T>;
}

export const api = {
  get: <T>(path: string, query?: Query, options?: Omit<RequestOptions, 'method' | 'query'>) =>
    request<T>(path, { ...options, query }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'POST', body: body ?? {} }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'PUT', body: body ?? {} }),
  delete: <T = void>(path: string, options?: Omit<RequestOptions, 'method'>) =>
    request<T>(path, { ...options, method: 'DELETE' }),
};

/** GET that maps 404 to null, for "do I have one?" lookups. */
export async function getOrNull<T>(path: string, query?: Query): Promise<T | null> {
  try {
    return await api.get<T>(path, query);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}
