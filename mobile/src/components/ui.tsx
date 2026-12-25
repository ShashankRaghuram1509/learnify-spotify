import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { type ComponentProps, forwardRef, type ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  type PressableStateCallbackType,
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorMessage } from '@/lib/api';
import { fonts, type Palette, radius, spacing, type TextVariant, typography, useTheme } from '@/theme';

import { ProgressStroke, useReducedMotion } from './brand';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** The pointer is over the element. Only browsers report it, so React Native's types leave it out. */
export const isHovered = (state: PressableStateCallbackType) => !!(state as { hovered?: boolean }).hovered;

// ---------- Text ----------

export function Txt({
  variant = 'body',
  color,
  muted,
  center,
  style,
  ...props
}: TextProps & { variant?: TextVariant; color?: string; muted?: boolean; center?: boolean }) {
  const { colors } = useTheme();
  return (
    <Text
      {...props}
      style={[
        typography[variant],
        { color: color ?? (muted ? colors.textMuted : colors.text) },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useTheme();
  return <Ionicons name={name} size={size} color={color ?? colors.text} />;
}

// ---------- Layout ----------

/**
 * Room for the on-screen keyboard at the bottom of a full-height screen, so the pinned button and the field being typed
 * in stay visible. Phones draw the app edge to edge, so the system no longer resizes it.
 */
export function useKeyboardSpace(): number {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  // iOS counts the home indicator as part of the keyboard; screens already leave room for it.
  return Platform.OS === 'ios' ? Math.max(0, height - insets.bottom) : height;
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  refreshing,
  onRefresh,
  footer,
  stage,
  contentStyle,
}: {
  children: ReactNode;
  /** Printed from edge to edge above the padded content. */
  stage?: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Pinned below the scrolling content, e.g. a primary action. */
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardSpace();
  const padding = padded ? spacing.lg : 0;
  const inner = [{ padding, paddingBottom: footer ? padding : padding + insets.bottom, gap: spacing.lg }, contentStyle];
  // The action below lines up with the column above it.
  const column = StyleSheet.flatten(contentStyle)?.maxWidth;
  const footerWidth = typeof column === 'number' ? column - 2 * padding : 720;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboard }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={stage ? null : inner}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            ) : undefined
          }
        >
          {stage}
          {stage ? <View style={inner}>{children}</View> : children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, padding }, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <View
          style={{
            padding: spacing.lg,
            paddingBottom: spacing.lg + insets.bottom,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <View style={{ width: '100%', maxWidth: footerWidth, alignSelf: 'center' }}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

export function Row({
  children,
  gap = spacing.sm,
  style,
  wrap,
}: {
  children: ReactNode;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  wrap?: boolean;
}) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, wrap && { flexWrap: 'wrap' }, style]}>
      {children}
    </View>
  );
}

export function Stack({ children, gap = spacing.sm, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap }, style]}>{children}</View>;
}

export function Card({
  children,
  onPress,
  style,
  padded = true,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const { colors } = useTheme();
  const base: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.surface,
    padding: padded ? spacing.lg : 0,
    overflow: 'hidden',
  };
  if (!onPress) {
    return <View style={[base, style]}>{children}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={(state) => [base, isHovered(state) && { borderColor: colors.border }, state.pressed && { backgroundColor: colors.surfaceMuted }, style]}
    >
      {children}
    </Pressable>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginTop: spacing.md }} gap={spacing.md}>
      <Txt variant="h2" style={{ flex: 1 }} accessibilityRole="header">
        {title}
      </Txt>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="link">
          {(state) => (
            <Txt variant="smallStrong" color={colors.primary} style={{ textDecorationLine: isHovered(state) || state.pressed ? 'underline' : 'none' }}>
              {action}
            </Txt>
          )}
        </Pressable>
      ) : null}
    </Row>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.border }} />;
}

// ---------- Buttons ----------

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'highlight' | 'onInk';

