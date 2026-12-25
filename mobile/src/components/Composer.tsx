import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, spacing, typography, useTheme } from '@/theme';

import { column, Txt } from './ui';

/** The bar at the bottom of a conversation. */
export function ComposerBar({ children, keyboard }: { children: ReactNode; keyboard: number }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.background, paddingBottom: keyboard ? 0 : insets.bottom }}>
      <View style={[{ padding: spacing.md, paddingTop: spacing.sm }, column(820)]}>{children}</View>
    </View>
  );
}

/** A text box that grows with the text, and its send button. */
export function Composer({
  value,
  onChangeText,
  onSend,
  placeholder,
  label,
  sendLabel,
  busy,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  placeholder: string;
  /** What screen readers call the box and the button. */
  label: string;
  sendLabel: string;
  busy?: boolean;
}) {
  const { colors } = useTheme();
  const ready = !!value.trim() && !busy;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: spacing.sm,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
        borderRadius: radius.lg,
        padding: 5,
      }}
    >
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        multiline
        maxLength={4000}
        onKeyPress={(e) => {
          // On a computer Enter sends and Shift+Enter starts a new line, as in other chats.
          const key = e.nativeEvent as unknown as KeyboardEvent;
          if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey && !key.isComposing) {
            e.preventDefault();
            if (ready) onSend();
          }
        }}
        style={[typography.body, { flex: 1, minHeight: 44, maxHeight: 130, color: colors.text, paddingHorizontal: 10, paddingVertical: 10 }]}
      />
      <Pressable
        onPress={onSend}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityLabel={sendLabel}
        style={{ width: 44, height: 44, borderRadius: 13, backgroundColor: ready ? colors.primary : colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="arrow-up" size={22} color={ready ? colors.onPrimary : colors.textMuted} />
      </Pressable>
    </View>
  );
}

/** What you wrote is in blue ink on the right; what others wrote is on paper on the left. */
export function Bubble({ text, mine, selectable = true }: { text: string; mine: boolean; selectable?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: mine ? colors.primary : colors.surface,
        borderRadius: radius.lg,
        borderBottomRightRadius: mine ? 5 : radius.lg,
        borderBottomLeftRadius: mine ? radius.lg : 5,
        paddingHorizontal: 14,
        paddingVertical: 9,
      }}
    >
      <Txt selectable={selectable} color={mine ? colors.onPrimary : colors.text}>
        {text}
      </Txt>
    </View>
  );
}
