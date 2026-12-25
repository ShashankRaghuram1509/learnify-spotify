import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ReactNode, useEffect } from 'react';
import { AppState } from 'react-native';

import { API_URL, getAccessToken } from './api';
import { useAuth } from './auth';
import { openLink } from './navigation';
import { listenToPush, registerPush } from './push';
import { keys } from './queries';

/** Close code of the server when the access token has expired. */
const SIGN_IN_AGAIN = 4401;

/**
 * Keeps one WebSocket open while the app is signed in and on screen. The server only sends short signals ("a message
 * arrived in this conversation"); the data itself is then loaded through the normal API, so nothing depends on the
 * socket: without it, screens refresh on their own a little later.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const queryClient = useQueryClient();
  const signedIn = status === 'signedIn';

  useEffect(() => {
    if (!signedIn) return;
    let socket: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;

    const refresh = (type: string, id: string | undefined) => {
      if (type === 'message') {
        queryClient.invalidateQueries({ queryKey: keys.conversations });
        if (id) queryClient.invalidateQueries({ queryKey: keys.messages(id) });
      } else if (type === 'session') {
        queryClient.invalidateQueries({ queryKey: ['sessions'] });
      } else if (type === 'notification') {
        queryClient.invalidateQueries({ queryKey: keys.notifications });
      } else {
        return;
      }
      queryClient.invalidateQueries({ queryKey: keys.unread });
    };

    const connectLater = () => {
      if (stopped || AppState.currentState === 'background') return;
      clearTimeout(timer);
      timer = setTimeout(connect, Math.min(60_000, 1_000 * 2 ** attempt++) * (0.7 + Math.random() * 0.6));
    };

    const connect = async () => {
      clearTimeout(timer);
      if (stopped || socket) return;
      let token: string | null;
      try {
        token = await getAccessToken();
      } catch {
        connectLater();
        return;
      }
      if (stopped || socket || !token) return;
      const current = new WebSocket(`${API_URL.replace(/^http/, 'ws')}/api/realtime`);
      socket = current;
      let missed = attempt > 0;
      current.onopen = () => current.send(JSON.stringify({ type: 'auth', token }));
      current.onmessage = (event) => {
        let signal: { type?: string; id?: string };
        try {
          signal = JSON.parse(String(event.data));
        } catch {
          return;
        }
        if (signal.type === 'ready') {
          attempt = 0;
          if (missed) {
            // Whatever happened while disconnected.
            missed = false;
            for (const queryKey of [['chat'], keys.notifications, keys.unread, ['sessions']]) {
              queryClient.invalidateQueries({ queryKey });
            }
          }
        } else if (signal.type) {
          refresh(signal.type, signal.id);
        }
      };
      current.onclose = (event) => {
        if (socket !== current) return;
        socket = null;
        if (event.code === SIGN_IN_AGAIN) attempt = 0;
        connectLater();
      };
    };

    connect();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !socket) {
        attempt = Math.min(attempt, 1);
        connect();
      } else if (state === 'background') {
        // Phones cut background sockets anyway; push notifications take over.
        const old = socket;
        socket = null;
        attempt = 1;
        old?.close();
      }
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      appState.remove();
      const old = socket;
      socket = null;
      old?.close();
    };
  }, [signedIn, queryClient]);

  useEffect(() => {
    if (!signedIn) return;
    let stop: (() => void) | undefined;
    let ended = false;
    registerPush().catch(() => undefined);
    listenToPush((link) => openLink(link, (href) => router.push(href)))
      .then((remove) => {
        if (ended) remove();
        else stop = remove;
      })
      .catch(() => undefined);
    return () => {
      ended = true;
      stop?.();
    };
  }, [signedIn]);

  return children;
}
