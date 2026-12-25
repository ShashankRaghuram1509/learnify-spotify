import { AlbertSans_400Regular } from '@expo-google-fonts/albert-sans/400Regular';
import { AlbertSans_400Regular_Italic } from '@expo-google-fonts/albert-sans/400Regular_Italic';
import { AlbertSans_500Medium } from '@expo-google-fonts/albert-sans/500Medium';
import { AlbertSans_600SemiBold } from '@expo-google-fonts/albert-sans/600SemiBold';
import { AlbertSans_700Bold } from '@expo-google-fonts/albert-sans/700Bold';
import { AnekLatin_700Bold } from '@expo-google-fonts/anek-latin/700Bold';
import { AnekLatin_800ExtraBold } from '@expo-google-fonts/anek-latin/800ExtraBold';
import { Kalam_700Bold } from '@expo-google-fonts/kalam/700Bold';
import Ionicons from '@expo/vector-icons/Ionicons';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { loadAsync, useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Platform, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Sidebar } from '@/components/Sidebar';
import { Button, EmptyState } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ToastProvider } from '@/lib/feedback';
import { usePageStyle } from '@/lib/page';
import { RealtimeProvider } from '@/lib/realtime';
import { fonts, loadThemeChoice, useTheme, WIDE } from '@/theme';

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
  const { width } = useWindowDimensions();
  const path = usePathname();
  usePageStyle(colors, isDark);
  // Load the fonts up front so text and icons never jump or render blank; a failed load still lets the app start.
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    AlbertSans_400Regular,
    AlbertSans_400Regular_Italic,
    AlbertSans_500Medium,
    AlbertSans_600SemiBold,
    AlbertSans_700Bold,
    AnekLatin_700Bold,
    AnekLatin_800ExtraBold,
  });
  const [themeLoaded, setThemeLoaded] = useState(false);
  useEffect(() => {
    loadThemeChoice().finally(() => setThemeLoaded(true));
    // The handwriting is only used for marks, and it is a big file: nobody has to wait for it.
    loadAsync({ Kalam_700Bold }).catch(() => undefined);
  }, []);
  const ready = status !== 'loading' && themeLoaded && (fontsLoaded || !!fontError);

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
        card: colors.background,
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
  // During a test there is nothing to go to.
  const sidebar = signedIn && width >= WIDE && !path.startsWith('/test/');
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
        {sidebar ? <Sidebar /> : null}
        <View style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
              headerTitleStyle: { fontFamily: fonts.heading, fontSize: 20 },
              // On a wide window the title stands above the column of the page, which is centred.
              headerTitleAlign: sidebar ? 'center' : 'left',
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
              <Stack.Screen name="teach/curriculum/[id]" options={{ title: 'Lessons' }} />
              <Stack.Screen name="teach/lesson-form" options={{ ...modal, title: 'Lesson' }} />
              <Stack.Screen name="teach/resource-form" options={{ ...modal, title: 'File or link' }} />
              <Stack.Screen name="teach/students/[id]" options={{ title: 'Students' }} />
              <Stack.Screen name="teach/assignment-form" options={{ ...modal, title: 'Assignment' }} />
              <Stack.Screen name="teach/submissions/[id]" options={{ title: 'Answers' }} />
              <Stack.Screen name="teach/submission/[id]" options={{ title: 'Answer' }} />
              <Stack.Screen name="teach/performance" options={{ title: 'Performance' }} />
              <Stack.Screen name="teach/earnings" options={{ title: 'Sales' }} />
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
        </View>
      </View>
    </ThemeProvider>
  );
}
