/**
 * During a proctored test, leaving the app is a warning, except when the app itself sends the student away: the test's
 * form or attachment opens in a browser. Such a trip is announced here first and lasts until the student comes back.
 */
let expectedUntil = 0;
let away = false;

export function expectToLeave() {
  expectedUntil = Date.now() + 5_000;
}

/** Call when the user leaves. True when the app caused it, so it must not count. */
export function leavingWasExpected(): boolean {
  if (away) return true;
  if (Date.now() < expectedUntil) {
    away = true;
    return true;
  }
  return false;
}

/** Call when the user is back. */
export function cameBack() {
  if (away) {
    away = false;
    expectedUntil = 0;
  }
}
