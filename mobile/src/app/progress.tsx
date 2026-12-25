import { router } from 'expo-router';
import { View } from 'react-native';

import { BarList } from '@/components/charts';
import { Badge, Button, Card, column, EmptyState, ErrorState, ListRow, Loading, Row, Screen, SectionHeader, StatTile, Txt } from '@/components/ui';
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
        <StatTile label="Average grade" value={p.averagePercent == null ? '–' : `${Math.round(p.averagePercent)}%`} icon="school-outline" tone="premium" />
      </Row>
      <Row gap={spacing.md} wrap>
        <StatTile label="Courses completed" value={`${completed} of ${list.length}`} icon="library-outline" tone="info" />
        <StatTile label="Work handed in" value={String(p.submitted)} icon="checkmark-done-outline" tone="success" />
      </Row>

      <SectionHeader title="Progress by course" />
      {list.length ? (
        <Card>
          <BarList
            max={100}
            items={list.map((e) => ({
              key: e.id,
              label: e.courseTitle ?? 'Course',
              value: e.combinedProgress,
              text: `${Math.round(e.combinedProgress)}%`,
              detail: e.testProgressBonus ? `Includes ${e.testProgressBonus}% from tests` : undefined,
            }))}
          />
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
              icon={g.type === 'test' ? 'timer-outline' : 'document-text-outline'}
              tone={g.type === 'test' ? 'info' : 'success'}
              title={g.title}
              subtitle={[g.courseTitle, date(g.gradedAt)].filter(Boolean).join(' · ')}
              right={<Badge label={`${g.marks}/${g.totalMarks}`} tone="success" />}
              onPress={() => router.push(g.type === 'test' ? `/test/${g.assignmentId}` : `/assignment/${g.assignmentId}`)}
            />
          ))}
        </Card>
      ) : (
        <Txt muted>Your grades appear here as soon as an instructor has marked your work.</Txt>
      )}
      <View>
        <Button title="My certificates" icon="ribbon-outline" variant="outline" onPress={() => router.push('/certificates')} />
      </View>
    </Screen>
  );
}
