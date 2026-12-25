import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance, Platform, type TextStyle, useColorScheme } from 'react-native';

/**
 * The colours of the app around the printed covers (see `inks`). Every one is a pen with one job.
 *
 * - primary: blue ink. What you can do: buttons, links, open work.
 * - highlight: the highlighter. Marks your place, in the app and in a course, and the one main button on a cover.
 * - danger: the red pen. Missed deadlines, errors, and the marks a teacher gives.
 * - success: the green tick. Finished, passed, paid.
 *
 * Every text and background pair used together has a contrast of at least 4.5:1.
 */
const light = {
  background: '#EDF0F8',
  surface: '#FFFFFF',
  surfaceMuted: '#E4E9F5',
  text: '#12183A',
  textMuted: '#545D80',
  border: '#D3DAEA',
  primary: '#1B3FD6',
  primaryPressed: '#1532B0',
  onPrimary: '#FFFFFF',
  primarySoft: '#E0E7FD',
  highlight: '#FFE03D',
  onHighlight: '#12183A',
  success: '#0A7545',
  successSoft: '#D8F3E4',
  danger: '#C81E3A',
  dangerSoft: '#FDE4E8',
  warning: '#9C4409',
  warningSoft: '#FFE9D8',
  info: '#0A6578',
  infoSoft: '#D8F0F5',
  premium: '#6A2BB8',
  premiumSoft: '#EFE5FC',
  star: '#D99100',
  /** The one dark block on a screen: what to do next. */
  hero: '#12183A',
  onHero: '#FFFFFF',
  onHeroMuted: '#B4BDE0',
  heroLine: 'rgba(180, 189, 224, 0.28)',
  /** The cloth binding: the places of the app, beside or below the page. */
  nav: '#12183A',
  navHover: '#232C5C',
  onNav: '#FFFFFF',
  onNavMuted: '#B4BDE0',
  overlay: 'rgba(18, 24, 58, 0.5)',
};

const dark: typeof light = {
  background: '#0D1230',
  surface: '#171E45',
  surfaceMuted: '#222B5A',
  text: '#EEF1FC',
  textMuted: '#A6B0D4',
  border: '#2D376A',
  primary: '#9BB0FF',
  primaryPressed: '#7F98F8',
  onPrimary: '#0D1230',
  primarySoft: '#28347A',
  highlight: '#FFE03D',
  onHighlight: '#12183A',
  success: '#55D695',
  successSoft: '#143F3A',
  danger: '#FF8C9E',
  dangerSoft: '#4A213D',
  warning: '#FFB67A',
  warningSoft: '#472D30',
  info: '#6AD2E4',
  infoSoft: '#163F56',
  premium: '#CDA9FF',
  premiumSoft: '#3A2A70',
  star: '#FFC940',
  hero: '#25318A',
  onHero: '#FFFFFF',
  onHeroMuted: '#C3CBF0',
  heroLine: 'rgba(195, 203, 240, 0.28)',
  nav: '#080C22',
  navHover: '#1B2450',
  onNav: '#FFFFFF',
  onNavMuted: '#A6B0D4',
  overlay: 'rgba(5, 8, 24, 0.7)',
};

export type Palette = typeof light;

/** For the few things that do not follow the theme: paper stays white, and a toast stands out in the other palette. */
export const palettes = { light, dark };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, xl: 26, pill: 999 } as const;

/**
 * Each weight is a font of its own, so styles name the font and never set fontWeight: Android would draw a second,
 * artificial bold on top of it. The files are loaded in app/_layout.tsx.
 */
export const fonts = {
  display: 'AnekLatin_800ExtraBold',
  heading: 'AnekLatin_700Bold',
  body: 'AlbertSans_400Regular',
  italic: 'AlbertSans_400Regular_Italic',
  medium: 'AlbertSans_500Medium',
  strong: 'AlbertSans_600SemiBold',
  bold: 'AlbertSans_700Bold',
  /** The teacher's handwriting: marks only. */
  pen: 'Kalam_700Bold',
} as const;

export const typography = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: -1 },
  title: { fontFamily: fonts.display, fontSize: 29, lineHeight: 32, letterSpacing: -0.6 },
  h2: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, letterSpacing: -0.4 },
  h3: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 23, letterSpacing: -0.1 },
  body: { fontFamily: fonts.body, fontSize: 15.5, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.strong, fontSize: 15.5, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19 },
  smallStrong: { fontFamily: fonts.strong, fontSize: 13.5, lineHeight: 19 },
  caption: { fontFamily: fonts.strong, fontSize: 12.5, lineHeight: 16 },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typography;

/** The inks one cover is printed with. White text on `base` and on `deep` has a contrast of at least 4.5:1. */
export interface World {
  base: string;
  deep: string;
  /** The warm accent, a light tint of the base, nearly white, and a second accent. */
  hot: string;
  soft: string;
  pale: string;
  alt: string;
}

/** A course always gets the same inks, chosen by its id. They are print, so they stay the same in the dark theme. */
export const inks = {
  cobalt: { base: '#2743D8', deep: '#141C6B', hot: '#FF7A5C', soft: '#8FA8FF', pale: '#EEF1FF', alt: '#17C3A5' },
  jade: { base: '#0B6E57', deep: '#063B33', hot: '#FF9A6B', soft: '#6FD9B2', pale: '#E6FBF2', alt: '#F4B7D6' },
  tomato: { base: '#C93824', deep: '#6B1220', hot: '#FFB48F', soft: '#FF8A72', pale: '#FFF0EA', alt: '#2B2F86' },
  plum: { base: '#6A2C9C', deep: '#2F0F52', hot: '#FF7FA6', soft: '#B98CF2', pale: '#F6EEFF', alt: '#FFA65C' },
  lagoon: { base: '#0A6F8A', deep: '#06364A', hot: '#FF8B66', soft: '#63CFE0', pale: '#E5FAFF', alt: '#F3B8D0' },
  rose: { base: '#C42465', deep: '#5C0B34', hot: '#FFA98A', soft: '#FF8FB8', pale: '#FFEAF2', alt: '#2E3AA8' },
  rust: { base: '#B4460F', deep: '#5A1D05', hot: '#FFC08A', soft: '#F58A4B', pale: '#FFF1E4', alt: '#1D7A74' },
  ink: { base: '#1C2350', deep: '#0C1130', hot: '#FF7A5C', soft: '#6E84F5', pale: '#E9EDFF', alt: '#2FBFA0' },
} satisfies Record<string, World>;

export const worlds: World[] = [inks.cobalt, inks.jade, inks.tomato, inks.plum, inks.lagoon, inks.rose, inks.rust];

/** From this width the app has room for the sidebar, which then replaces the tab bar. */
export const WIDE = 1000;

// ---------- Light or dark ----------

export type ThemeChoice = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'learnify.theme';
const listeners = new Set<() => void>();
let choice: ThemeChoice = 'system';

function apply(next: ThemeChoice) {
  choice = next;
  // Date pickers, keyboards and system dialogs follow the app.
  if (Platform.OS !== 'web') Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
  listeners.forEach((notify) => notify());
}

/** Reads the saved choice; called once while the splash screen is up. */
export async function loadThemeChoice(): Promise<void> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') apply(saved);
  } catch {
    // follow the system
  }
}

export function setThemeChoice(next: ThemeChoice) {
  apply(next);
  AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => choice,
    () => choice,
  );
}

export function useTheme() {
  const system = useColorScheme();
  const chosen = useThemeChoice();
  const isDark = (chosen === 'system' ? system : chosen) === 'dark';
  return { colors: isDark ? dark : light, isDark };
}
