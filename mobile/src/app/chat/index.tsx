import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Avatar, Button, Card, column, CountBadge, Divider, EmptyState, ErrorState, IconButton, Loading, Row, Screen, Txt } from '@/components/ui';
import { shortTime } from '@/lib/format';
import { useConversations } from '@/lib/queries';
import { spacing } from '@/theme';

export default function ConversationsScreen() {
  const conversations = useConversations();
  const list = conversations.data ?? [];
  return (
    <>
      <Stack.Screen
        options={{ headerRight: () => <IconButton icon="create-outline" label="New message" onPress={() => router.push('/chat/new')} /> }}
      />
      <Screen contentStyle={column(820)} refreshing={conversations.isRefetching} onRefresh={() => conversations.refetch()}>
        {conversations.isLoading ? (
          <Loading />
        ) : !conversations.data ? (
          <ErrorState error={conversations.error} onRetry={() => conversations.refetch()} />
        ) : list.length ? (
          <Card padded={false}>
            {list.map((c, i) => (
              <View key={c.id}>
                {i > 0 ? <Divider /> : null}
                <Card padded={false} style={{ borderWidth: 0 }} onPress={() => router.push(`/chat/${c.id}`)}>
                  <Row gap={spacing.md} style={{ padding: spacing.lg }}>
                    <Avatar name={c.otherName} size={44} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                          {c.otherName ?? 'Former user'}
                        </Txt>
                        <Txt variant="small" muted>
                          {shortTime(c.lastMessageAt)}
                        </Txt>
                      </Row>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Txt variant={c.unread ? 'smallStrong' : 'small'} muted={!c.unread} numberOfLines={1} style={{ flex: 1 }}>
                          {c.lastMessage ? `${c.lastMessageMine ? 'You: ' : ''}${c.lastMessage}` : 'No messages yet'}
                        </Txt>
                        <CountBadge count={c.unread} />
                      </Row>
                    </View>
                  </Row>
                </Card>
              </View>
            ))}
          </Card>
        ) : (
          <EmptyState icon="chatbubbles-outline" title="No conversations yet" message="Write to the people of your courses." />
        )}
        {conversations.data && !list.length ? <Button title="New message" icon="create-outline" onPress={() => router.push('/chat/new')} /> : null}
      </Screen>
    </>
  );
}
