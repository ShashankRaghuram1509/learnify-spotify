import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Modal, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { fonts, spacing, useTheme, type World } from '@/theme';

import { Seal, useReducedMotion } from './brand';
import { Button, Txt } from './ui';

const native = Platform.OS !== 'web';

/** The library's rubber stamp. `fresh` brings it down on the page; otherwise it is simply there. */
export function Stamp({ label, detail, fresh }: { label: string; detail?: string; fresh?: boolean }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const still = reduced || !fresh;
  const [fall] = useState(() => new Animated.Value(fresh ? 0 : 1));
  useEffect(() => {
    if (still) {
      fall.setValue(1);
      return;
    }
    fall.setValue(0);
    const animation = Animated.timing(fall, { toValue: 1, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: native });
    animation.start();
    return () => animation.stop();
  }, [fall, still]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        opacity: fall.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.9, 1] }),
        transform: [{ rotate: '-9deg' }, { scale: fall.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) }],
        borderWidth: 3.5,
        borderColor: colors.success,
        borderRadius: 8,
        padding: 3,
      }}
    >
      <View style={{ borderWidth: 1.5, borderColor: colors.success, borderRadius: 4, paddingHorizontal: 14, paddingVertical: 4, alignItems: 'center' }}>
        <Txt color={colors.success} style={{ fontFamily: fonts.display, fontSize: 25, lineHeight: 29, letterSpacing: 0.5 }}>
          {label}
        </Txt>
        {detail ? (
          <Txt variant="caption" color={colors.success}>
            {detail}
          </Txt>
        ) : null}
      </View>
    </Animated.View>
  );
}

/** Work on its way to the teacher: the sheet, folded into a plane, flies off along its dashed line. */
export function PaperPlane({ size = 220 }: { size?: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [flight] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      flight.setValue(1);
      return;
    }
    const animation = Animated.timing(flight, { toValue: 1, duration: 1300, delay: 150, easing: Easing.inOut(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [flight, reduced]);
  const k = size / 220;
  const steps = [0, 0.3, 0.55, 0.8, 1];
  return (
    <View style={{ width: size, height: size * 0.66 }} aria-hidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={{ height: '100%', overflow: 'hidden', width: flight.interpolate({ inputRange: [0, 1], outputRange: ['0%', '76%'] }) }}>
        <Svg width={size} height={size * 0.66} viewBox="0 0 220 145">
          <Path d="M6 128 C50 138 74 116 70 90 C66 66 34 72 44 98 C56 126 124 110 160 58" stroke={colors.textMuted} strokeWidth={2.5} strokeDasharray="7 8" strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: [
            { translateX: flight.interpolate({ inputRange: steps, outputRange: [-24, 34, 16, 82, 136].map((v) => v * k) }) },
            { translateY: flight.interpolate({ inputRange: steps, outputRange: [92, 74, 52, 70, 4].map((v) => v * k) }) },
            { rotate: flight.interpolate({ inputRange: steps, outputRange: ['14deg', '-30deg', '-70deg', '10deg', '0deg'] }) },
          ],
        }}
      >
        <Svg width={72 * k} height={66 * k} viewBox="0 0 72 66">
          <Path d="M2 30 L70 2 L42 62 L30 40 Z" fill={colors.primary} />
          <Path d="M30 40 L70 2 L36 50 Z" fill={colors.hero} />
          <Path d="M2 30 L70 2 L30 40 Z" fill={colors.primary} stroke={colors.surface} strokeWidth={1.5} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const PIECES = ['M0 0 H20 A20 20 0 0 1 0 20 Z', 'M0 0 H18 V18 H0 Z', 'M10 0 A10 10 0 1 1 9.9 0 Z', 'M0 0 L20 20 H0 Z'];

/** Scraps of printed paper, cut from the covers. */
function Confetti({ world }: { world: World }) {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => {
        const at = (n: number) => ((Math.sin((i + 1) * n) + 1) / 2) % 1;
        return { x: at(12.9), delay: at(78.2) * 900, size: 14 + at(39.4) * 20, turn: at(4.7) * 720 - 360, sway: at(9.1) * 80 - 40, shape: PIECES[i % 4], fill: [world.hot, world.soft, world.pale, world.alt, '#FFE03D'][i % 5] };
      }),
    [world],
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      {pieces.map((p, i) => (
        <Scrap key={i} {...p} left={p.x * width} drop={height + 80} />
      ))}
    </View>
  );
}

function Scrap({ left, drop, delay, size, turn, sway, shape, fill }: { left: number; drop: number; delay: number; size: number; turn: number; sway: number; shape: string; fill: string }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(t, { toValue: 1, duration: 2600 + (delay % 700), delay, easing: Easing.in(Easing.quad), useNativeDriver: native });
    animation.start();
    return () => animation.stop();
  }, [t, delay]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left,
        top: -50,
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, drop] }) },
          { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, sway, 0] }) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${turn}deg`] }) },
        ],
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 20 20">
        <Path d={shape} fill={fill} />
      </Svg>
    </Animated.View>
  );
}

/** The whole screen in the colours of the course, once, when its certificate is earned. */
export function CourseFinished({ world, title, certificate, onOpen, onClose }: { world: World; title: string; certificate: string; onOpen: () => void; onClose: () => void }) {
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const size = width >= 700 ? 88 : 54;
  const [seal] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      seal.setValue(1);
      return;
    }
    const animation = Animated.spring(seal, { toValue: 1, delay: 200, speed: 5, bounciness: 14, useNativeDriver: native });
    animation.start();
    return () => animation.stop();
  }, [reduced, seal]);
  return (
    <Modal visible animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: world.base, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
        {reduced ? null : <Confetti world={world} />}
        <Animated.View style={{ transform: [{ scale: seal }, { rotate: seal.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] }) }] }}>
          <Seal size={width >= 700 ? 230 : 180} />
        </Animated.View>
        <Txt center accessibilityRole="header" color="#FFFFFF" style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size, letterSpacing: -size * 0.03, marginTop: spacing.md }}>
          You finished it
        </Txt>
        <Txt center color={world.pale} style={{ fontSize: 18, lineHeight: 26, maxWidth: 420 }}>
          {title} is done, and your certificate {certificate} is ready.
        </Txt>
        <View style={{ gap: spacing.md, width: '100%', maxWidth: 320, marginTop: spacing.md }}>
          <Button title="See the certificate" icon="ribbon" variant="highlight" size="lg" onPress={onOpen} />
          <Button title="Back to the course" variant="onInk" size="lg" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
