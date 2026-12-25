import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { router, Stack, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { Bubble, Composer, ComposerBar } from '@/components/Composer';
import { Banner, Button, column, EmptyState, ErrorState, Loading, Txt, useKeyboardSpace } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useUser } from '@/lib/auth';
import { useToast } from '@/lib/feedback';
import { dayLabel } from '@/lib/format';
import { keys, useConversation, useMessages } from '@/lib/queries';
import type { ChatMessage } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

type Outgoing = ChatMessage & { state?: 'sending' | 'failed' };

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Another conversation starts with its own unsent text.
  return <ConversationView key={id} id={id} />;
}

function ConversationView({ id }: { id: string }) {
  const { colors } = useTheme();
  const user = useUser();
  const toast = useToast();
  const keyboard = useKeyboardSpace();
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const conversation = useConversation(id);
  const messages = useMessages(id);
  const [text, setText] = useState('');
  const [outbox, setOutbox] = useState<Outgoing[]>([]);

  const received = messages.data?.pages.flatMap((p) => p.messages) ?? [];
  const arrived = new Set(received.map((m) => m.clientId).filter(Boolean));
  const bubbles: Outgoing[] = [...outbox.filter((m) => !arrived.has(m.clientId)), ...received];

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

  const deliver = async (bubble: Outgoing) => {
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
            <EmptyState icon="chatbubble-outline" title="Say hello" message={`Your messages to ${c.otherName ?? 'them'} show up here.`} />
          )}
        </View>
      )}
      <ComposerBar keyboard={keyboard}>
        {c.canSend ? (
          <Composer value={text} onChangeText={setText} onSend={send} placeholder="Write a message" label="Message" sendLabel="Send" />
        ) : (
          <Banner tone="premium" icon="diamond-outline" title="Writing to instructors is part of the Premium plans">
            <Button title="See plans" size="sm" onPress={() => router.push('/plans')} style={{ alignSelf: 'flex-start' }} />
          </Banner>
        )}
      </ComposerBar>
    </View>
  );
}

function MessageBubble({ message: m, onRetry }: { message: Outgoing; onRetry: () => void }) {
  const { colors } = useTheme();
  const failed = m.state === 'failed';
  return (
    <Pressable
      disabled={!failed}
      onPress={onRetry}
      style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', marginBottom: spacing.sm, opacity: m.state === 'sending' ? 0.6 : 1 }}
    >
      <Bubble text={m.body} mine={m.mine} selectable={!failed} />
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
