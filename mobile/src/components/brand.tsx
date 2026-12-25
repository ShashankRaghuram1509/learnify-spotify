import { type ReactNode, useEffect, useId, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Defs, Line, Path, Pattern, Rect } from 'react-native-svg';

import { fonts, useTheme } from '@/theme';

/** True when the person has asked their device for less motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => alive && setReduced(value))
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      subscription?.remove();
    };
  }, []);
  return reduced;
}

/** An SVG pattern needs an id of its own on every use, without the characters React puts in. */
function usePatternId() {
  return `p${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

// ---------- The mark ----------

/** The app's sign: an L whose foot is a stroke of the highlighter. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Learnify">
      <Rect width="100" height="100" rx="24" fill="#1B3FD6" />
      <Path d="M30 19 H47 V66 H30 Z" fill="#FFFFFF" />
      <Path d="M22 61 L78 57 L82 62 L79 77 L25 80 L20 74 Z" fill="#FFE03D" />
    </Svg>
  );
}

export function Wordmark({ size = 34, color }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <Logo size={size} />
      <Text style={{ fontFamily: fonts.display, fontSize: size * 0.72, lineHeight: size * 0.95, letterSpacing: -0.5, color: color ?? colors.text }}>
        Learnify
      </Text>
    </View>
  );
}

// ---------- The highlighter ----------

/**
 * One stroke of the highlighter with the slanted ends of a felt tip. It fills its parent. The ends are pieces of their
 * own, so they keep their shape however long the stroke is.
 */
export function HighlightStroke({ color }: { color?: string }) {
  const { colors } = useTheme();
  const fill = color ?? colors.highlight;
  return (
    <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]} pointerEvents="none" aria-hidden>
      <Svg width={5} height="100%" viewBox="0 0 5 20" preserveAspectRatio="none">
        <Path d="M2.4 3.2 L5 3.1 V19.5 L3 19.6 L0 14.4 Z" fill={fill} />
      </Svg>
      <View style={{ flex: 1, marginHorizontal: -0.5 }}>
        <Svg width="100%" height="100%" viewBox="0 0 100 20" preserveAspectRatio="none">
          <Path d="M0 3.1 L100 0.7 V17.3 L0 19.5 Z" fill={fill} />
        </Svg>
      </View>
      <Svg width={5} height="100%" viewBox="0 0 5 20" preserveAspectRatio="none">
        <Path d="M0 0.7 L2.6 0.6 L5 5 L3 17.2 L0 17.3 Z" fill={fill} />
      </Svg>
    </View>
  );
}

/**
 * Text with the highlighter drawn over it from left to right as it appears. For the one line on a screen that says
 * where you are.
 */
export function Highlighted({ children, delay = 250, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [sweep] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      sweep.setValue(1);
      return;
    }
    const animation = Animated.timing(sweep, { toValue: 1, duration: 620, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [reduced, sweep, delay]);
  return (
    <View style={[{ alignSelf: 'flex-start', paddingHorizontal: 7, marginLeft: -7 }, style]}>
      <Animated.View
        style={{ position: 'absolute', left: 0, top: '10%', bottom: '8%', width: sweep.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}
      >
        <HighlightStroke />
      </Animated.View>
      {children}
    </View>
  );
}

/**
 * How far something has got: a highlighter stroke that ends in the tip of the pen. The tip is dark, so the position is
 * clear to people who can't tell the yellow from the paper.
 */
export function ProgressStroke({ value, height = 10, onHero }: { value: number; height?: number; onHero?: boolean }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const pct = Math.max(0, Math.min(100, value));
  const [width] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      width.setValue(pct);
      return;
    }
    const animation = Animated.timing(width, { toValue: pct, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [pct, reduced, width]);
  return (
    <View
      style={{ height: height + 6, justifyContent: 'center' }}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, height: 2, borderRadius: 1, backgroundColor: onHero ? colors.heroLine : colors.border }} />
      <Animated.View style={{ height: height + 6, justifyContent: 'center', width: width.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), minWidth: 3 }}>
        <View style={{ height }}>{pct > 0 ? <HighlightStroke /> : null}</View>
        <View style={{ position: 'absolute', right: 0, width: 3, height: height + 6, borderRadius: 1.5, backgroundColor: onHero ? colors.onHero : colors.text }} />
      </Animated.View>
    </View>
  );
}

// ---------- The red pen ----------

/** A mark in the teacher's handwriting; `circled` draws the ring around it, as on a corrected paper. */
export function Mark({ marks, total, size = 20, circled }: { marks: number | null | undefined; total: number | null | undefined; size?: number; circled?: boolean }) {
  const { colors } = useTheme();
  const text = (
    <Text
      style={{ fontFamily: fonts.pen, fontSize: size, lineHeight: size * 1.5, color: colors.danger }}
      accessibilityLabel={`${marks ?? 0} of ${total ?? 0} marks`}
    >
      {marks ?? 0}/{total ?? 0}
    </Text>
  );
  if (!circled) return <View style={{ transform: [{ rotate: '-3deg' }] }}>{text}</View>;
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: size * 0.75, paddingVertical: size * 0.18, transform: [{ rotate: '-4deg' }] }}>
      <Svg width="100%" height="100%" viewBox="0 0 120 70" preserveAspectRatio="none" style={StyleSheet.absoluteFill} aria-hidden>
        <Path
          d="M76 7 C104 7 117 20 115 37 C112 57 84 66 55 64 C25 62 4 51 6 32 C8 13 38 3 88 9"
          stroke={colors.danger}
          strokeWidth={2.4}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      {text}
    </View>
  );
}

// ---------- Paper ----------

/** Ruled exercise-book paper with its red margin, as a background. */
export function RuledPaper({ gap = 32, offset = 0, margin }: { gap?: number; offset?: number; margin?: number }) {
  const { colors } = useTheme();
  const id = usePatternId();
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} aria-hidden>
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={gap} height={gap} y={offset}>
          <Line x1={0} y1={gap - 0.5} x2={gap} y2={gap - 0.5} stroke={colors.rule} strokeWidth={1} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
      {margin != null ? <Rect x={margin} y={0} width={1.5} height="100%" fill={colors.margin} /> : null}
    </Svg>
  );
}

const RULINGS = ['lines', 'squares', 'copy', 'dots', 'graph', 'hatch'] as const;
export type Ruling = (typeof RULINGS)[number];

export function rulingFor(seed: number): Ruling {
  return RULINGS[seed % RULINGS.length];
}

/** The printed pattern of an exercise book cover: lines, squares, four-line copy, dots, graph or hatching. */
export function CoverPattern({ ruling, scale = 1 }: { ruling: Ruling; scale?: number }) {
  const id = usePatternId();
  const ink = 'rgba(255,255,255,0.26)';
  const faint = 'rgba(255,255,255,0.14)';
  const s = (n: number) => n * scale;
  const size = { lines: 14, squares: 16, copy: 34, dots: 14, graph: 40, hatch: 12 }[ruling] * scale;
  let shapes: ReactNode;
  switch (ruling) {
    case 'lines':
      shapes = <Line x1={0} y1={s(7)} x2={size} y2={s(7)} stroke={ink} strokeWidth={s(1.2)} />;
      break;
    case 'squares':
      shapes = <Path d={`M0 0 H${size} M0 0 V${size}`} stroke={ink} strokeWidth={s(2)} />;
      break;
    case 'copy':
      shapes = (
        <>
          <Line x1={0} y1={s(6)} x2={size} y2={s(6)} stroke={ink} strokeWidth={s(1.4)} />
          <Line x1={0} y1={s(12)} x2={size} y2={s(12)} stroke={faint} strokeWidth={s(1.4)} />
          <Line x1={0} y1={s(18)} x2={size} y2={s(18)} stroke={faint} strokeWidth={s(1.4)} />
          <Line x1={0} y1={s(24)} x2={size} y2={s(24)} stroke={ink} strokeWidth={s(1.4)} />
        </>
      );
      break;
    case 'dots':
      shapes = <Rect x={s(5)} y={s(5)} width={s(3)} height={s(3)} rx={s(1.5)} fill={ink} />;
      break;
    case 'graph':
      shapes = (
        <>
          <Path
            d={[1, 2, 3, 4].map((i) => `M0 ${(size / 5) * i} H${size} M${(size / 5) * i} 0 V${size}`).join(' ')}
            stroke={faint}
            strokeWidth={s(1)}
          />
          <Path d={`M0 0 H${size} M0 0 V${size}`} stroke={ink} strokeWidth={s(2.4)} />
        </>
      );
      break;
    case 'hatch':
      shapes = <Path d={`M0 ${size} L${size} 0 M${-size / 4} ${size / 4} L${size / 4} ${-size / 4} M${size * 0.75} ${size * 1.25} L${size * 1.25} ${size * 0.75}`} stroke={ink} strokeWidth={s(1.6)} />;
      break;
  }
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} aria-hidden>
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={size} height={size}>
          {shapes}
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** The seal on a certificate. */
export function Seal({ size = 64 }: { size?: number }) {
  const { colors } = useTheme();
  const points = Array.from({ length: 48 }, (_, i) => {
    const r = i % 2 ? 43 : 49;
    const a = (i / 48) * Math.PI * 2;
    return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  });
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Path d={`M${points.join(' L')} Z`} fill={colors.highlight} />
      <Path d="M50 16 A34 34 0 1 1 49.9 16 Z" fill="none" stroke={colors.onHighlight} strokeWidth={1.6} />
      <Path d="M35 51 L46 62 L67 39" fill="none" stroke={colors.onHighlight} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
