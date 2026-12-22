import { useMemo } from 'react';
import { type TextStyle, useColorScheme } from 'react-native';

/** Colors follow the original web app: green primary (hsl 142 71% 36% / 45% in dark) on neutral greys. */
const light = {
  background: '#F4F6F5',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF2EF',
  text: '#1C211E',
  textMuted: '#66706A',
  border: '#DFE4E1',
  primary: '#1B9D4A',
  primaryPressed: '#168A40',
  onPrimary: '#FFFFFF',
  primarySoft: '#E3F3E9',
  danger: '#D93636',
  dangerSoft: '#FCEBEB',
  warning: '#A86B12',
  warningSoft: '#FBF1DD',
  info: '#2563EB',
  infoSoft: '#E7EEFD',
  premium: '#9A6A00',
  premiumSoft: '#FBF1D4',
  overlay: 'rgba(12, 18, 14, 0.45)',
};

const dark: typeof light = {
  background: '#111312',
  surface: '#1B1E1C',
  surfaceMuted: '#242826',
  text: '#EEF1EF',
  textMuted: '#9DA59F',
  border: '#2E3330',
  primary: '#21C45D',
  primaryPressed: '#1CAD51',
  onPrimary: '#06140B',
  primarySoft: '#173522',
  danger: '#F06A6A',
  dangerSoft: '#3A1E1E',
  warning: '#E8B653',
  warningSoft: '#372C15',
  info: '#86A8F7',
  infoSoft: '#1B2640',
  premium: '#E9C25A',
  premiumSoft: '#352B12',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

export type Palette = typeof light;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.4 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  h3: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  smallStrong: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  caption: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typography;

/** Pairs used for generated course covers, chosen by course id so a course always looks the same. */
export const coverGradients: [string, string][] = [
  ['#1B9D4A', '#0E5E2C'],
  ['#2563EB', '#1E3A8A'],
  ['#D9480F', '#862E09'],
  ['#7C3AED', '#4C1D95'],
  ['#0891B2', '#155E75'],
  ['#C2185B', '#7B1040'],
  ['#4D7C0F', '#2F4D09'],
  ['#B45309', '#713305'],
];

export function useTheme() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return { colors: isDark ? dark : light, isDark };
}

/** Builds a StyleSheet-like object from the palette, rebuilt only when the color scheme changes. */
export function useStyles<T>(factory: (colors: Palette) => T): T {
  const { colors } = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(colors), [colors]);
}
