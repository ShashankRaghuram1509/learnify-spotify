import { Platform, useWindowDimensions } from 'react-native';

import { WIDE } from '@/theme';

export const SIDEBAR_WIDTH = 252;

/** The width a screen really has: the window without the sidebar. */
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  return width >= WIDE ? width - SIDEBAR_WIDTH : width;
}

/** Columns for a grid of books: two on a phone, more as the window grows, all of the same width. */
export function useBookGrid(maxWidth = 1200, padding = 16) {
  const window = useContentWidth();
  // Browsers on a computer take the scroll bar out of the page.
  const scrollbar = Platform.OS === 'web' && window > 600 ? 17 : 0;
  const width = Math.min(window - scrollbar, maxWidth) - padding * 2;
  const gap = width > 600 ? 24 : 16;
  const columns = Math.max(2, Math.min(6, Math.floor((width + gap) / (180 + gap))));
  return { columns, gap, itemWidth: Math.floor((width - gap * (columns - 1)) / columns) };
}
