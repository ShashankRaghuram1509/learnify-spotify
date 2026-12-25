import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, column, Field, Screen, Stars, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { orNull, useSubmit } from '@/lib/forms';
import { goBack } from '@/lib/navigation';
import { keys } from '@/lib/queries';
import { spacing } from '@/theme';

export default function FeedbackFormScreen() {
  const { courseId, title, reviewId } = useLocalSearchParams<{ courseId: string; title?: string; reviewId?: string }>();
  const queryClient = useQueryClient();
  const { errors, busy, submit, toast } = useSubmit();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [suggestions, setSuggestions] = useState('');

  const send = () =>
    submit(
      () => (text.trim() ? {} : { feedbackText: 'Write your feedback' }),
      async () => {
        await api.post(`/api/courses/${courseId}/feedback`, {
          feedbackText: text.trim(),
          improvementSuggestions: orNull(suggestions),
          rating: rating || null,
          reviewId: reviewId ?? null,
        });
        queryClient.invalidateQueries({ queryKey: keys.feedback });
        toast.success('The instructor has been told');
        goBack('/teach/feedback');
      },
    );

  return (
    <Screen contentStyle={column(560)} footer={<Button title="Send to the instructor" icon="send" size="lg" loading={busy} onPress={send} />}>
      {title ? <Txt variant="h2">{title}</Txt> : null}
      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Rating (optional)</Txt>
        <Stars value={rating} onChange={setRating} size={28} />
      </View>
      <Field label="Feedback" value={text} onChangeText={setText} error={errors.feedbackText} multiline maxLength={5000} style={{ minHeight: 120 }} />
      <Field label="What to improve (optional)" value={suggestions} onChangeText={setSuggestions} error={errors.improvementSuggestions} multiline maxLength={5000} />
      <Txt variant="small" muted>
        Only the instructor and the administrators can read this.
      </Txt>
    </Screen>
  );
}
