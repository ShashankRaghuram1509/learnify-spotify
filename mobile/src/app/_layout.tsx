import Ionicons from '@expo/vector-icons/Ionicons';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ApiError } from '@/lib/api';
import { Button, EmptyState } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ToastProvider } from '@/lib/feedback';
import { RealtimeProvider } from '@/lib/realtime';
import { useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** A screen opened from a notification or a link gets the tabs behind it, so there is always a way back. */
export const unstable_settings = { anchor: '(tabs)' };

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Retry only what may succeed later: network failures and server errors.
      retry: (count, error) => error instanceof ApiError && (error.status === 0 || error.status >= 500) && count < 2,
    },
  },
});

if (Platform.OS !== 'web') {
  // Refetch stale data when the app returns to the foreground.
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <RealtimeProvider>
              <RootNavigator />
            </RealtimeProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { status, retry, signOut } = useAuth();
  const { colors, isDark } = useTheme();
  // Load the icon font up front so icons never render blank; a failed load still lets the app start.
  const [fontsLoaded, fontError] = useFonts(Ionicons.font);
  const ready = status !== 'loading' && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [ready]);

  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [colors, isDark]);

  if (!ready) {
    return null;
  }
  if (status === 'unreachable') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background, padding: 24, gap: 12 }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <EmptyState
          icon="cloud-offline-outline"
          title="Can’t reach Learnify"
          message="Check your internet connection. You are still signed in."
          action="Try again"
          onAction={retry}
        />
        <Button title="Sign out" variant="ghost" onPress={signOut} />
      </View>
    );
  }
  const signedIn = status === 'signedIn';
  const modal = { presentation: 'modal' as const };
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={!signedIn} redirectTo="(tabs)">
          <Stack.Screen name="sign-in" options={{ headerShown: false, title: 'Sign in' }} />
          <Stack.Screen name="sign-up" options={{ title: 'Create account' }} />
          <Stack.Screen name="forgot-password" options={{ title: 'Reset password' }} />
        </Stack.Protected>
        <Stack.Screen name="contact" options={{ title: 'Contact us' }} />
        <Stack.Protected guard={signedIn} redirectTo="sign-in">
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Learnify' }} />
          <Stack.Screen name="course/[id]" options={{ title: 'Course' }} />
          <Stack.Screen name="learn/[id]" options={{ title: 'Learn' }} />
          <Stack.Screen name="assignment/[id]" options={{ title: 'Assignment' }} />
          <Stack.Screen name="test/[id]" options={{ title: 'Test' }} />
          <Stack.Screen name="certificates" options={{ title: 'Certificates' }} />
          <Stack.Screen name="progress" options={{ title: 'My progress' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="notification-settings" options={{ title: 'Notification settings' }} />
          <Stack.Screen name="chat/index" options={{ title: 'Messages' }} />
          <Stack.Screen name="chat/[id]" options={{ title: 'Conversation' }} />
          <Stack.Screen name="chat/new" options={{ ...modal, title: 'New message' }} />
          <Stack.Screen name="sessions/index" options={{ title: 'Live sessions' }} />
          <Stack.Screen name="sessions/form" options={{ ...modal, title: 'Live session' }} />
          <Stack.Screen name="assistant/index" options={{ title: 'AI assistant' }} />
          <Stack.Screen name="assistant/[id]" options={{ title: 'AI assistant' }} />
          <Stack.Screen name="placements/index" options={{ title: 'Placements' }} />
          <Stack.Screen name="placements/job/[id]" options={{ title: 'Job' }} />
          <Stack.Screen name="placements/apply/[id]" options={{ ...modal, title: 'Apply' }} />
          <Stack.Screen name="placements/application/[id]" options={{ title: 'Application' }} />
          <Stack.Screen name="placements/recommend/[id]" options={{ ...modal, title: 'Recommendation' }} />
          <Stack.Screen name="plans" options={{ title: 'Plans' }} />
          <Stack.Screen name="payments" options={{ title: 'Payment history' }} />
          <Stack.Screen name="payment-result" options={{ title: 'Payment', headerBackVisible: false }} />
          <Stack.Screen name="edit-profile" options={{ ...modal, title: 'Edit profile' }} />
          <Stack.Screen name="change-password" options={{ ...modal, title: 'Change password' }} />
          <Stack.Screen name="delete-account" options={{ ...modal, title: 'Delete account' }} />
          <Stack.Screen name="review/[id]" options={{ ...modal, title: 'Rate this course' }} />
          <Stack.Screen name="teach/course/[id]" options={{ title: 'Manage course' }} />
          <Stack.Screen name="teach/course-form" options={{ ...modal, title: 'Course details' }} />
          <Stack.Screen name="teach/curriculum/[id]" options={{ title: 'Curriculum' }} />
          <Stack.Screen name="teach/lesson-form" options={{ ...modal, title: 'Lesson' }} />
          <Stack.Screen name="teach/resource-form" options={{ ...modal, title: 'Resource' }} />
          <Stack.Screen name="teach/students/[id]" options={{ title: 'Students' }} />
          <Stack.Screen name="teach/assignment-form" options={{ ...modal, title: 'Assignment' }} />
          <Stack.Screen name="teach/submissions/[id]" options={{ title: 'Submissions' }} />
          <Stack.Screen name="teach/submission/[id]" options={{ title: 'Submission' }} />
          <Stack.Screen name="teach/performance" options={{ title: 'Student performance' }} />
          <Stack.Screen name="teach/earnings" options={{ title: 'Course sales' }} />
          <Stack.Screen name="teach/feedback" options={{ title: 'Course feedback' }} />
          <Stack.Screen name="teach/placements" options={{ title: 'My students’ applications' }} />
          <Stack.Screen name="admin/payments" options={{ title: 'Payments' }} />
          <Stack.Screen name="admin/analytics" options={{ title: 'Analytics' }} />
          <Stack.Screen name="admin/reviews" options={{ title: 'Course reviews' }} />
          <Stack.Screen name="admin/feedback-form" options={{ ...modal, title: 'Feedback for the instructor' }} />
          <Stack.Screen name="admin/messages" options={{ title: 'Inbox' }} />
          <Stack.Screen name="admin/placements" options={{ title: 'Placements' }} />
          <Stack.Screen name="admin/company-form" options={{ ...modal, title: 'Company' }} />
          <Stack.Screen name="admin/job-form" options={{ ...modal, title: 'Job opening' }} />
          <Stack.Screen name="admin/new-instructor" options={{ ...modal, title: 'New instructor' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
