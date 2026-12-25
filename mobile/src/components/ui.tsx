import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { type ComponentProps, forwardRef, type ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  type StyleProp,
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
import { type Palette, radius, spacing, type TextVariant, typography, useTheme } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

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
  contentStyle,
}: {
  children: ReactNode;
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
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboard }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[
            { padding, paddingBottom: footer ? padding : padding + insets.bottom, gap: spacing.lg },
            contentStyle,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            ) : undefined
          }
        >
          {children}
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
          <View style={{ width: '100%', maxWidth: 720, alignSelf: 'center' }}>{footer}</View>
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
    borderWidth: 1,
    borderColor: colors.border,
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
      style={({ pressed }) => [base, pressed && { opacity: 0.85, transform: [{ scale: 0.995 }] }, style]}
    >
      {children}
    </Pressable>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: spacing.xs }}>
      <Txt variant="h2">{title}</Txt>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Txt variant="smallStrong" color={colors.primary}>
            {action}
          </Txt>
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

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

function buttonColors(variant: ButtonVariant, c: Palette) {
  switch (variant) {
    case 'primary':
      return { bg: c.primary, pressed: c.primaryPressed, fg: c.onPrimary, border: c.primary };
    case 'secondary':
      return { bg: c.primarySoft, pressed: c.surfaceMuted, fg: c.primary, border: c.primarySoft };
    case 'outline':
      return { bg: 'transparent', pressed: c.surfaceMuted, fg: c.text, border: c.border };
    case 'ghost':
      return { bg: 'transparent', pressed: c.surfaceMuted, fg: c.primary, border: 'transparent' };
    case 'danger':
      return { bg: c.dangerSoft, pressed: c.dangerSoft, fg: c.danger, border: c.dangerSoft };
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
  const height = size === 'sm' ? 36 : size === 'lg' ? 52 : 46;
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        {
          height,
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.lg,
          borderRadius: radius.md,
          backgroundColor: pressed ? c.pressed : c.bg,
          borderWidth: 1,
          borderColor: c.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={c.fg} /> : null}
          <Txt variant={size === 'sm' ? 'smallStrong' : 'bodyStrong'} color={c.fg} numberOfLines={1}>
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
      hitSlop={8}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
      })}
    >
      <Ionicons name={icon} size={20} color={color ?? colors.text} />
    </Pressable>
  );
}

// ---------- Inputs ----------

export const Field = forwardRef<
  TextInputInstance,
  TextInputProps & { label?: string; error?: string | null; hint?: string; containerStyle?: StyleProp<ViewStyle> }
>(function Field({ label, error, hint, containerStyle, style, multiline, ...props }, ref) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? <Txt variant="smallStrong">{label}</Txt> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        accessibilityLabel={label ?? props.placeholder}
        accessibilityHint={error ?? hint}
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
            borderWidth: 1,
            borderColor: error ? colors.danger : focused ? colors.primary : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: multiline ? spacing.md : 0,
            minHeight: multiline ? 110 : 46,
            textAlignVertical: multiline ? 'top' : 'center',
          },
          style,
        ]}
      />
      {error ? (
        <Txt variant="small" color={colors.danger}>
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="small" muted>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
});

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
        thumbColor="#FFFFFF"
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
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: spacing.md,
        height: 34,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : pressed ? colors.surfaceMuted : colors.surface,
      })}
    >
      {icon ? <Ionicons name={icon} size={14} color={selected ? colors.onPrimary : colors.textMuted} /> : null}
      <Txt variant="smallStrong" color={selected ? colors.onPrimary : colors.text}>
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
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surfaceMuted,
        borderRadius: radius.md,
        padding: 3,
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
              height: 34,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.sm + 1,
              backgroundColor: active ? colors.surface : 'transparent',
              ...(active
                ? { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }
                : null),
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

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'premium';

export function toneColors(tone: Tone, c: Palette) {
  switch (tone) {
    case 'success':
      return { bg: c.primarySoft, fg: c.primary };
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
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        backgroundColor: t.bg,
        borderRadius: radius.pill,
        paddingHorizontal: 8,
        paddingVertical: 3,
      }}
    >
      {icon ? <Ionicons name={icon} size={12} color={t.fg} /> : null}
      <Txt variant="smallStrong" color={t.fg} style={{ fontSize: 12, lineHeight: 16 }}>
        {label}
      </Txt>
    </View>
  );
}

export function ProgressBar({ value, height = 6, tone }: { value: number; height?: number; tone?: string }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View
      style={{ height, borderRadius: height, backgroundColor: colors.surfaceMuted, overflow: 'hidden' }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
    >
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: height, backgroundColor: tone ?? colors.primary }} />
    </View>
  );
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
      <Txt variant="bodyStrong" color={colors.primary} style={{ fontSize: size * 0.38, lineHeight: size * 0.5 }}>
        {initials}
      </Txt>
    </View>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  right,
  onPress,
  tone,
  chevron = !!onPress,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
  onPress?: () => void;
  tone?: Tone;
  chevron?: boolean;
}) {
  const { colors } = useTheme();
  const t = toneColors(tone ?? 'success', colors);
  const content = (
    <>
      {icon ? (
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: radius.md,
            backgroundColor: t.bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={icon} size={19} color={t.fg} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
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
  const style: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md };
  if (!onPress) {
    return <View style={style}>{content}</View>;
  }
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}>
      {content}
    </Pressable>
  );
}

export function StatTile({ label, value, icon, tone = 'success' }: { label: string; value: string; icon: IconName; tone?: Tone }) {
  const { colors } = useTheme();
  const t = toneColors(tone, colors);
  return (
    <Card style={{ flex: 1, minWidth: 140 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: radius.sm,
          backgroundColor: t.bg,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.sm,
        }}
      >
        <Ionicons name={icon} size={18} color={t.fg} />
      </View>
      <Txt variant="title">{value}</Txt>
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
    <View style={{ backgroundColor: t.bg, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm }}>
      <Row>
        {icon ? <Ionicons name={icon} size={18} color={t.fg} /> : null}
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

export function Loading({ label }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: spacing.md }}>
      <ActivityIndicator size="large" color={colors.primary} />
      {label ? <Txt muted>{label}</Txt> : null}
    </View>
  );
}

export function EmptyState({
  icon = 'sparkles-outline',
  title,
  message,
  action,
  onAction,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  action?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl, gap: spacing.sm }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.sm,
        }}
      >
        <Ionicons name={icon} size={28} color={colors.primary} />
      </View>
      <Txt variant="h3" center>
        {title}
      </Txt>
      {message ? (
        <Txt muted center>
          {message}
        </Txt>
      ) : null}
      {action && onAction ? <Button title={action} onPress={onAction} style={{ marginTop: spacing.md }} /> : null}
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
            <Ionicons key={n} name={n <= value ? 'star' : 'star-outline'} size={size} color={colors.premium} />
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
          <Ionicons name={n <= value ? 'star' : 'star-outline'} size={size} color={colors.premium} />
        </Pressable>
      ))}
    </Row>
  );
}

/** A small round counter, e.g. unread messages. Nothing is drawn for zero. */
export function CountBadge({ count }: { count: number }) {
  const { colors } = useTheme();
  if (count <= 0) return null;
  return (
    <View
      style={{
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        paddingHorizontal: 6,
        backgroundColor: colors.danger,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 11, lineHeight: 14, fontWeight: '700' }}>{count > 99 ? '99+' : count}</Text>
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
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        height: 46,
      }}
    >
      <Ionicons name="search" size={18} color={colors.textMuted} />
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
