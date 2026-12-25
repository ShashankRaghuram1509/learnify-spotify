import { router } from 'expo-router';

import { PagedList } from '@/components/PagedList';
import { Banner, Button, Card, EmptyState, ErrorState, ListRow, Loading, Stack, Txt } from '@/components/ui';
import { shortTime } from '@/lib/format';
import { useAssistantConversations, useAssistantStatus } from '@/lib/queries';
import { spacing } from '@/theme';

export default function AssistantScreen() {
  const status = useAssistantStatus();
  const conversations = useAssistantConversations(!!status.data?.available && status.data.included);
  if (status.isLoading) return <Loading />;
  if (!status.data) return <ErrorState error={status.error} onRetry={() => status.refetch()} />;
  const s = status.data;
  if (!s.available) {
    return <EmptyState icon="sparkles-outline" title="The assistant is off" message="It isn’t set up on this server yet." />;
  }
  if (!s.included) {
    return (
      <EmptyState
        icon="diamond-outline"
        title="The AI assistant is part of the Premium plans"
        message="Ask about any lesson, get another explanation, or practise with questions."
        action="See plans"
        onAction={() => router.push('/plans')}
      />
    );
  }
  return (
    <PagedList
      query={conversations}
      itemsOf={(p) => p.content}
      keyOf={(c) => c.id}
      header={
        <Stack gap={spacing.md}>
          <Button title="New conversation" icon="sparkles-outline" onPress={() => router.push('/assistant/new')} />
          {!s.real ? <Banner tone="warning" icon="flask-outline" title="Test answers" message="This server answers with samples, not with a real AI." /> : null}
          <Txt variant="small" muted>
            {s.usedToday} of {s.dailyLimit} questions used today
          </Txt>
        </Stack>
      }
      renderItem={(c) => (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          <ListRow
            icon={c.lessonId ? 'book-outline' : 'chatbubble-ellipses-outline'}
            title={c.title}
            subtitle={[c.lessonTitle, shortTime(c.updatedAt)].filter(Boolean).join(' · ')}
            onPress={() => router.push(`/assistant/${c.id}`)}
          />
        </Card>
      )}
      empty={<EmptyState icon="sparkles-outline" title="Ask your first question" message="Questions about a lesson are best asked from the lesson itself." />}
    />
  );
}