function buttonColors(variant: ButtonVariant, c: Palette) {
  switch (variant) {
    case 'primary':
      return { bg: c.primary, pressed: c.primaryPressed, fg: c.onPrimary, border: 'transparent' };
    case 'secondary':
      return { bg: c.primarySoft, pressed: c.surfaceMuted, fg: c.primary, border: 'transparent' };
    case 'outline':
      return { bg: 'transparent', pressed: c.surfaceMuted, fg: c.text, border: c.border };
    case 'ghost':
      return { bg: 'transparent', pressed: c.surfaceMuted, fg: c.primary, border: 'transparent' };
    case 'danger':
      return { bg: c.dangerSoft, pressed: c.surfaceMuted, fg: c.danger, border: 'transparent' };
    // The one next step on a stage, and beside it whatever else is possible there.
    case 'highlight':
      return { bg: c.highlight, pressed: '#FFEB80', fg: c.onHighlight, border: 'transparent' };
    case 'onInk':
      return { bg: 'transparent', pressed: 'rgba(0,0,0,0.2)', fg: '#FFFFFF', border: 'rgba(255,255,255,0.65)' };
  }
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading,
  disabled,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const c = buttonColors(variant, colors);
  const height = size === 'sm' ? 38 : size === 'lg' ? 54 : 48;
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      hitSlop={size === 'sm' ? 4 : undefined}
      style={(state) => [
        {
          height,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          borderRadius: size === 'sm' ? 10 : radius.md,
          backgroundColor: state.pressed || isHovered(state) ? c.pressed : c.bg,
          borderWidth: 1.5,
          borderColor: c.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: disabled ? 0.45 : 1,
          transform: [{ scale: state.pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 19} color={c.fg} /> : null}
          <Txt variant={size === 'sm' ? 'smallStrong' : 'bodyStrong'} color={c.fg} numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  color,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  color?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={(state) => ({
        width: 40,
        height: 40,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: state.pressed || isHovered(state) ? colors.surfaceMuted : 'transparent',
      })}
    >
      <Ionicons name={icon} size={22} color={color ?? colors.text} />
    </Pressable>
  );
}

// ---------- Inputs ----------

export const Field = forwardRef<
  TextInputInstance,
  TextInputProps & { label?: string; error?: string | null; hint?: string; containerStyle?: StyleProp<ViewStyle> }
>(function Field({ label, error, hint, containerStyle, style, multiline, secureTextEntry, ...props }, ref) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={[{ gap: 7 }, containerStyle]}>
      {label ? <Txt variant="smallStrong">{label}</Txt> : null}
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textMuted}
          multiline={multiline}
          accessibilityLabel={label ?? props.placeholder}
          accessibilityHint={error ?? hint}
          secureTextEntry={secureTextEntry && !shown}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[
            typography.body,
            {
              color: colors.text,
              backgroundColor: colors.surface,
              borderWidth: 1.5,
              borderColor: error ? colors.danger : focused ? colors.primary : colors.border,
              borderRadius: radius.md,
              paddingHorizontal: 14,
              paddingRight: secureTextEntry ? 52 : 14,
              paddingVertical: multiline ? spacing.md : 0,
              minHeight: multiline ? 120 : 50,
              textAlignVertical: multiline ? 'top' : 'center',
            },
            style,
          ]}
        />
        {secureTextEntry ? (
          <View style={{ position: 'absolute', right: 6 }}>
            <IconButton
              icon={shown ? 'eye-off-outline' : 'eye-outline'}
              label={shown ? 'Hide password' : 'Show password'}
              color={colors.textMuted}
              onPress={() => setShown((value) => !value)}
            />
          </View>
        ) : null}
      </View>
      {error ? (
        <FieldError text={error} />
      ) : hint ? (
        <Txt variant="small" muted>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
});

/** What is wrong with a field, right below it. */
export function FieldError({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <Row gap={6} style={{ alignItems: 'flex-start' }}>
      <Ionicons name="alert-circle" size={16} color={colors.danger} style={{ marginTop: 1 }} />
      <Txt variant="small" color={colors.danger} style={{ flex: 1 }}>
        {text}
      </Txt>
    </Row>
  );
}

/** A chosen or attached file. */
export function FileName({ name }: { name: string }) {
  const { colors } = useTheme();
  return (
    <Row gap={spacing.sm} style={{ flex: 1 }}>
      <Ionicons name="document-attach-outline" size={20} color={colors.primary} />
      <Txt numberOfLines={1} style={{ flex: 1 }}>
        {name}
      </Txt>
    </Row>
  );
}

export function SwitchRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between' }} gap={spacing.md}>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong">{label}</Txt>
        {description ? (
          <Txt variant="small" muted>
            {description}
          </Txt>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={value ? colors.onPrimary : '#FFFFFF'}
        // Without this the web version paints the knob of an active switch teal.
        {...(Platform.OS === 'web' ? { activeThumbColor: colors.onPrimary } : null)}
        accessibilityLabel={label}
      />
    </Row>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  const { colors } = useTheme();
  const fg = selected ? colors.background : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      hitSlop={4}
      style={(state) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        height: 38,
        borderRadius: 10,
        backgroundColor: selected ? colors.text : state.pressed || isHovered(state) ? colors.surfaceMuted : colors.surface,
      })}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? fg : colors.textMuted} /> : null}
      <Txt variant="smallStrong" color={fg}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function ChipScroller({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}
      style={{ marginHorizontal: -spacing.lg, flexGrow: 0 }}
    >
      {children}
    </ScrollView>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surfaceMuted,
        borderRadius: radius.md,
        padding: 4,
      }}
      accessibilityRole="tablist"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              height: 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.sm,
              backgroundColor: active ? (isDark ? colors.border : colors.surface) : 'transparent',
            }}
          >
            <Txt
              variant="smallStrong"
              color={active ? colors.text : colors.textMuted}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ paddingHorizontal: 4 }}
            >
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Display ----------

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'premium';

