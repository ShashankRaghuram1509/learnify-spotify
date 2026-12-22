import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Button, ErrorState, Field, Loading, Row, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm, useToast } from '@/lib/feedback';
import { goBack } from '@/lib/navigation';
import { keys, useCourse, useMyReview } from '@/lib/queries';
import type { Review } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export default function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = useCourse(id);
  const mine = useMyReview(id, true);
  if (mine.isLoading || course.isLoading) return <Loading />;
  if (mine.isError) return <ErrorState error={mine.error} onRetry={() => mine.refetch()} />;
  return <ReviewForm courseId={id} courseTitle={course.data?.title} review={mine.data ?? null} />;
}

function ReviewForm({ courseId: id, courseTitle, review }: { courseId: string; courseTitle: string | undefined; review: Review | null }) {
  const { colors } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [stars, setStars] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? '');
  const [busy, setBusy] = useState(false);

  const done = () => {
    queryClient.invalidateQueries({ queryKey: keys.reviews(id) });
    queryClient.invalidateQueries({ queryKey: keys.myReview(id) });
    queryClient.invalidateQueries({ queryKey: keys.course(id) });
    goBack(`/course/${id}`);
  };

  const save = async () => {
    if (!stars) {
      toast.show('Choose a rating first');
      return;
    }
    setBusy(true);
    try {
      await api.put(`/api/courses/${id}/reviews/me`, { rating: stars, comment: comment.trim() || null });
      toast.success('Thanks for your review');
      done();
    } catch (error) {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!(await confirm('Delete your review?', 'You can write a new one later.', 'Delete', true))) return;
    try {
      await api.delete(`/api/courses/${id}/reviews/me`);
      done();
    } catch (error) {
      toast.error(error);
    }
  };

  return (
    <Screen
      contentStyle={{ maxWidth: 520, width: '100%', alignSelf: 'center' }}
      footer={<Button title={review ? 'Update review' : 'Post review'} onPress={save} loading={busy} size="lg" />}
    >
      <Txt variant="h2">{courseTitle}</Txt>
      <Row gap={spacing.sm} style={{ justifyContent: 'center', marginVertical: spacing.md }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}>
            <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={40} color={colors.premium} />
          </Pressable>
        ))}
      </Row>
      <Txt center muted>
        {stars ? LABELS[stars] : 'Tap to rate'}
      </Txt>
      <Field label="Your review (optional)" value={comment} onChangeText={setComment} multiline maxLength={2000} placeholder="What did you like? What could be better?" />
      {review ? <Button title="Delete review" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
