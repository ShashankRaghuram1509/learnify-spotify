import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Palette } from '@/theme';

const CSS = `
:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
input:focus-visible, textarea:focus-visible { outline: none; }
* { scrollbar-width: thin; scrollbar-color: var(--bar) transparent; }
::selection { background: #FFE03D; color: #12183A; }
@media (prefers-reduced-motion: no-preference) {
  [role="button"], [role="tab"], [role="link"] { transition: background-color .12s ease, border-color .12s ease, transform .16s ease; }
}
`;

/** In a browser: a visible keyboard focus, and the page behind the app in the colours of the theme. */
export function usePageStyle(colors: Palette, isDark: boolean) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let style = document.getElementById('learnify-page');
    if (!style) {
      style = document.createElement('style');
      style.id = 'learnify-page';
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    const root = document.documentElement;
    root.style.setProperty('--focus', colors.primary);
    root.style.setProperty('--bar', colors.border);
    root.style.colorScheme = isDark ? 'dark' : 'light';
    document.body.style.backgroundColor = colors.background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.background);
  }, [colors, isDark]);
}