export function toneColors(tone: Tone, c: Palette) {
  switch (tone) {
    case 'primary':
      return { bg: c.primarySoft, fg: c.primary };
    case 'success':
      return { bg: c.successSoft, fg: c.success };
    case 'warning':
      return { bg: c.warningSoft, fg: c.warning };
    case 'danger':
      return { bg: c.dangerSoft, fg: c.danger };
    case 'info':
      return { bg: c.infoSoft, fg: c.info };
    case 'premium':
      return { bg: c.premiumSoft, fg: c.premium };
    default:
      return { bg: c.surfaceMuted, fg: c.textMuted };
  }
}

export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const { colors } = useTheme();
  const t = toneColors(tone, colors);
  return (
    // The outer row keeps the badge as wide as its text and lets whatever it sits in align it.
    <View style={{ flexDirection: 'row' }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          flexShrink: 1,
          backgroundColor: t.bg,
          borderRadius: 7,
          paddingHorizontal: 9,
          paddingVertical: 4,
        }}
      >
        {icon ? <Ionicons name={icon} size={13} color={t.fg} /> : null}
        <Txt variant="caption" color={t.fg}>
          {label}
        </Txt>
      </View>
    </View>
  );
}

/** How far something has got. The number belongs next to it: the bar alone is not enough for everyone. */
export function ProgressBar({ value, height }: { value: number; height?: number }) {
  return <ProgressStroke value={value} height={height} />;
}

export function Avatar({ name, uri, size = 44 }: { name: string | null | undefined; uri?: string | null; size?: number }) {
  const { colors } = useTheme();
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceMuted }}
        contentFit="cover"
        accessibilityLabel={name ? `Photo of ${name}` : 'Photo'}
      />
    );
  }
  const initials =
    (name ?? '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt variant="bodyStrong" color={colors.primary} style={{ fontSize: size * 0.36, lineHeight: size * 0.5 }}>
        {initials}
      </Txt>
    </View>
  );
}

