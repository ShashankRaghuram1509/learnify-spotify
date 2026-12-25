import { router } from 'expo-router';
import { View } from 'react-native';

import { Mark } from '@/components/brand';
import { Book } from '@/components/course';
import { Button, Card, column, EmptyState, ErrorState, ListRow, Loading, ProgressBar, Row, Screen, SectionHeader, StatTile, Txt } from '@/components/ui';
import { date } from '@/lib/format';
import { useMyEnrollments, useMyPerformance } from '@/lib/queries';
import { spacing } from '@/theme';

export default function ProgressScreen() {
  const enrollments = useMyEnrollments();
  const performance = useMyPerformance();
  if (enrollments.isLoading || performance.isLoading) return <Loading />;
  if (!enrollments.data) return <ErrorState error={enrollments.error} onRetry={() => enrollments.refetch()} />;
  if (!performance.data) return <ErrorState error={performance.error} onRetry={() => performance.refetch()} />;
  const list = enrollments.data;
  const p = performance.data;
  const average = list.length ? Math.round(list.reduce((sum, e) => sum + e.combinedProgress, 0) / list.length) : 0;
  const completed = list.filter((e) => e.completedAt).length;
  return (
    <Screen
      contentStyle={column(820)}
      refreshing={enrollments.isRefetching || performance.isRefetching}
      onRefresh={() => {
        enrollments.refetch();
        performance.refetch();
      }}
    >
      <Row gap={spacing.md} wrap>
        <StatTile label="Average progress" value={`${average}%`} icon="trending-up-outline" />
        <StatTile label="Average grade" value={p.averagePercent == null ? '–' : `${Math.round(p.averagePercent)}%`} icon="school-outline" />
      </Row>
      <Row gap={spacing.md} wrap>
        <StatTile label="Courses finished" value={`${completed} of ${list.length}`} icon="library-outline" />
        <StatTile label="Work handed in" value={String(p.submitted)} icon="checkmark-done-outline" />
      </Row>

      <SectionHeader title="Your courses" />
      {list.length ? (
        <Card style={{ gap: spacing.lg }}>
          {list.map((e) => (
            <Row key={e.id} gap={spacing.lg}>
              <Book id={e.courseId} title={e.courseTitle ?? 'Course'} label={false} width={50} />
              <View style={{ flex: 1, gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }} gap={spacing.md}>
                <Txt variant="bodyStrong" numberOfLines={2} style={{ flex: 1 }}>
                  {e.courseTitle ?? 'Course'}
                </Txt>
                <Txt variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                  {Math.round(e.combinedProgress)}%
                </Txt>
              </Row>
              <ProgressBar value={e.combinedProgress} />
              {e.testProgressBonus ? (
                <Txt variant="small" muted>
                  {e.testProgressBonus}% of it came from tests
                </Txt>
              ) : null}
              </View>
            </Row>
          ))}
        </Card>
      ) : (
        <EmptyState icon="library-outline" title="No courses yet" action="Explore courses" onAction={() => router.push('/explore')} />
      )}

      <SectionHeader title="Grades" />
      {p.grades.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {p.grades.map((g) => (
            <ListRow
              key={`${g.assignmentId}-${g.gradedAt}`}
              icon={g.type === 'test' ? 'timer-outline' : 'create-outline'}
              title={g.title}
              subtitle={[g.courseTitle, date(g.gradedAt)].filter(Boolean).join(' · ')}
              right={<Mark marks={g.marks} total={g.totalMarks} />}
              onPress={() => router.push(g.type === 'test' ? `/test/${g.assignmentId}` : `/assignment/${g.assignmentId}`)}
            />
          ))}
        </Card>
      ) : (
        <Txt muted>Your marks show up here as soon as an instructor has graded your work.</Txt>
      )}
      <View>
        <Button title="My certificates" icon="ribbon-outline" variant="outline" onPress={() => router.push('/certificates')} />
      </View>
    </Screen>
  );
}
