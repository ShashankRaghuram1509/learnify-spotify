import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Modal, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { palettes, radius, spacing, typography, useTheme } from '@/theme';

import { errorMessage } from './api';

type ToastTone = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastApi {
  show(message: string, tone?: ToastTone): void;
  success(message: string): void;
  error(error: unknown): void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const nextId = useRef(1);
  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    setToast({ id: nextId.current++, message, tone });
  }, []);
  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (message) => show(message, 'success'),
      error: (error) => show(errorMessage(error), 'error'),
    }),
    [show],
  );
  return (
    <ToastContext.Provider value={api}>
      {children}
      {Platform.OS === 'web' ? <ConfirmDialog /> : null}
      {toast ? <ToastView key={toast.id} toast={toast} onDone={() => setToast(null)} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const native = Platform.OS !== 'web';
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: native }),
      Animated.delay(toast.tone === 'error' ? 4200 : 2600),
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: native }),
    ]).start(({ finished }) => finished && onDone());
  }, [opacity, onDone, toast.tone]);
  const icon = toast.tone === 'success' ? 'checkmark-circle' : toast.tone === 'error' ? 'alert-circle' : 'information-circle';
  // The toast stands on the text colour, which is dark in the light theme: its icon needs the other palette.
  const other = isDark ? palettes.light : palettes.dark;
  const tint = toast.tone === 'success' ? other.success : toast.tone === 'error' ? other.danger : other.info;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 72, alignItems: 'center', opacity }}
    >
      <Pressable
        onPress={onDone}
        accessibilityRole="alert"
        style={{
          maxWidth: 520,
          marginHorizontal: spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          backgroundColor: colors.text,
          borderRadius: radius.md,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          shadowColor: '#000',
          shadowOpacity: 0.2,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}
      >
        <Ionicons name={icon} size={20} color={tint} />
        <View style={{ flexShrink: 1 }}>
          <Text style={[typography.smallStrong, { color: colors.background }]}>{toast.message}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function useToast(): ToastApi {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return value;
}

interface Question {
  title: string;
  message: string;
  confirmLabel: string;
  destructive: boolean;
  answer: (yes: boolean) => void;
}

let askOnWeb: ((question: Question) => void) | null = null;

/** A yes/no question. */
export function confirm(title: string, message: string, confirmLabel = 'OK', destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      if (askOnWeb) askOnWeb({ title, message, confirmLabel, destructive, answer: resolve });
      else resolve(false);
    });
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/**
 * The question inside the page. React Native Web has no Alert, and the browser's own dialog takes the focus away from the
 * window, which a proctored test would count as a warning.
 */
function ConfirmDialog() {
  const { colors } = useTheme();
  const [question, setQuestion] = useState<Question | null>(null);
  useEffect(() => {
    askOnWeb = setQuestion;
    return () => {
      askOnWeb = null;
    };
  }, []);
  const close = (yes: boolean) => {
    question?.answer(yes);
    setQuestion(null);
  };
  if (!question) return null;
  const button = (label: string, yes: boolean, fg: string, bg: string) => (
    <Pressable
      onPress={() => close(yes)}
      accessibilityRole="button"
      style={{ height: 46, paddingHorizontal: 20, borderRadius: radius.md, justifyContent: 'center', backgroundColor: bg }}
    >
      <Text style={[typography.bodyStrong, { color: fg }]}>{label}</Text>
    </Pressable>
  );
  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => close(false)}>
      <View style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
        <View
          role="alertdialog"
          aria-label={question.title}
          style={{ width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.sm }}
        >
          <Text style={[typography.h2, { color: colors.text }]}>{question.title}</Text>
          <Text style={[typography.body, { color: colors.textMuted }]}>{question.message}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.lg }}>
            {button('Cancel', false, colors.text, colors.surfaceMuted)}
            {button(
              question.confirmLabel,
              true,
              question.destructive ? '#FFFFFF' : colors.onPrimary,
              question.destructive ? '#C81E3A' : colors.primary,
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
