import * as ScreenCapture from 'expo-screen-capture';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { api, ApiError } from './api';
import { cameBack, leavingWasExpected } from './leaving';
import type { ProctoringEventType, ProctoringResult } from './types';

/**
 * Watches for the things the original web app counted as violations while a proctored test is open and
 * reports each one to the API, which keeps the authoritative count.
 *
 * - Phones and tablets: leaving the app (home button, app switcher, notifications opened to another app)
 *   and screenshots.
 * - Web: switching tabs, focusing another window, copy, paste and leaving full screen.
 */
export function useProctoring(submissionId: string | null, enabled: boolean, initialCount = 0) {
  const [violations, setViolations] = useState(initialCount);
  const [lastEvent, setLastEvent] = useState<ProctoringEventType | null>(null);
  const [trackedId, setTrackedId] = useState(submissionId);
  const wasFullscreen = useRef(false);
  // Events the server has not confirmed yet; being offline does not make them go away.
  const waiting = useRef<{ submissionId: string; eventType: ProctoringEventType; details?: string }[]>([]);
  const sending = useRef(false);

  // A different attempt starts from its own count (adjusting state while rendering, as React recommends).
  if (submissionId !== trackedId) {
    setTrackedId(submissionId);
    setViolations(initialCount);
    setLastEvent(null);
  }

  const send = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      while (waiting.current.length) {
        const { submissionId: id, ...event } = waiting.current[0];
        try {
          const result = await api.post<ProctoringResult>(`/api/submissions/${id}/proctoring-events`, event);
          setViolations(result.violationCount + waiting.current.length - 1);
        } catch (error) {
          if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) return; // try again later
        }
        waiting.current.shift();
      }
    } finally {
      sending.current = false;
    }
  }, []);

  const report = useCallback(
    (eventType: ProctoringEventType, details?: string) => {
      if (!submissionId) return;
      setLastEvent(eventType);
      setViolations((count) => count + 1);
      waiting.current.push({ submissionId, eventType, details });
      send();
    },
    [submissionId, send],
  );

  useEffect(() => {
    if (!enabled || !submissionId) return;
    const retry = setInterval(send, 10_000);
    if (Platform.OS === 'web') {
      const onVisibility = () => {
        if (!document.hidden) cameBack();
        else if (!leavingWasExpected()) report('tab_switch', 'Switched away from the test tab');
      };
      const onBlur = () => {
        const expected = leavingWasExpected();
        // A tab switch also blurs the window; count that once, as a tab switch.
        setTimeout(() => {
          if (!document.hidden && !document.hasFocus() && !expected) report('window_blur', 'Focused another window');
        }, 150);
      };
      const onFocus = () => cameBack();
      const onCopy = () => report('copy', 'Copied text');
      const onPaste = () => report('paste', 'Pasted text');
      // The test usually enters full screen just before this effect runs, so start from the current state.
      wasFullscreen.current = !!document.fullscreenElement;
      const onFullscreen = () => {
        if (document.fullscreenElement) {
          wasFullscreen.current = true;
        } else if (wasFullscreen.current) {
          wasFullscreen.current = false;
          if (!leavingWasExpected()) report('fullscreen_exit', 'Left full screen');
        }
      };
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('blur', onBlur);
      window.addEventListener('focus', onFocus);
      document.addEventListener('copy', onCopy);
      document.addEventListener('paste', onPaste);
      document.addEventListener('fullscreenchange', onFullscreen);
      return () => {
        clearInterval(retry);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('blur', onBlur);
        window.removeEventListener('focus', onFocus);
        document.removeEventListener('copy', onCopy);
        document.removeEventListener('paste', onPaste);
        document.removeEventListener('fullscreenchange', onFullscreen);
      };
    }
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') cameBack();
      else if (state === 'background' && !leavingWasExpected()) report('app_background', 'Left the app');
    });
    const screenshots = ScreenCapture.addScreenshotListener(() => report('screenshot', 'Took a screenshot'));
    return () => {
      clearInterval(retry);
      appState.remove();
      screenshots.remove();
    };
  }, [enabled, submissionId, report, send]);

  return { violations, lastEvent };
}

/** Asks the browser for full screen; must run inside a tap handler. */
export function enterFullscreen() {
  if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => undefined);
  }
}

export function exitFullscreen() {
  if (Platform.OS === 'web' && typeof document !== 'undefined' && document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => undefined);
  }
}
