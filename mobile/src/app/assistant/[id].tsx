import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Markdown } from '@/components/Markdown';
import { Banner, Button, Chip, column, EmptyState, ErrorState, IconButton, Loading, Row, Txt, useKeyboardSpace } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { confirm, useToast } from '@/lib/feedback';
import { goBack } from '@/lib/navigation';
import { keys, useAssistantConversation, useAssistantStatus } from '@/lib/queries';
import type { AssistantConversationDetail, AssistantReply } from '@/lib/types';
import { radius, spacing, typography, useTheme } from '@/theme';

const LESSON_IDEAS = ['Explain this lesson simply', 'Give me an example', 'Quiz me on this lesson'];

/** One conversation. `new` starts one, about a lesson when courseId and lessonId are given. */
export default function AssistantChatScreen() {
  const params = useLocalSearchParams<{ id: string; courseId?: string; lessonId?: string; lesson?: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardSpace();
  const toast = useToast();
  const queryClient = useQueryClient();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // A new conversation gets its id with the first answer; the screen stays the same.
  const [startedId, setStartedId] = useState<string | null>(null);
  const id = startedId ?? (params.id === 'new' ? '' : params.id);
  const status = useAssistantStatus();
  const conversation = useAssistantConversation(id);
  const [text, setText] = useState('');

  const ask = useMutation({
    mutationFn: (message: string) =>
      api.post<AssistantReply>(
        '/api/ai/chat',
        id
          ? { conversationId: id, message }
          : { message, ...(params.courseId && params.lessonId ? { courseId: params.courseId, lessonId: params.lessonId } : {}) },
        { timeoutMs: 70_000 },
      ),
    onSuccess: (reply) => {
      queryClient.setQueryData<AssistantConversationDetail>(keys.assistantConversation(reply.conversation.id), (old) => ({
        conversation: reply.conversation,
        messages: [...(old?.messages ?? []), reply.question, reply.answer],
      }));
      setStartedId(reply.conversation.id);
      queryClient.invalidateQueries({ queryKey: keys.assistantConversations });
      queryClient.invalidateQueries({ queryKey: keys.assistantStatus });
    },
    onError: (error, message) => {
      setText((current) => current || message); // nothing typed is lost
      toast.error(error);
      if (error instanceof ApiError && error.status === 402) queryClient.invalidateQueries({ queryKey: keys.assistantStatus });
    },
  });

  const send = (message: string) => {
    if (!message.trim() || ask.isPending) return;
    setText('');
    ask.mutate(message.trim());
  };

  const remove = async () => {
    if (!id || !(await confirm('Delete this conversation?', 'It is deleted for good.', 'Delete', true))) return;
    try {
      await api.delete(`/api/ai/conversations/${id}`);
      queryClient.invalidateQueries({ queryKey: keys.assistantConversations });
      goBack('/assistant');
    } catch (error) {
      toast.error(error);
    }
  };

  if (status.isLoading || (id && conversation.isLoading)) return <Loading />;
  if (id && !conversation.data) return <ErrorState error={conversation.error} onRetry={() => conversation.refetch()} />;
  const messages = conversation.data?.messages ?? [];
  const lesson = conversation.data?.conversation.lessonTitle ?? params.lesson;
  const included = status.data?.included ?? true;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboard }}>
      <Stack.Screen
        options={{
          title: conversation.data?.conversation.title ?? 'AI assistant',
          headerRight: id ? () => <IconButton icon="trash-outline" label="Delete conversation" onPress={remove} /> : undefined,
        }}
      />
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={[{ padding: spacing.lg, gap: spacing.lg }, column(820)]}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => messages.length && scroll.current?.scrollToEnd({ animated: true })}
      >
        {status.data && !status.data.real ? (
          <Banner tone="warning" icon="flask-outline" title="Test answers" message="This server answers with samples, not with a real AI." />
        ) : null}
        {lesson ? (
          <Row gap={spacing.sm}>
            <Ionicons name="book-outline" size={16} color={colors.textMuted} />
            <Txt variant="small" muted style={{ flex: 1 }}>
              About the lesson “{lesson}”
            </Txt>
          </Row>
        ) : null}
        {!messages.length && !ask.isPending ? (
          <EmptyState icon="sparkles-outline" title="How can I help?" message="AI can make mistakes. Check important answers with your lessons or instructor." />
        ) : null}
        {!messages.length && !ask.isPending && lesson && included ? (
          <Row gap={spacing.sm} wrap style={{ justifyContent: 'center' }}>
            {LESSON_IDEAS.map((idea) => (
              <Chip key={idea} label={idea} onPress={() => send(idea)} />
            ))}
          </Row>
        ) : null}
        {messages.map((m) =>
          m.role === 'user' ? (
            <Question key={m.id} text={m.content} />
          ) : (
            <View key={m.id} accessibilityLabel="Answer">
              <Markdown text={m.content} />
            </View>
          ),
        )}
        {ask.isPending ? (
          <>
            <Question text={ask.variables} />
            <Row gap={spacing.sm}>
              <ActivityIndicator color={colors.primary} />
              <Txt muted>Thinking…</Txt>
            </Row>
          </>
        ) : null}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, paddingBottom: keyboard ? 0 : insets.bottom }}>
        <View style={[{ padding: spacing.md }, column(820)]}>
          {included ? (
            <Row gap={spacing.sm} style={{ alignItems: 'flex-end' }}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Ask a question"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Question"
                multiline
                maxLength={4000}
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
                onPress={() => send(text)}
                disabled={!text.trim() || ask.isPending}
                accessibilityRole="button"
                accessibilityLabel="Ask"
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: text.trim() && !ask.isPending ? 1 : 0.4 }}
              >
                <Ionicons name="arrow-up" size={20} color={colors.onPrimary} />
              </Pressable>
            </Row>
          ) : (
            <Banner tone="premium" icon="diamond-outline" title="The AI assistant is part of the Premium plans">
              <Button title="See plans" size="sm" onPress={() => router.push('/plans')} />
            </Banner>
          )}
        </View>
      </View>
    </View>
  );
}

function Question({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: colors.primarySoft, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
      <Txt selectable>{text}</Txt>
    </View>
  );
}
