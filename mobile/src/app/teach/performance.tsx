import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  column,
  EmptyState,
  ErrorState,
  Loading,
  ProgressBar,
  Row,
  Screen,
  SearchBox,
  Segmented,
  StatTile,
  Txt,
} from '@/components/ui';
import { api } from '@/lib/api';
import { confirm, useToast } from '@/lib/feedback';
import { date, duration, plural } from '@/lib/format';
import { keys, useClassPerformance, useTeachingAssignments, useTeachingStudents } from '@/lib/queries';
import type { StudentPerformance, Submission, TeachingStudent } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

type Sort = 'progress' | 'grade' | 'attention';

interface Person {
  id: string;
  name: string | null;
  learning?: TeachingStudent;
  work?: StudentPerformance;
}

/** How each student is doing across all of the teacher's courses. */
export default function PerformanceScreen() {
  const students = useTeachingStudents();
  const performance = useClassPerformance();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('progress');

  const people = useMemo(() => {
    const byId = new Map<string, Person>();
    for (const s of students.data ?? []) byId.set(s.studentId, { id: s.studentId, name: s.studentName, learning: s });
    for (const p of performance.data ?? []) {
      const known = byId.get(p.studentId);
      if (known) known.work = p;
      else byId.set(p.studentId, { id: p.studentId, name: p.studentName, work: p });
    }
    return [...byId.values()];
  }, [students.data, performance.data]);

  if (students.isLoading || performance.isLoading) return <Loading />;
  if (!students.data) return <ErrorState error={students.error} onRetry={() => students.refetch()} />;
  if (!performance.data) return <ErrorState error={performance.error} onRetry={() => performance.refetch()} />;

  const progress = (p: Person) => p.learning?.averageProgress ?? 0;
  const grade = (p: Person) => p.work?.averagePercent ?? null;
  const needle = q.trim().toLowerCase();
  const list = people
    .filter((p) => !needle || (p.name ?? '').toLowerCase().includes(needle))
    .sort((a, b) => {
      if (sort === 'progress') return progress(b) - progress(a);
      if (sort === 'grade') return (grade(b) ?? -1) - (grade(a) ?? -1);
      // Blocked first, then the least progress.
      return Number(!!b.work?.blockedUntil) - Number(!!a.work?.blockedUntil) || progress(a) - progress(b);
    });
  const graded = people.map(grade).filter((g): g is number => g != null);
  const averageProgress = students.data.length ? Math.round(students.data.reduce((s, x) => s + x.averageProgress, 0) / students.data.length) : 0;

  return (
    <Screen
      contentStyle={column(820)}
      refreshing={students.isRefetching || performance.isRefetching}
      onRefresh={() => {
        students.refetch();
        performance.refetch();
      }}
    >
      <Row gap={spacing.md} wrap>
        <StatTile label="Students" value={String(students.data.length)} icon="people-outline" tone="info" />
        <StatTile label="Avg. progress" value={`${averageProgress}%`} icon="trending-up-outline" />
        <StatTile
          label="Avg. grade"
          value={graded.length ? `${Math.round(graded.reduce((a, b) => a + b, 0) / graded.length)}%` : '–'}
          icon="school-outline"
          tone="premium"
        />
      </Row>
      {people.length ? (
        <>
          <SearchBox value={q} onChangeText={setQ} placeholder="Search students" />
          <Segmented
            value={sort}
            onChange={setSort}
            options={[
              { value: 'progress', label: 'Progress' },
              { value: 'grade', label: 'Grades' },
              { value: 'attention', label: 'Needs help' },
            ]}
          />
          {list.map((p) => (
            <PersonCard key={p.id} person={p} />
          ))}
          {!list.length ? <Txt muted center>No students match “{q}”.</Txt> : null}
        </>
      ) : (
        <EmptyState icon="people-outline" title="No students yet" message="Students appear here as soon as they enroll." />
      )}
    </Screen>
  );
}

