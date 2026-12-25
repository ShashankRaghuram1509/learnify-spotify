import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HighlightStroke } from '@/components/brand';
import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/types';
import { fonts, useTheme, WIDE } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(active: IconName, inactive: IconName) {
  return function TabIcon({ focused }: { focused: boolean }) {
    const { colors } = useTheme();
    return (
      <View style={{ width: 52, height: 30, alignItems: 'center', justifyContent: 'center' }}>
        {focused ? <HighlightStroke /> : null}
        <Ionicons name={focused ? active : inactive} size={22} color={focused ? colors.onHighlight : colors.textMuted} />
      </View>
    );
  };
}

/** Students learn, teachers teach and grade, admins run the platform; each gets the tabs they need. */
export default function TabsLayout() {
  const { role } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const onlyFor = (...roles: Role[]) => (roles.includes(role) ? undefined : null);
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        // On a wide window the sidebar takes over.
        tabBarStyle: {
          display: width >= WIDE ? 'none' : 'flex',
          backgroundColor: colors.surface,
          borderTopWidth: 0,
          elevation: 0,
          height: 66 + insets.bottom,
          paddingTop: 6,
        },
        tabBarIconStyle: { width: 52, height: 30 },
        tabBarLabelStyle: { fontFamily: fonts.strong, fontSize: 11.5, lineHeight: 16 },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 27, letterSpacing: -0.4 },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false, tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen
        name="explore"
        options={{ title: 'Explore', href: onlyFor('student', 'teacher'), tabBarIcon: icon('compass', 'compass-outline') }}
      />
      <Tabs.Screen
        name="learning"
        options={{
          title: role === 'student' ? 'My learning' : role === 'teacher' ? 'Teaching' : 'Courses',
          tabBarIcon: icon('library', 'library-outline'),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: role === 'teacher' ? 'Grading' : 'Tasks',
          href: onlyFor('student', 'teacher'),
          tabBarIcon: icon('checkbox', 'checkbox-outline'),
        }}
      />
      <Tabs.Screen name="users" options={{ title: 'Users', href: onlyFor('admin'), tabBarIcon: icon('people', 'people-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-circle', 'person-circle-outline') }} />
    </Tabs>
  );
}
