import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Avatar, Badge, Card, Divider, EmptyState, ErrorState, Field, Loading, ProgressBar, Row, Screen, Segmented, Txt } from '@/components/ui';
import { date, duration } from '@/lib/format';
import { useCourse, useStudents } from '@/lib/queries';
import type { StudentProgress } from '@/lib/types';
import { spacing } from '@/theme';

type Sort = 'progress' | 'recent' | 'name';

export default function StudentsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = useCourse(id);
  const students = useStudents(id);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('progress');

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = (students.data ?? []).filter((s) => !needle || (s.studentName ?? '').toLowerCase().includes(needle));
    const sorted = [...filtered];
    if (sort === 'progress') sorted.sort((a, b) => b.combinedProgress - a.combinedProgress);
    if (sort === 'recent') sorted.sort((a, b) => b.enrolledAt.localeCompare(a.enrolledAt));
    if (sort === 'name') sorted.sort((a, b) => (a.studentName ?? '').localeCompare(b.studentName ?? ''));
    return sorted;
  }, [students.data, q, sort]);

  if (students.isLoading) return <Loading />;
  if (students.isError) return <ErrorState error={students.error} onRetry={() => students.refetch()} />;
  const all = students.data ?? [];
  const completed = all.filter((s) => s.completedAt).length;

  return (
    <Screen refreshing={students.isRefetching} onRefresh={() => students.refetch()} contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <View>
        <Txt variant="h2">{course.data?.title ?? 'Students'}</Txt>
        <Txt variant="small" muted>
          {all.length} enrolled · {completed} completed
        </Txt>
      </View>
      {all.length ? (
        <>
          <Field value={q} onChangeText={setQ} placeholder="Search students" autoCapitalize="none" />
          <Segmented
            value={sort}
            onChange={setSort}
            options={[
              { value: 'progress', label: 'Progress' },
              { value: 'recent', label: 'Newest' },
              { value: 'name', label: 'Name' },
            ]}
          />
          <Card padded={false}>
            {list.map((s, i) => (
              <View key={s.enrollmentId}>
                {i > 0 ? <Divider /> : null}
                <StudentRow student={s} />
              </View>
            ))}
          </Card>
          {!list.length ? <Txt muted center>No students match “{q}”.</Txt> : null}
        </>
      ) : (
        <EmptyState icon="people-outline" title="No students yet" message="Students appear here as soon as they enroll." />
      )}
    </Screen>
  );
}

function StudentRow({ student: s }: { student: StudentProgress }) {
  return (
    <View style={{ padding: spacing.lg, gap: spacing.sm }}>
      <Row gap={spacing.md}>
        <Avatar name={s.studentName} size={40} />
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {s.studentName ?? 'Student'}
          </Txt>
          <Txt variant="small" muted>
            Joined {date(s.enrolledAt)}
            {s.videoMinutesWatched ? ` · ${duration(s.videoMinutesWatched)} watched` : ''}
          </Txt>
        </View>
        {s.completedAt ? <Badge label="Completed" tone="success" icon="ribbon-outline" /> : <Txt variant="bodyStrong">{Math.round(s.combinedProgress)}%</Txt>}
      </Row>
      <ProgressBar value={s.combinedProgress} />
      <Txt variant="small" muted>
        Lessons {Math.round(s.progress)}%{s.testProgressBonus ? ` · test bonus +${s.testProgressBonus}%` : ''} · {s.source === 'free' ? 'Free' : s.source === 'subscription' ? 'Plan' : 'Purchased'}
      </Txt>
    </View>
  );
}
