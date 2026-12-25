import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { PagedList } from '@/components/PagedList';
import { Button, Card, EmptyState, IconButton, Row, Stars, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { confirm, useToast } from '@/lib/feedback';
import { date } from '@/lib/format';
import { keys, useFeedback } from '@/lib/queries';
import type { CourseFeedback } from '@/lib/types';
import { spacing } from '@/theme';

/** Advice from the administrators: a teacher sees it for their own courses, an administrator sees all of it. */
export default function FeedbackScreen() {
  const { role } = useAuth();
  const feedback = useFeedback();
  return (
    <PagedList
      query={feedback}
      itemsOf={(p) => p.content}
      keyOf={(f) => f.id}
      header={role === 'admin' ? <Button title="Look at reviews" icon="star-half-outline" variant="outline" onPress={() => router.push('/admin/reviews')} /> : undefined}
      renderItem={(f) => <FeedbackCard feedback={f} admin={role === 'admin'} />}
      empty={
        <EmptyState
          icon="chatbox-ellipses-outline"
          title="No feedback yet"
          message={role === 'admin' ? 'Send an instructor advice from a review or a course.' : 'Advice from the Learnify team on your courses appears here.'}
        />
      }
    />
  );
}

function FeedbackCard({ feedback: f, admin }: { feedback: CourseFeedback; admin: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const remove = async () => {
    if (!(await confirm('Delete this feedback?', 'The instructor will no longer see it.', 'Delete', true))) return;
    try {
      await api.delete(`/api/courses/feedback/${f.id}`);
      queryClient.invalidateQueries({ queryKey: keys.feedback });
    } catch (error) {
      toast.error(error);
    }
  };
  return (
    <Card style={{ gap: spacing.sm }} onPress={admin ? undefined : () => router.push(`/teach/course/${f.courseId}`)}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong">{f.courseTitle}</Txt>
          <Txt variant="small" muted>
            {[f.adminName, date(f.createdAt)].filter(Boolean).join(' · ')}
          </Txt>
        </View>
        {f.rating ? <Stars value={f.rating} /> : null}
        {admin ? <IconButton icon="trash-outline" label="Delete feedback" onPress={remove} /> : null}
      </Row>
      <Txt>{f.feedbackText}</Txt>
      {f.improvementSuggestions ? (
        <View>
          <Txt variant="smallStrong" muted>
            Suggestions
          </Txt>
          <Txt>{f.improvementSuggestions}</Txt>
        </View>
      ) : null}
    </Card>
  );
}
