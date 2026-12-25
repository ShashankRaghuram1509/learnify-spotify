import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/types';
import { useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(active: IconName, inactive: IconName) {
  return function TabIcon({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) {
    return <Ionicons name={focused ? active : inactive} size={size - 2} color={typeof color === 'string' ? color : undefined} />;
  };
}

/** Students learn, teachers teach and grade, admins run the platform; each gets the tabs they need. */
export default function TabsLayout() {
  const { role } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const onlyFor = (...roles: Role[]) => (roles.includes(role) ? undefined : null);
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 58 + insets.bottom },
        tabBarLabelStyle: { fontWeight: '600', fontSize: 11, lineHeight: 15 },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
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