function PersonCard({ person: p }: { person: Person }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const w = p.work;
  const l = p.learning;
  return (
    <Card style={{ gap: spacing.md }}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${p.name ?? 'Former student'}, ${open ? 'hide' : 'show'} details`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
      >
        <Avatar name={p.name} size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {p.name ?? 'Former student'}
          </Txt>
          <Txt variant="small" muted>
            {[
              l ? plural(l.courses.length, 'course') : null,
              l?.videoMinutesWatched ? `${duration(l.videoMinutesWatched)} watched` : null,
              w?.submitted ? `${w.submitted} handed in` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt variant="bodyStrong">{w?.averagePercent != null ? `${Math.round(w.averagePercent)}%` : '–'}</Txt>
          <Txt variant="small" muted>
            grade
          </Txt>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>
      {l ? (
        <View style={{ gap: 4 }}>
          <ProgressBar value={l.averageProgress} />
          <Txt variant="small" muted>
            {Math.round(l.averageProgress)}% average progress
          </Txt>
        </View>
      ) : null}
      {w?.blockedUntil || w?.violations ? (
        <Row gap={6} wrap>
          {w.blockedUntil ? <Badge label={`Test blocked until ${date(w.blockedUntil)}`} tone="danger" icon="lock-closed-outline" /> : null}
          {w.violations ? <Badge label={plural(w.violations, 'proctoring warning')} tone="warning" icon="eye-outline" /> : null}
        </Row>
      ) : null}
      {open ? (
        <View style={{ gap: spacing.md }}>
          {l?.courses.map((c) => (
            <View key={c.courseId} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt variant="small" numberOfLines={1} style={{ flex: 1 }}>
                  {c.courseTitle}
                </Txt>
                <Txt variant="smallStrong">{c.completedAt ? 'Completed' : `${Math.round(c.combinedProgress)}%`}</Txt>
              </Row>
              <ProgressBar value={c.combinedProgress} />
            </View>
          ))}
          {w?.testAttempts ? (
            <Txt variant="small" muted>
              {plural(w.testAttempts, 'test attempt')}
              {w.testsFailedByProctoring ? `, ${w.testsFailedByProctoring} failed by proctoring` : ''}
            </Txt>
          ) : null}
          {w?.blockedUntil ? <LiftBlock studentId={p.id} name={p.name ?? 'This student'} /> : null}
          <Row gap={spacing.sm} wrap>
            <Button
              title="Message"
              icon="chatbubble-outline"
              size="sm"
              variant="outline"
              onPress={() => router.push({ pathname: '/chat/new', params: { userId: p.id } })}
            />
            <Button title="Live session" icon="videocam-outline" size="sm" variant="outline" onPress={() => router.push('/sessions/form')} />
          </Row>
        </View>
      ) : null}
    </Card>
  );
}

/** Finds the proctored tests this student is locked out of and lets the teacher open them again. */
function LiftBlock({ studentId, name }: { studentId: string; name: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const assignments = useTeachingAssignments();
  const tests = (assignments.data ?? []).map((a) => a.assignment).filter((a) => a.type === 'test' && a.proctoringEnabled);
  const attempts = useQueries({
    queries: tests.map((t) => ({
      queryKey: keys.submissions(t.id),
      queryFn: () => api.get<Submission[]>(`/api/assignments/${t.id}/submissions`),
    })),
  });
  const failed = tests.filter((_, i) => (attempts[i].data ?? []).filter((s) => s.studentId === studentId && s.violationCount >= 10).length >= 3);
  const lift = useMutation({
    mutationFn: (assignmentId: string) => api.delete(`/api/assignments/${assignmentId}/blocks/${studentId}`),
    onSuccess: () => {
      toast.success(`${name} can take the test again`);
      queryClient.invalidateQueries({ queryKey: keys.classPerformance });
    },
    onError: toast.error,
  });
  if (assignments.isLoading || attempts.some((a) => a.isLoading)) return <Loading />;
  return (
    <Banner tone="danger" icon="lock-closed-outline" title="Locked after three attempts with too many warnings">
      {failed.map((t) => (
        <Button
          key={t.id}
          title={`Unlock “${t.title}”`}
          size="sm"
          variant="outline"
          loading={lift.isPending && lift.variables === t.id}
          onPress={async () => {
            if (await confirm('Unlock this test?', `${name} can start “${t.title}” again if attempts are left.`, 'Unlock')) lift.mutate(t.id);
          }}
        />
      ))}
    </Banner>
  );
}
