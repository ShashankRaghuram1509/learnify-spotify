import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Avatar, Badge, Button, Card, Divider, EmptyState, ErrorState, Loading, Row, Screen, Segmented, Txt } from '@/components/ui';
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
  if (assignment.isError || !assignment.data) return <ErrorState error={assignment.error} onRetry={() => assignment.refetch()} />;
  if (submissions.isError) return <ErrorState error={submissions.error} onRetry={() => submissions.refetch()} />;
  const a = assignment.data;
  const due = dueLabel(a.dueDate);

  return (
    <>
      <Stack.Screen options={{ title: a.title }} />
      <Screen refreshing={submissions.isRefetching} onRefresh={() => submissions.refetch()} contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}>
        <View style={{ gap: spacing.xs }}>
          <Row gap={spacing.sm} wrap>
            <Badge label={a.type === 'test' ? 'Timed test' : 'Assignment'} tone={a.type === 'test' ? 'info' : 'success'} />
            {a.proctoringEnabled ? <Badge label="Proctored" tone="warning" icon="eye-outline" /> : null}
            {!a.published ? <Badge label="Hidden" /> : null}
            {due ? <Badge label={due.text} tone={due.overdue ? 'danger' : 'neutral'} /> : null}
          </Row>
          <Txt variant="h2">{a.title}</Txt>
          <Txt variant="small" muted>
            {a.courseTitle} · {all.length} submission{all.length === 1 ? '' : 's'} · {pending.length} to grade
          </Txt>
        </View>
        <Row gap={spacing.sm}>
          <Button title="Edit" icon="create-outline" variant="outline" size="sm" onPress={() => router.push({ pathname: '/teach/assignment-form', params: { id } })} />
        </Row>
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
          <Card padded={false}>
            {list.map((s, i) => (
              <View key={s.id}>
                {i > 0 ? <Divider /> : null}
                <SubmissionRow submission={s} proctored={a.proctoringEnabled} />
              </View>
            ))}
          </Card>
        ) : (
          <EmptyState
            icon={filter === 'pending' ? 'checkmark-done-outline' : 'file-tray-outline'}
            title={filter === 'pending' ? 'All caught up' : 'Nothing here yet'}
            message={filter === 'pending' ? 'No submissions are waiting for a grade.' : undefined}
          />
        )}
      </Screen>
    </>
  );
}

function SubmissionRow({ submission: s, proctored }: { submission: Submission; proctored: boolean }) {
  const status =
    s.status === 'graded'
      ? { label: `${s.marksObtained}/${s.totalMarks}`, tone: 'success' as const }
      : s.status === 'in_progress'
        ? { label: 'In progress', tone: 'info' as const }
        : { label: 'To grade', tone: 'warning' as const };
  return (
    <Card padded={false} style={{ borderWidth: 0, borderRadius: 0 }} onPress={() => router.push(`/teach/submission/${s.id}`)}>
      <Row gap={spacing.md} style={{ padding: spacing.lg }}>
        <Avatar name={s.studentName} size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {s.studentName ?? 'Student'}
          </Txt>
          <Txt variant="small" muted numberOfLines={1}>
            {[
              s.attemptNumber > 1 ? `Attempt ${s.attemptNumber}` : null,
              s.submittedAt ? dateTime(s.submittedAt) : 'Not submitted',
              s.late ? 'Late' : null,
              proctored ? plural(s.violationCount, 'warning') : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Txt>
        </View>
        <Badge label={status.label} tone={proctored && s.violationCount >= 10 && s.status !== 'graded' ? 'danger' : status.tone} />
      </Row>
    </Card>
  );
}
