import Ionicons from '@expo/vector-icons/Ionicons';
import { type Href, router, usePathname } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth, useUser } from '@/lib/auth';
import { SIDEBAR_WIDTH } from '@/lib/layout';
import { useUnread } from '@/lib/queries';
import type { Role } from '@/lib/types';
import { radius, spacing, useTheme } from '@/theme';

import { HighlightStroke, Wordmark } from './brand';
import { Avatar, CountBadge, type IconName, isHovered, Txt } from './ui';

interface Place {
  label: string;
  icon: IconName;
  href: Href;
  /** A screen of the tab bar; the others open on top of it. */
  tab?: boolean;
  /** Further screens that belong to this place. */
  covers?: string[];
  count?: 'messages';
}

const messages: Place = { label: 'Messages', icon: 'chatbubbles-outline', href: '/chat', count: 'messages' };
const sessions: Place = { label: 'Live sessions', icon: 'videocam-outline', href: '/sessions' };
const assistant: Place = { label: 'AI assistant', icon: 'sparkles-outline', href: '/assistant' };

const PLACES: Record<Role, Place[][]> = {
  student: [
    [
      { label: 'Home', icon: 'home-outline', href: '/', tab: true },
      { label: 'Explore', icon: 'compass-outline', href: '/explore', tab: true, covers: ['/course'] },
      { label: 'My learning', icon: 'library-outline', href: '/learning', tab: true, covers: ['/learn/', '/review'] },
      { label: 'Tasks', icon: 'checkbox-outline', href: '/tasks', tab: true, covers: ['/assignment', '/test'] },
    ],
    [messages, sessions, assistant],
    [
      { label: 'Placements', icon: 'briefcase-outline', href: '/placements' },
      { label: 'Progress', icon: 'stats-chart-outline', href: '/progress' },
      { label: 'Certificates', icon: 'ribbon-outline', href: '/certificates' },
      { label: 'Plans', icon: 'diamond-outline', href: '/plans' },
    ],
  ],
  teacher: [
    [
      { label: 'Home', icon: 'home-outline', href: '/', tab: true },
      { label: 'Teaching', icon: 'library-outline', href: '/learning', tab: true, covers: ['/teach/course', '/teach/curriculum', '/teach/lesson', '/teach/resource', '/teach/students', '/learn/'] },
      { label: 'Grading', icon: 'checkbox-outline', href: '/tasks', tab: true, covers: ['/teach/submission', '/teach/assignment', '/assignment', '/test'] },
      { label: 'Explore', icon: 'compass-outline', href: '/explore', tab: true, covers: ['/course'] },
    ],
    [messages, sessions, assistant],
    [
      { label: 'Performance', icon: 'stats-chart-outline', href: '/teach/performance' },
      { label: 'Placements', icon: 'briefcase-outline', href: '/teach/placements', covers: ['/placements'] },
      { label: 'Sales', icon: 'cash-outline', href: '/teach/earnings' },
      { label: 'Feedback', icon: 'chatbox-ellipses-outline', href: '/teach/feedback' },
    ],
  ],
  admin: [
    [
      { label: 'Home', icon: 'home-outline', href: '/', tab: true },
      { label: 'Courses', icon: 'library-outline', href: '/learning', tab: true, covers: ['/course', '/learn/', '/teach/course', '/teach/curriculum', '/teach/lesson', '/teach/resource', '/teach/students'] },
      { label: 'Users', icon: 'people-outline', href: '/users', tab: true, covers: ['/admin/new-instructor'] },
      { label: 'Payments', icon: 'receipt-outline', href: '/admin/payments' },
      { label: 'Analytics', icon: 'stats-chart-outline', href: '/admin/analytics' },
    ],
    [messages, { label: 'Inbox', icon: 'mail-outline', href: '/admin/messages' }, assistant],
    [
      { label: 'Placements', icon: 'briefcase-outline', href: '/admin/placements', covers: ['/admin/company', '/admin/job', '/placements'] },
      { label: 'Reviews', icon: 'star-half-outline', href: '/admin/reviews' },
      { label: 'Feedback', icon: 'chatbox-ellipses-outline', href: '/teach/feedback', covers: ['/admin/feedback'] },
    ],
  ],
};

function isHere(place: Place, path: string): boolean {
  if (place.href === '/') return path === '/';
  return [String(place.href), ...(place.covers ?? [])].some((start) => path === start || path.startsWith(start.endsWith('/') ? start : `${start}`));
}

/** Opens a place from anywhere: the screens on top are closed first, so "back" never leads through old places. */
function open(place: { href: Href; tab?: boolean }) {
  if (router.canDismiss()) router.dismissAll();
  if (place.tab) router.navigate(place.href);
  else router.push(place.href);
}

/** All places at one glance on a wide window, where the tab bar would leave most of them hidden. */
export function Sidebar() {
  const { role } = useAuth();
  const user = useUser();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const unread = useUnread();
  return (
    <View
      role="navigation"
      aria-label="Main"
      style={{ width: SIDEBAR_WIDTH, backgroundColor: colors.nav, paddingTop: insets.top + 20, paddingBottom: insets.bottom + spacing.md }}
    >
      <Pressable onPress={() => open({ href: '/', tab: true })} accessibilityRole="link" accessibilityLabel="Learnify, home" style={{ paddingHorizontal: 22, paddingBottom: 20 }}>
        <Wordmark size={36} onInk />
      </Pressable>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: 22 }} showsVerticalScrollIndicator={false}>
        {PLACES[role].map((group, i) => (
          <View key={i} style={{ gap: 2 }}>
            {group.map((place) => (
              <Item key={place.label} place={place} here={isHere(place, path)} count={place.count ? (unread.data?.[place.count] ?? 0) : 0} />
            ))}
          </View>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: 2 }}>
        <Item
          place={{ label: 'Notifications', icon: 'notifications-outline', href: '/notifications' }}
          here={path.startsWith('/notifications')}
          count={unread.data?.notifications ?? 0}
        />
        <Pressable
          onPress={() => open({ href: '/profile', tab: true })}
          accessibilityRole="link"
          accessibilityLabel="Profile and settings"
          style={(state) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            padding: 10,
            borderRadius: radius.md,
            backgroundColor: path === '/profile' || state.pressed || isHovered(state) ? colors.navHover : 'transparent',
          })}
        >
          <Avatar name={user.fullName} uri={user.avatarUrl} size={38} />
          <View style={{ flex: 1 }}>
            <Txt variant="smallStrong" color={colors.onNav} numberOfLines={1}>
              {user.fullName}
            </Txt>
            <Txt variant="caption" color={colors.onNavMuted}>
              Profile and settings
            </Txt>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

function Item({ place, here, count }: { place: Place; here: boolean; count: number }) {
  const { colors } = useTheme();
  const fg = here ? colors.onHighlight : colors.onNav;
  return (
    <Pressable
      onPress={() => open(place)}
      accessibilityRole="link"
      accessibilityLabel={count ? `${place.label}, ${count} unread` : place.label}
      aria-current={here ? 'page' : undefined}
      style={(state) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        height: 42,
        paddingHorizontal: spacing.md,
        borderRadius: 10,
        backgroundColor: !here && (state.pressed || isHovered(state)) ? colors.navHover : 'transparent',
      })}
    >
      {here ? <HighlightStroke /> : null}
      <Ionicons name={place.icon} size={20} color={here ? fg : colors.onNavMuted} />
      <Txt variant={here ? 'bodyStrong' : 'body'} color={fg} style={{ flex: 1 }} numberOfLines={1}>
        {place.label}
      </Txt>
      <CountBadge count={count} />
    </Pressable>
  );
}
