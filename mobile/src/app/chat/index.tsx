import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Avatar, Card, column, CountBadge, EmptyState, ErrorState, IconButton, ListRow, Loading, Screen, Txt } from '@/components/ui';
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
          <Card padded={false} style={{ paddingHorizontal: spacing.lg, paddingVertical: 4 }}>
            {list.map((c) => (
              <ListRow
                key={c.id}
                leading={<Avatar name={c.otherName} size={46} />}
                title={c.otherName ?? 'Former user'}
                subtitle={c.lastMessage ? `${c.lastMessageMine ? 'You: ' : ''}${c.lastMessage}` : 'No messages yet'}
                chevron={false}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Txt variant="small" muted>
                      {shortTime(c.lastMessageAt)}
                    </Txt>
                    <CountBadge count={c.unread} />
                  </View>
                }
                onPress={() => router.push(`/chat/${c.id}`)}
              />
            ))}
          </Card>
        ) : (
          <EmptyState
            icon="chatbubbles-outline"
            title="No conversations yet"
            message="Write to the people of your courses."
            action="New message"
            onAction={() => router.push('/chat/new')}
          />
        )}
      </Screen>
    </>
  );
}
