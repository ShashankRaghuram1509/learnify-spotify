import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Mark } from '@/components/brand';
import { Avatar, Badge, Button, Card, column, EmptyState, ErrorState, ListRow, Loading, Row, Screen, Segmented, Txt } from '@/components/ui';
import { dateTime, dueLabel, plural } from '@/lib/format';
import { useAssignment, useRefreshOnFocus, useSubmissions } from '@/lib/queries';
import type { Submission } from '@/lib/types';
import { spacing } from '@/theme';

type Filter = 'pending' | 'graded' | 'all';

export default function SubmissionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const assignment = useAssignment(id);
  const submissions = useSubmissions(id);
  useRefreshOnFocus(submissions.refetch);
  const [filter, setFilter] = useState<Filter>('pending');

  const all = useMemo(() => submissions.data ?? [], [submissions.data]);
  const pending = all.filter((s) => s.status === 'submitted');
  const list = useMemo(
    () =>
      all.filter((s) =>
        filter === 'pending' ? s.status === 'submitted' : filter === 'graded' ? s.status === 'graded' : true,
      ),
    [all, filter],
  );

  if (assignment.isLoading || submissions.isLoading) return <Loading />;
  if (!assignment.data) return <ErrorState error={assignment.error} onRetry={() => assignment.refetch()} />;
  if (!submissions.data) return <ErrorState error={submissions.error} onRetry={() => submissions.refetch()} />;
  const a = assignment.data;
  const due = dueLabel(a.dueDate);

  return (
    <Screen refreshing={submissions.isRefetching} onRefresh={() => submissions.refetch()} contentStyle={column(820)}>
      <View style={{ gap: spacing.sm }}>
        <Txt variant="title" accessibilityRole="header">
          {a.title}
        </Txt>
        <Txt muted>
          {[a.courseTitle, plural(all.length, 'answer'), `${a.totalMarks} marks`].filter(Boolean).join(', ')}
        </Txt>
        <Row gap={spacing.sm} wrap style={{ minHeight: 38 }}>
          {a.proctoringEnabled ? <Badge label="Proctored" tone="warning" icon="eye-outline" /> : null}
          {!a.published ? <Badge label="Hidden" /> : null}
          {due ? <Badge label={due.text} tone={due.overdue ? 'danger' : 'neutral'} /> : null}
          <Button title="Edit" icon="pencil-outline" variant="outline" size="sm" onPress={() => router.push({ pathname: '/teach/assignment-form', params: { id } })} />
        </Row>
      </View>
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'pending', label: `To grade (${pending.length})` },
          { value: 'graded', label: 'Graded' },
          { value: 'all', label: 'All' },
        ]}
      />
      {list.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg, paddingVertical: 4 }}>
          {list.map((s) => (
            <SubmissionRow key={s.id} submission={s} proctored={a.proctoringEnabled} />
          ))}
        </Card>
      ) : (
        <EmptyState
          icon={filter === 'pending' ? 'checkmark-done-outline' : 'file-tray-outline'}
          title={filter === 'pending' ? 'Everything is graded' : 'No answers yet'}
          message="New answers show up here as soon as a student hands them in."
        />
      )}
    </Screen>
  );
}

function SubmissionRow({ submission: s, proctored }: { submission: Submission; proctored: boolean }) {
  const failed = proctored && s.violationCount >= 10;
  return (
    <ListRow
      leading={<Avatar name={s.studentName} size={42} />}
      title={s.studentName ?? 'Student'}
      subtitle={[
        s.attemptNumber > 1 ? `Attempt ${s.attemptNumber}` : null,
        s.submittedAt ? dateTime(s.submittedAt) : 'Not handed in yet',
        s.late ? 'late' : null,
        proctored ? plural(s.violationCount, 'warning') : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      right={
        s.status === 'graded' ? (
          <Mark marks={s.marksObtained} total={s.totalMarks} />
        ) : s.status === 'in_progress' ? (
          <Badge label="Still running" />
        ) : (
          <Badge label={failed ? 'Failed by warnings' : 'To grade'} tone={failed ? 'danger' : 'primary'} />
        )
      }
      onPress={() => router.push(`/teach/submission/${s.id}`)}
    />
  );
}
