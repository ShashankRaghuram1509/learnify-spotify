import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useContentWidth } from '@/lib/layout';
import { fonts, spacing, useTheme, WIDE, type World } from '@/theme';

import { LivingScene, type SceneName, useLean } from './art';
import { useReducedMotion } from './brand';

/** The clock and the battery are white over a stage, but only while its screen is the one in front. */
export function LightStatusBar() {
  return useIsFocused() ? <StatusBar style="light" /> : null;
}

/** The bar with the back button, in the inks of the stage below it. */
export const stageHeader = (world: World) => ({ title: '', headerStyle: { backgroundColor: world.base }, headerTintColor: '#FFFFFF' });

/** From this width the scene stands beside the words; below it, under them. */
const BESIDE = 700;

/**
 * The top of a screen, printed in the inks of one course from edge to edge. It says one thing in large type and has one
 * scene next to it.
 */
export function Stage({
  world,
  scene,
  seed,
  count,
  picture,
  top,
  children,
  foot,
  paddingTop = 0,
  height = 430,
}: {
  world: World;
  scene?: SceneName;
  seed?: number;
  count?: number;
  /** Takes the place of the scene. */
  picture?: ReactNode;
  top?: ReactNode;
  children: ReactNode;
  /** A strip along the lower edge. */
  foot?: ReactNode;
  paddingTop?: number;
  height?: number;
}) {
  const width = useContentWidth();
  const beside = width >= BESIDE;
  const { lean, handlers } = useLean();
  const side = beside ? spacing.xxl : spacing.lg + 2;
  const art = picture ?? (scene ? <LivingScene scene={scene} world={world} seed={seed} count={count} lean={lean} /> : null);
  // The words keep the column of the page below them.
  const margin = Math.max(side, (width - 1180) / 2 + side);
  return (
    <View style={{ backgroundColor: world.base, overflow: 'hidden' }} {...handlers}>
      <View style={{ minHeight: beside ? height : undefined, paddingTop }}>
        {beside && art ? (
          <View style={{ position: 'absolute', top: spacing.lg, bottom: 0, right: Math.max(12, margin - 28), width: Math.min(width * 0.42, 470) }}>{art}</View>
        ) : null}
        <View style={{ paddingHorizontal: margin, zIndex: 1 }}>{top}</View>
        <View
          style={{
            flex: beside ? 1 : undefined,
            justifyContent: 'center',
            paddingHorizontal: margin,
            paddingTop: spacing.xl,
            paddingBottom: beside ? 40 : spacing.xl,
          }}
        >
          <View style={{ width: beside && art ? '54%' : '100%', gap: spacing.lg }}>{children}</View>
        </View>
        {!beside && art ? <View style={{ height: 224, marginTop: -4 }}>{art}</View> : null}
      </View>
      {foot ? <View style={{ backgroundColor: world.base }}>{foot}</View> : null}
    </View>
  );
}

/** The large type on a stage. */
export function StageTitle({ children, lines = 4 }: { children: string; lines?: number }) {
  const width = useContentWidth();
  // Long titles get a smaller size, so that they stay within four lines.
  const roomy = width >= WIDE ? 68 : width >= BESIDE ? 56 : 42;
  const size = children.length > 44 ? roomy * 0.78 : children.length > 26 ? roomy * 0.88 : roomy;
  return (
    <Text
      accessibilityRole="header"
      numberOfLines={lines}
      style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 0.98, letterSpacing: -size * 0.028, color: '#FFFFFF' }}
    >
      {children}
    </Text>
  );
}

/**
 * The course as a ruler, with one division for every lesson. Finished lessons are gone over with the highlighter, so it
 * shows both how far one has got and how much is left.
 */
export function LessonRuler({ done, at, label }: { done: boolean[]; /** The lesson that is open. */ at?: number; label?: string }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [sweep] = useState(() => new Animated.Value(0));
  const finished = done.filter(Boolean).length;
  useEffect(() => {
    if (reduced) {
      sweep.setValue(1);
      return;
    }
    const animation = Animated.timing(sweep, { toValue: 1, duration: 900, delay: 350, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [reduced, sweep]);
  // Where the divisions get narrow, only every fifth lesson has its number.
  const every = width && width / done.length < 24 ? 5 : 1;
  const cells = (marked: boolean) =>
    done.map((is, i) => {
      const ink = marked ? colors.onHighlight : '#FFFFFF';
      const last = i === done.length - 1;
      return (
        <View key={i} style={{ flex: 1, height: '100%', backgroundColor: marked && is ? colors.highlight : 'transparent', opacity: marked && !is ? 0 : 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', height: 16 }}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => (
              <View key={t} style={{ width: t ? 1 : 2, height: t === 0 ? 16 : t === 5 ? 11 : 7, backgroundColor: ink, opacity: t ? 0.6 : 1 }} />
            ))}
            <View style={{ width: last ? 2 : 0, height: 16, backgroundColor: ink }} />
          </View>
          {(i + 1) % every === 0 ? (
            <Text style={{ fontFamily: fonts.heading, fontSize: 15, lineHeight: 20, color: ink, paddingLeft: 7, paddingTop: 1 }}>{i + 1}</Text>
          ) : null}
        </View>
      );
    });
  return (
    <View
      style={{ height: 42, backgroundColor: 'rgba(0,0,0,0.22)' }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole={label ? 'image' : 'progressbar'}
      accessibilityLabel={label ?? `${finished} of ${done.length} lessons finished`}
      accessibilityValue={label ? undefined : { min: 0, max: done.length, now: finished }}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>{cells(false)}</View>
      <Animated.View style={{ height: '100%', overflow: 'hidden', width: sweep.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}>
        <View style={{ width, height: '100%', flexDirection: 'row' }}>{cells(true)}</View>
      </Animated.View>
      {at !== undefined && at >= 0 && width ? (
        <Svg width={22} height={13} viewBox="0 0 22 13" style={{ position: 'absolute', bottom: 0, left: ((at + 0.5) / done.length) * width - 11 }}>
          <Path d="M11 0 L22 13 H0 Z" fill={done[at] ? colors.onHighlight : '#FFFFFF'} />
        </Svg>
      ) : null}
    </View>
  );
}
