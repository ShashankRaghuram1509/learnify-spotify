import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PagedList } from '@/components/PagedList';
import { Button, Card, Chip, ChipScroller, EmptyState, Row, Stars, Txt } from '@/components/ui';
import { date } from '@/lib/format';
import { useAdminReviews } from '@/lib/queries';
import { spacing } from '@/theme';

const FILTERS = [
  { value: 5, label: 'All' },
  { value: 3, label: '3 stars or less' },
  { value: 2, label: '2 stars or less' },
];

/** What students say about the courses, so that instructors can get advice where it is needed. */
export default function AdminReviewsScreen() {
  const [max, setMax] = useState(5);
  const reviews = useAdminReviews(max);
  return (
    <PagedList
      query={reviews}
      itemsOf={(p) => p.content}
      keyOf={(r) => r.id}
      header={
        <ChipScroller>
          {FILTERS.map((f) => (
            <Chip key={f.value} label={f.label} selected={max === f.value} onPress={() => setMax(f.value)} />
          ))}
        </ChipScroller>
      }
      renderItem={(r) => (
        <Card style={{ gap: spacing.sm }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong">{r.courseTitle}</Txt>
              <Txt variant="small" muted>
                {[r.teacherName ? `by ${r.teacherName}` : null, date(r.createdAt)].filter(Boolean).join(' · ')}
              </Txt>
            </View>
            <Stars value={r.rating} />
          </Row>
          {r.comment ? <Txt>{r.comment}</Txt> : <Txt muted>No comment.</Txt>}
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="small" muted>
              {r.userName ?? 'Student'}
            </Txt>
            <Button
              title="Advise the instructor"
              size="sm"
              variant="ghost"
              onPress={() => router.push({ pathname: '/admin/feedback-form', params: { courseId: r.courseId, title: r.courseTitle, reviewId: r.id } })}
            />
          </Row>
        </Card>
      )}
      empty={<EmptyState icon="star-outline" title="No reviews" />}
    />
  );
}
