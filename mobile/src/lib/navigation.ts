import { type Href, router } from 'expo-router';

/**
 * Returns to the previous screen, or opens `fallback` when there is none: a screen opened from a link,
 * or a page reloaded in the browser, has no history to go back to.
 */
export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
