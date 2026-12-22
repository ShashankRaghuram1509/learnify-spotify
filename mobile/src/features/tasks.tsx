import { router } from 'expo-router';
import { useState } from 'react';

import { Badge, Button, Card, EmptyState, ErrorState, ListRow, Loading, Screen, Segmented, type Tone } from '@/components/ui';
import { date, dueLabel } from '@/lib/format';
import { useMyAssignments, useRefreshOnFocus, useTeachingAssignments } from '@/lib/queries';
import type { StudentAssignment } from '@/lib/types';
import { spacing } from '@/theme';

type StudentTab = 'todo' | 'submitted' | 'graded';

function bucket(item: StudentAssignment): StudentTab {
  const s = item.latestSubmission;
  if (!s || s.status === 'in_progress') return 'todo';
  return s.status === 'graded' ? 'graded' : 'submitted';
}

export function openAssignment(item: { id: string; type: string }) {
  router.push(item.type === 'test' ? `/test/${item.id}` : `/assignment/${item.id}`);
}

export function StudentTasks() {
  const assignments = useMyAssignments();
  const [tab, setTab] = useState<StudentTab>('todo');
  useRefreshOnFocus(assignments.refetch);
  const all = assignments.data ?? [];
  const count = (t: StudentTab) => all.filter((a) => bucket(a) === t).length;
  const list = all
    .filter((a) => bucket(a) === tab)
    .sort((a, b) =>
      tab === 'todo'
        ? (a.assignment.dueDate ?? '9999').localeCompare(b.assignment.dueDate ?? '9999')
        : (b.latestSubmission?.submittedAt ?? '').localeCompare(a.latestSubmission?.submittedAt ?? ''),
    );
  return (
    <Screen refreshing={assignments.isRefetching} onRefresh={() => assignments.refetch()} contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'todo', label: `To do (${count('todo')})` },
          { value: 'submitted', label: `Submitted (${count('submitted')})` },
          { value: 'graded', label: `Graded (${count('graded')})` },
        ]}
      />
      {assignments.isLoading ? (
        <Loading />
      ) : assignments.isError ? (
        <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} />
      ) : list.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {list.map((item) => {
            const a = item.assignment;
            const s = item.latestSubmission;
            const due = dueLabel(a.dueDate);
            const test = a.type === 'test';
            let badge: { label: string; tone: Tone } | null = null;
            if (item.blockedUntil) badge = { label: 'Blocked', tone: 'danger' };
            else if (s?.status === 'in_progress') badge = { label: 'In progress', tone: 'info' };
            else if (s?.status === 'graded') badge = { label: `${s.marksObtained}/${a.totalMarks}`, tone: 'success' };
            else if (s?.status === 'submitted') badge = { label: s.late ? 'Late' : 'Submitted', tone: s.late ? 'warning' : 'neutral' };
            else if (due?.overdue) badge = { label: 'Overdue', tone: 'danger' };
            const subtitle =
              tab === 'todo'
                ? [a.courseTitle, test ? `${a.durationMinutes ?? '–'} min test` : null, due?.text].filter(Boolean).join(' · ')
                : [a.courseTitle, s?.submittedAt ? `Submitted ${date(s.submittedAt)}` : null].filter(Boolean).join(' · ');
            return (
              <ListRow
                key={a.id}
                icon={test ? 'timer-outline' : 'document-text-outline'}
                tone={test ? 'info' : 'success'}
                title={a.title}
                subtitle={subtitle}
                right={badge ? <Badge label={badge.label} tone={badge.tone} /> : null}
                onPress={() => openAssignment(a)}
              />
            );
          })}
        </Card>
      ) : (
        <EmptyState
          icon={tab === 'todo' ? 'checkmark-done-outline' : 'file-tray-outline'}
          title={tab === 'todo' ? 'Nothing due' : tab === 'submitted' ? 'Nothing waiting for a grade' : 'No grades yet'}
          message={tab === 'todo' ? 'Assignments and tests from your courses appear here.' : undefined}
        />
      )}
    </Screen>
  );
}

export function TeacherTasks() {
  const assignments = useTeachingAssignments();
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  useRefreshOnFocus(assignments.refetch);
  const all = assignments.data ?? [];
  const list = tab === 'pending' ? all.filter((a) => a.pendingGrading > 0) : all;
  return (
    <Screen refreshing={assignments.isRefetching} onRefresh={() => assignments.refetch()} contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <Button title="New assignment or test" icon="add" onPress={() => router.push('/teach/assignment-form')} />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pending', label: `Needs grading (${all.filter((a) => a.pendingGrading > 0).length})` },
          { value: 'all', label: `All (${all.length})` },
        ]}
      />
      {assignments.isLoading ? (
        <Loading />
      ) : assignments.isError ? (
        <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} />
      ) : list.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {list.map(({ assignment: a, submissions, pendingGrading }) => (
            <ListRow
              key={a.id}
              icon={a.type === 'test' ? 'timer-outline' : 'document-text-outline'}
              tone={pendingGrading ? 'warning' : 'success'}
              title={a.title}
              subtitle={[a.courseTitle, `${submissions} submission${submissions === 1 ? '' : 's'}`, a.published ? null : 'Hidden']
                .filter(Boolean)
                .join(' · ')}
              right={pendingGrading ? <Badge label={`${pendingGrading} to grade`} tone="warning" /> : null}
              onPress={() => router.push(`/teach/submissions/${a.id}`)}
            />
          ))}
        </Card>
      ) : (
        <EmptyState
          icon="checkmark-done-outline"
          title={tab === 'pending' ? 'All graded' : 'No assignments yet'}
          message={tab === 'pending' ? 'New submissions show up here.' : 'Create an assignment or a timed test for one of your courses.'}
        />
      )}
    </Screen>
  );
}
