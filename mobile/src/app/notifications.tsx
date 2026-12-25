import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { PagedList } from '@/components/PagedList';
import { Card, EmptyState, Icon, IconButton, type IconName, Row, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { shortTime } from '@/lib/format';
import { openLink } from '@/lib/navigation';
import { keys, useNotifications } from '@/lib/queries';
import type { AppNotification } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

function iconFor(n: AppNotification): IconName {
  const link = n.link ?? '';
  if (link.startsWith('/sessions')) return 'videocam-outline';
  if (link.startsWith('/chat')) return 'chatbubble-outline';
  if (link.startsWith('/placements')) return 'briefcase-outline';
  if (link.startsWith('/payments')) return 'receipt-outline';
  if (link.startsWith('/certificates')) return 'ribbon-outline';
  if (link.startsWith('/assignment') || link.startsWith('/test')) return 'document-text-outline';
  if (link.startsWith('/learn') || link.startsWith('/explore') || link.startsWith('/course')) return 'book-outline';
  return 'notifications-outline';
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const notifications = useNotifications();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: keys.notifications });
    queryClient.invalidateQueries({ queryKey: keys.unread });
  };
  const readAll = useMutation({ mutationFn: () => api.post('/api/notifications/read-all'), onSuccess: refresh, onError: toast.error });
  const anyUnread = notifications.data?.pages.some((p) => p.content.some((n) => !n.read)) ?? false;

  const open = (n: AppNotification) => {
    if (!n.read) {
      api
        .post(`/api/notifications/${n.id}/read`)
        .then(refresh)
        .catch(() => undefined);
    }
    openLink(n.link);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Row gap={0}>
              {anyUnread ? <IconButton icon="checkmark-done-outline" label="Mark all as read" onPress={() => readAll.mutate()} /> : null}
              <IconButton icon="settings-outline" label="Notification settings" onPress={() => router.push('/notification-settings')} />
            </Row>
          ),
        }}
      />
      <PagedList
        query={notifications}
        itemsOf={(p) => p.content}
        keyOf={(n) => n.id}
        renderItem={(n) => (
          // What is new lies on top; what has been read sinks into the page.
          <Card onPress={() => open(n)} style={n.read ? { backgroundColor: 'transparent', borderColor: 'transparent' } : undefined}>
            <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
              <Icon name={iconFor(n)} size={22} color={n.read ? colors.textMuted : colors.primary} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Txt variant={n.read ? 'body' : 'bodyStrong'} style={{ flex: 1 }}>
                    {n.title}
                  </Txt>
                  <Txt variant="small" muted>
                    {shortTime(n.createdAt)}
                  </Txt>
                </Row>
                {n.body ? (
                  <Txt variant="small" muted>
                    {n.body}
                  </Txt>
                ) : null}
              </View>
            </Row>
          </Card>
        )}
        empty={
          <EmptyState icon="notifications-outline" title="Nothing new" message="Grades, messages, live sessions and payments show up here." />
        }
      />
    </>
  );
}