export function ListRow({
  icon,
  leading,
  title,
  subtitle,
  right,
  action,
  onPress,
  tone,
  chevron = !!onPress,
}: {
  icon?: IconName;
  /** A picture in the place of the icon. */
  leading?: ReactNode;
  title: string;
  subtitle?: string | null;
  /** More to read at the end of the row. */
  right?: ReactNode;
  /** A button of its own at the end of the row, next to what the row itself does. */
  action?: ReactNode;
  onPress?: () => void;
  tone?: Tone;
  chevron?: boolean;
}) {
  const { colors } = useTheme();
  const t = toneColors(tone ?? 'primary', colors);
  const content = (
    <>
      {leading ?? (icon ? <Ionicons name={icon} size={23} color={t.fg} style={{ width: 26, textAlign: 'center' }} /> : null)}
      <View style={{ flex: 1, gap: 1 }}>
        <Txt variant="bodyStrong" numberOfLines={2}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="small" muted numberOfLines={2}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
      {chevron ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </>
  );
  const style: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 58,
    paddingVertical: 10,
  };
  if (!onPress) {
    return (
      <View style={style}>
        {content}
        {action}
      </View>
    );
  }
  const row = (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={(state) => [
        style,
        !!action && { flex: 1 },
        // The rows sit in padded cards; the shade under the pointer reaches a little past the text.
        { marginHorizontal: -spacing.sm, paddingHorizontal: spacing.sm, borderRadius: 10 },
        (state.pressed || isHovered(state)) && { backgroundColor: colors.surfaceMuted },
      ]}
    >
      {content}
    </Pressable>
  );
  if (!action) return row;
  return (
    <Row gap={spacing.md}>
      {row}
      {action}
    </Row>
  );
}

/** One number that matters, with what it counts below it. */
export function StatTile({ label, value, icon, tone = 'primary' }: { label: string; value: string; icon: IconName; tone?: Tone }) {
  const { colors } = useTheme();
  const t = toneColors(tone, colors);
  const [width, setWidth] = useState(0);
  // A digit is about half as wide as it is high. Long amounts get smaller instead of losing their end.
  const needed = value.length * 0.52;
  const size = width ? Math.min(30, Math.floor(width / needed)) : 30;
  return (
    // Short numbers fit three in a row on a phone; the icon makes room for them there.
    <Card style={{ flex: 1, minWidth: value.length > 4 ? 140 : 100, alignSelf: 'stretch', gap: 2 }}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} />
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Txt variant="display" numberOfLines={1} style={{ flexShrink: 1, fontSize: size, lineHeight: 35, fontVariant: ['tabular-nums'] }}>
          {value}
        </Txt>
        {width >= Math.max(110, needed * 30 + 27) ? <Ionicons name={icon} size={19} color={t.fg} style={{ marginTop: 6 }} /> : null}
      </Row>
      <Txt variant="small" muted>
        {label}
      </Txt>
    </Card>
  );
}

export function Banner({ tone = 'info', icon, title, message, children }: {
  tone?: Tone;
  icon?: IconName;
  title: string;
  message?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const t = toneColors(tone, colors);
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: radius.lg, padding: spacing.lg, gap: 6 }}>
      <Row gap={10}>
        {icon ? <Ionicons name={icon} size={20} color={t.fg} /> : null}
        <Txt variant="bodyStrong" color={t.fg} style={{ flex: 1 }}>
          {title}
        </Txt>
      </Row>
      {message ? <Txt variant="small">{message}</Txt> : null}
      {children}
    </View>
  );
}

// ---------- States ----------

