import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { router, Stack, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner, Button, column, EmptyState, ErrorState, Loading, Txt, useKeyboardSpace } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useUser } from '@/lib/auth';
import { useToast } from '@/lib/feedback';
import { dayLabel } from '@/lib/format';
import { keys, useConversation, useMessages } from '@/lib/queries';
import type { ChatMessage } from '@/lib/types';
import { radius, spacing, typography, useTheme } from '@/theme';

type Bubble = ChatMessage & { state?: 'sending' | 'failed' };

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Another conversation starts with its own unsent text.
  return <ConversationView key={id} id={id} />;
}

function ConversationView({ id }: { id: string }) {
  const { colors } = useTheme();
  const user = useUser();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardSpace();
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const conversation = useConversation(id);
  const messages = useMessages(id);
  const [text, setText] = useState('');
  const [outbox, setOutbox] = useState<Bubble[]>([]);

  const received = messages.data?.pages.flatMap((p) => p.messages) ?? [];
  const arrived = new Set(received.map((m) => m.clientId).filter(Boolean));
  const bubbles: Bubble[] = [...outbox.filter((m) => !arrived.has(m.clientId)), ...received];

  // What is on screen has been read.
  const newest = received.find((m) => !m.mine)?.id;
  useEffect(() => {
    if (!newest || !focused) return;
    api
      .post(`/api/chat/conversations/${id}/read`)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: keys.unread });
        queryClient.invalidateQueries({ queryKey: keys.conversations });
      })
      .catch(() => undefined);
  }, [newest, focused, id, queryClient]);

  const deliver = async (bubble: Bubble) => {
    setOutbox((all) => [bubble, ...all.filter((m) => m.clientId !== bubble.clientId)]);
    try {
      // The server recognises the clientId, so sending again after a lost answer never doubles a message.
      await api.post(`/api/chat/conversations/${id}/messages`, { body: bubble.body, clientId: bubble.clientId });
      await queryClient.invalidateQueries({ queryKey: keys.messages(id) });
      setOutbox((all) => all.filter((m) => m.clientId !== bubble.clientId));
      queryClient.invalidateQueries({ queryKey: keys.conversations });
    } catch (error) {
      setOutbox((all) => all.map((m) => (m.clientId === bubble.clientId ? { ...m, state: 'failed' } : m)));
      toast.error(error);
      if (error instanceof ApiError && error.status === 402) conversation.refetch();
    }
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    const clientId = Crypto.randomUUID();
    deliver({ id: clientId, clientId, conversationId: id, senderId: user.id, mine: true, body, createdAt: new Date().toISOString(), state: 'sending' });
  };

  if (conversation.isLoading) return <Loading />;
  if (!conversation.data) return <ErrorState error={conversation.error} onRetry={() => conversation.refetch()} />;
  const c = conversation.data;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboard }}>
      <Stack.Screen options={{ title: c.otherName ?? 'Conversation' }} />
      {bubbles.length ? (
        <FlatList
          inverted
          data={bubbles}
          keyExtractor={(m) => m.clientId ?? m.id}
          contentContainerStyle={[{ padding: spacing.lg }, column(820)]}
          renderItem={({ item, index }) => {
            const older = bubbles[index + 1];
            const newDay = !older || new Date(older.createdAt).toDateString() !== new Date(item.createdAt).toDateString();
            return (
              <View>
                {newDay ? (
                  <Txt variant="small" muted center style={{ marginVertical: spacing.md }}>
                    {dayLabel(item.createdAt)}
                  </Txt>
                ) : null}
                <MessageBubble message={item} onRetry={() => deliver({ ...item, state: 'sending' })} />
              </View>
            );
          }}
          onEndReached={() => messages.hasNextPage && !messages.isFetchingNextPage && messages.fetchNextPage()}
          onEndReachedThreshold={0.3}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={messages.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
        />
      ) : (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          {messages.isLoading ? (
            <Loading />
          ) : !messages.data ? (
            <ErrorState error={messages.error} onRetry={() => messages.refetch()} />
          ) : (
            <EmptyState icon="chatbubble-outline" title="Say hello" message={`This is the start of your conversation with ${c.otherName ?? 'them'}.`} />
          )}
        </View>
      )}
      <View style={{ borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, paddingBottom: keyboard ? 0 : insets.bottom }}>
        <View style={[{ padding: spacing.md }, column(820)]}>
          {c.canSend ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Write a message"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Message"
                multiline
                maxLength={4000}
                onKeyPress={(e) => {
                  // On a computer Enter sends and Shift+Enter starts a new line, as in other chats.
                  const key = e.nativeEvent as unknown as KeyboardEvent;
                  if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey && !key.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                style={[
                  typography.body,
                  {
                    flex: 1,
                    minHeight: 44,
                    maxHeight: 130,
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderRadius: radius.lg,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: spacing.md,
                    paddingVertical: 10,
                  },
                ]}
              />
              <Pressable
                onPress={send}
                disabled={!text.trim()}
                accessibilityRole="button"
                accessibilityLabel="Send"
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: text.trim() ? 1 : 0.4 }}
              >
                <Ionicons name="send" size={18} color={colors.onPrimary} />
              </Pressable>
            </View>
          ) : (
            <Banner tone="premium" icon="diamond-outline" title="Writing to instructors is part of the Premium plans">
              <Button title="See plans" size="sm" onPress={() => router.push('/plans')} />
            </Banner>
          )}
        </View>
      </View>
    </View>
  );
}

function MessageBubble({ message: m, onRetry }: { message: Bubble; onRetry: () => void }) {
  const { colors } = useTheme();
  const failed = m.state === 'failed';
  return (
    <Pressable
      disabled={!failed}
      onPress={onRetry}
      style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', marginBottom: spacing.sm, opacity: m.state === 'sending' ? 0.6 : 1 }}
    >
      <View
        style={{
          backgroundColor: m.mine ? colors.primarySoft : colors.surface,
          borderWidth: 1,
          borderColor: failed ? colors.danger : m.mine ? colors.primarySoft : colors.border,
          borderRadius: radius.lg,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        }}
      >
        <Txt selectable={!failed}>{m.body}</Txt>
      </View>
      <Txt variant="small" color={failed ? colors.danger : colors.textMuted} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', marginTop: 2 }}>
        {failed
          ? 'Not sent. Tap to try again'
          : m.state === 'sending'
            ? 'Sending…'
            : new Date(m.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
      </Txt>
    </Pressable>
  );
}
