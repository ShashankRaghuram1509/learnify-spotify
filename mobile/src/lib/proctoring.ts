import * as ScreenCapture from 'expo-screen-capture';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { api } from './api';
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

  // A different attempt starts from its own count (adjusting state while rendering, as React recommends).
  if (submissionId !== trackedId) {
    setTrackedId(submissionId);
    setViolations(initialCount);
    setLastEvent(null);
  }

  const report = useCallback(
    (eventType: ProctoringEventType, details?: string) => {
      if (!submissionId) return;
      setLastEvent(eventType);
      setViolations((count) => count + 1);
      api
        .post<ProctoringResult>(`/api/submissions/${submissionId}/proctoring-events`, { eventType, details })
        .then((result) => setViolations(result.violationCount))
        .catch(() => undefined);
    },
    [submissionId],
  );

  useEffect(() => {
    if (!enabled || !submissionId) return;
    if (Platform.OS === 'web') {
      const onVisibility = () => {
        if (document.hidden) report('tab_switch', 'Switched away from the test tab');
      };
      const onBlur = () => {
        // A tab switch also blurs the window; count that once, as a tab switch.
        setTimeout(() => {
          if (!document.hidden) report('window_blur', 'Focused another window');
        }, 150);
      };
      const onCopy = () => report('copy', 'Copied text');
      const onPaste = () => report('paste', 'Pasted text');
      const onFullscreen = () => {
        if (document.fullscreenElement) {
          wasFullscreen.current = true;
        } else if (wasFullscreen.current) {
          report('fullscreen_exit', 'Left full screen');
        }
      };
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('blur', onBlur);
      document.addEventListener('copy', onCopy);
      document.addEventListener('paste', onPaste);
      document.addEventListener('fullscreenchange', onFullscreen);
      return () => {
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('blur', onBlur);
        document.removeEventListener('copy', onCopy);
        document.removeEventListener('paste', onPaste);
        document.removeEventListener('fullscreenchange', onFullscreen);
      };
    }
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') report('app_background', 'Left the app');
    });
    const screenshots = ScreenCapture.addScreenshotListener(() => report('screenshot', 'Took a screenshot'));
    return () => {
      appState.remove();
      screenshots.remove();
    };
  }, [enabled, submissionId, report]);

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