/** Lines waiting to be written on: the shape of what is coming, instead of a spinner. */
export function Loading({ label }: { label?: string }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) return;
    const step = (toValue: number) =>
      Animated.timing(pulse, { toValue, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    const animation = Animated.loop(Animated.sequence([step(0.45), step(1)]));
    animation.start();
    return () => animation.stop();
  }, [pulse, reduced]);
  const line = (width: `${number}%`, height = 12) => <View style={{ width, height, borderRadius: 6, backgroundColor: colors.surfaceMuted }} />;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}
      style={[{ paddingVertical: spacing.lg, paddingHorizontal: spacing.lg, gap: spacing.lg }, column(820)]}
    >
      {label ? <Txt muted>{label}</Txt> : null}
      <Animated.View style={{ opacity: pulse, gap: spacing.xl }}>
        {[0, 1, 2].map((row) => (
          <View key={row} style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
            <View style={{ width: 46, height: 58, borderRadius: 4, borderTopRightRadius: 10, borderBottomRightRadius: 10, backgroundColor: colors.surfaceMuted }} />
            <View style={{ flex: 1, gap: 10 }}>
              {line(row === 1 ? '56%' : '72%', 14)}
              {line(row === 1 ? '38%' : '46%')}
            </View>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

export function EmptyState({
  icon = 'sparkles-outline',
  art,
  title,
  message,
  action,
  onAction,
}: {
  icon?: IconName;
  /** A drawing in place of the icon. */
  art?: ReactNode;
  title: string;
  message?: string;
  action?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl, gap: 6 }}>
      {art ?? <Ionicons name={icon} size={40} color={colors.primary} style={{ marginBottom: spacing.sm }} />}
      <Txt variant="h2" center>
        {title}
      </Txt>
      {message ? (
        <Txt muted center style={{ maxWidth: 420 }}>
          {message}
        </Txt>
      ) : null}
      {action && onAction ? <Button title={action} onPress={onAction} style={{ marginTop: spacing.lg }} /> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <EmptyState
      icon="cloud-offline-outline"
      title="Couldn't load this"
      message={errorMessage(error)}
      action={onRetry ? 'Try again' : undefined}
      onAction={onRetry}
    />
  );
}

/** A question's answer as stars: display only, or an input when onChange is given. */
export function Stars({ value, onChange, size = 16 }: { value: number; onChange?: (value: number) => void; size?: number }) {
  const { colors } = useTheme();
  if (!onChange) {
    return (
      <Row gap={2}>
        <View accessible accessibilityLabel={`${value} of 5 stars`} style={{ flexDirection: 'row', gap: 2 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Ionicons key={n} name={n <= value ? 'star' : 'star-outline'} size={size} color={colors.star} />
          ))}
        </View>
      </Row>
    );
  }
  return (
    <Row gap={spacing.sm}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          onPress={() => onChange(n)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`}
          accessibilityState={{ selected: n === value }}
        >
          <Ionicons name={n <= value ? 'star' : 'star-outline'} size={size} color={colors.star} />
        </Pressable>
      ))}
    </Row>
  );
}

/** A small round counter, e.g. unread messages. Nothing is drawn for zero. */
export function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <View
      style={{
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        paddingHorizontal: 5,
        backgroundColor: '#C81E3A',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 15 }}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

/** Search box used above lists. */
export function SearchBox({ value, onChangeText, placeholder }: { value: string; onChangeText: (text: string) => void; placeholder: string }) {
  const { colors } = useTheme();
  return (
    <Row
      gap={spacing.sm}
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingLeft: 14,
        paddingRight: 4,
        height: 50,
      }}
    >
      <Ionicons name="search" size={20} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        returnKeyType="search"
        style={[typography.body, { flex: 1, color: colors.text, height: '100%', paddingVertical: 0 }]}
      />
      {value ? <IconButton icon="close-circle" label="Clear search" color={colors.textMuted} onPress={() => onChangeText('')} /> : null}
    </Row>
  );
}

/** The text after the user has stopped typing for a moment. */
export function useSettled(text: string, ms = 300): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), ms);
    return () => clearTimeout(timer);
  }, [text, ms]);
  return settled;
}

/** Content width for reading and forms on large screens. */
export function column(maxWidth: number) {
  return { maxWidth, width: '100%', alignSelf: 'center' } as const;
}
