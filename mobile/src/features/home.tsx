import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CourseTile, EnrollmentRow } from '@/components/course';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ListRow,
  Loading,
  Row,
  SectionHeader,
  StatTile,
  Txt,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import { date, dueLabel, firstName, money, plural } from '@/lib/format';
import {
  flatten,
  useAdminPayments,
  useAdminSummary,
  useCatalog,
  useCourseStats,
  useMyAssignments,
  useMyEnrollments,
  useRefreshOnFocus,
  useTeaching,
  useTeachingAssignments,
} from '@/lib/queries';
import type { Page, StudentAssignment, User } from '@/lib/types';
import { radius, spacing, useTheme } from '@/theme';

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

function HomeScroll({
  subtitle,
  refreshing,
  onRefresh,
  children,
}: {
  subtitle: string;
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}) {
  const user = useUser();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: spacing.xxl }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FFFFFF" />}
    >
      <LinearGradient
        colors={['#22B357', '#137A38']}
        style={{ paddingTop: insets.top + spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl + spacing.md }}
      >
        <Row style={{ justifyContent: 'space-between', maxWidth: 960, width: '100%', alignSelf: 'center' }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="small" color="rgba(255,255,255,0.85)">
              {greeting()}
            </Txt>
            <Txt variant="title" color="#FFFFFF" numberOfLines={1}>
              {firstName(user.fullName)}
            </Txt>
            <Txt variant="small" color="rgba(255,255,255,0.85)">
              {subtitle}
            </Txt>
          </View>
          <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel="Profile">
            <View style={{ borderRadius: 26, borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' }}>
              <Avatar name={user.fullName} size={48} />
            </View>
          </Pressable>
        </Row>
      </LinearGradient>
      <View
        style={{
          marginTop: -spacing.xl,
          paddingHorizontal: spacing.lg,
          gap: spacing.lg,
          maxWidth: 960,
          width: '100%',
          alignSelf: 'center',
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}

// ---------------- Student ----------------

function isOpen(item: StudentAssignment) {
  const s = item.latestSubmission;
  return !s || s.status === 'in_progress';
}

export function StudentHome() {
  const user = useUser();
  const { colors } = useTheme();
  const enrollments = useMyEnrollments();
  const assignments = useMyAssignments();
  const catalog = useCatalog({ q: '', categoryId: null, pricing: 'all' });
  useRefreshOnFocus(enrollments.refetch);

  const inProgress = (enrollments.data ?? []).filter((e) => !e.completedAt).slice(0, 3);
  const completed = (enrollments.data ?? []).filter((e) => e.completedAt).length;
  const enrolledIds = new Set((enrollments.data ?? []).map((e) => e.courseId));
  const upcoming = (assignments.data ?? [])
    .filter(isOpen)
    .sort((a, b) => (a.assignment.dueDate ?? '9999').localeCompare(b.assignment.dueDate ?? '9999'))
    .slice(0, 3);
  const recommended = flatten(catalog.data?.pages).filter((c) => !enrolledIds.has(c.id)).slice(0, 8);
  const sub = user.subscription;

  const refresh = () => {
    enrollments.refetch();
    assignments.refetch();
    catalog.refetch();
  };

  return (
    <HomeScroll
      subtitle="Pick up where you left off."
      refreshing={enrollments.isRefetching}
      onRefresh={refresh}
    >
      {sub.active ? (
        <Card>
          <Row gap={spacing.md}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.premiumSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="diamond" size={20} color={colors.premium} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{sub.tier} plan</Txt>
              <Txt variant="small" muted>
                All premium courses included until {date(sub.expiresAt)}
              </Txt>
            </View>
          </Row>
        </Card>
      ) : (
        <Card onPress={() => router.push('/plans')}>
          <Row gap={spacing.md}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.premiumSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="diamond-outline" size={20} color={colors.premium} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">Unlock every premium course</Txt>
              <Txt variant="small" muted>
                Plans from {money(999)} a year
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Row>
        </Card>
      )}

      <Row gap={spacing.md}>
        <StatTile label="Enrolled" value={String(enrollments.data?.length ?? 0)} icon="library-outline" />
        <StatTile label="Completed" value={String(completed)} icon="ribbon-outline" tone="premium" />
      </Row>

      <SectionHeader title="Continue learning" action={enrollments.data?.length ? 'See all' : undefined} onAction={() => router.push('/learning')} />
      {enrollments.isLoading ? (
        <Loading />
      ) : inProgress.length ? (
        inProgress.map((e) => <EnrollmentRow key={e.id} enrollment={e} onPress={() => router.push(`/learn/${e.courseId}`)} />)
      ) : (
        <Card>
          <EmptyState
            icon="compass-outline"
            title={completed ? 'All caught up' : 'Start your first course'}
            message={completed ? 'Find something new to learn.' : 'Free and premium courses are waiting.'}
            action="Explore courses"
            onAction={() => router.push('/explore')}
          />
        </Card>
      )}

      {upcoming.length ? (
        <>
          <SectionHeader title="Coming up" action="All tasks" onAction={() => router.push('/tasks')} />
          <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
            {upcoming.map((item) => {
              const due = dueLabel(item.assignment.dueDate);
              const test = item.assignment.type === 'test';
              return (
                <ListRow
                  key={item.assignment.id}
                  icon={test ? 'timer-outline' : 'document-text-outline'}
                  tone={due?.overdue ? 'danger' : test ? 'info' : 'success'}
                  title={item.assignment.title}
                  subtitle={[item.assignment.courseTitle, due?.text].filter(Boolean).join(' · ')}
                  onPress={() => router.push(test ? `/test/${item.assignment.id}` : `/assignment/${item.assignment.id}`)}
                />
              );
            })}
          </Card>
        </>
      ) : null}

      {recommended.length ? (
        <>
          <SectionHeader title="Recommended for you" action="Browse" onAction={() => router.push('/explore')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -spacing.lg }}
            contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}
          >
            {recommended.map((course) => (
              <CourseTile key={course.id} course={course} onPress={() => router.push(`/course/${course.id}`)} />
            ))}
          </ScrollView>
        </>
      ) : null}
    </HomeScroll>
  );
}

// ---------------- Teacher ----------------

export function TeacherHome() {
  const teaching = useTeaching();
  const assignments = useTeachingAssignments();
  const ids = useMemo(() => (teaching.data ?? []).map((c) => c.id).sort(), [teaching.data]);
  const stats = useCourseStats(ids);
  useRefreshOnFocus(assignments.refetch);

  const students = (stats.data ?? []).reduce((sum, s) => sum + s.students, 0);
  const toGrade = (assignments.data ?? []).reduce((sum, a) => sum + a.pendingGrading, 0);
  const avg = stats.data?.length ? Math.round(stats.data.reduce((s, c) => s + c.averageProgress, 0) / stats.data.length) : 0;
  const pending = (assignments.data ?? []).filter((a) => a.pendingGrading > 0).slice(0, 5);

  const refresh = () => {
    teaching.refetch();
    assignments.refetch();
    stats.refetch();
  };

  return (
    <HomeScroll subtitle="Here's how your classes are doing." refreshing={teaching.isRefetching} onRefresh={refresh}>
      <Row gap={spacing.md} wrap>
        <StatTile label="Courses" value={String(teaching.data?.length ?? 0)} icon="library-outline" />
        <StatTile label="Students" value={String(students)} icon="people-outline" tone="info" />
      </Row>
      <Row gap={spacing.md} wrap>
        <StatTile label="Avg. progress" value={`${avg}%`} icon="trending-up-outline" tone="premium" />
        <StatTile label="To grade" value={String(toGrade)} icon="create-outline" tone={toGrade ? 'warning' : 'success'} />
      </Row>
      <Row gap={spacing.md}>
        <Button title="New course" icon="add" onPress={() => router.push('/teach/course-form')} style={{ flex: 1 }} />
        <Button title="New assignment" icon="add" variant="secondary" onPress={() => router.push('/teach/assignment-form')} style={{ flex: 1 }} />
      </Row>

      <SectionHeader title="Waiting for your grade" action="All" onAction={() => router.push('/tasks')} />
      {assignments.isLoading ? (
        <Loading />
      ) : pending.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {pending.map((item) => (
            <ListRow
              key={item.assignment.id}
              icon={item.assignment.type === 'test' ? 'timer-outline' : 'document-text-outline'}
              tone="warning"
              title={item.assignment.title}
              subtitle={item.assignment.courseTitle}
              right={<Badge label={`${item.pendingGrading} new`} tone="warning" />}
              onPress={() => router.push(`/teach/submissions/${item.assignment.id}`)}
            />
          ))}
        </Card>
      ) : (
        <Card>
          <Txt muted center>
            Nothing to grade right now.
          </Txt>
        </Card>
      )}

      <SectionHeader title="Your courses" action="Manage" onAction={() => router.push('/learning')} />
      {teaching.isLoading ? (
        <Loading />
      ) : teaching.data?.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {teaching.data.slice(0, 4).map((course) => {
            const s = stats.data?.find((x) => x.courseId === course.id);
            return (
              <ListRow
                key={course.id}
                icon="book-outline"
                title={course.title}
                subtitle={`${plural(s?.students ?? 0, 'student')} · ${course.published ? 'Published' : 'Unpublished'}`}
                onPress={() => router.push(`/teach/course/${course.id}`)}
              />
            );
          })}
        </Card>
      ) : (
        <Card>
          <EmptyState icon="easel-outline" title="Create your first course" action="New course" onAction={() => router.push('/teach/course-form')} />
        </Card>
      )}
    </HomeScroll>
  );
}

// ---------------- Admin ----------------

function useUserCount(role: string) {
  return useQuery({
    queryKey: ['admin', 'userCount', role],
    queryFn: () => api.get<Page<User>>('/api/admin/users', { role, size: 1 }),
    select: (page) => page.totalElements,
  });
}

export function AdminHome() {
  const summary = useAdminSummary();
  const payments = useAdminPayments('all');
  const students = useUserCount('student');
  const teachers = useUserCount('teacher');
  const recent = flatten(payments.data?.pages).slice(0, 5);
  const refresh = () => {
    summary.refetch();
    payments.refetch();
    students.refetch();
    teachers.refetch();
  };
  const s = summary.data;
  return (
    <HomeScroll subtitle="Platform overview" refreshing={summary.isRefetching} onRefresh={refresh}>
      <Row gap={spacing.md} wrap>
        <StatTile label="Total revenue" value={money(s?.totalRevenue)} icon="cash-outline" />
        <StatTile label="Last 30 days" value={money(s?.last30DaysRevenue)} icon="trending-up-outline" tone="info" />
      </Row>
      <Row gap={spacing.md} wrap>
        <StatTile label="Students" value={String(students.data ?? '–')} icon="school-outline" tone="premium" />
        <StatTile label="Instructors" value={String(teachers.data ?? '–')} icon="easel-outline" tone="warning" />
      </Row>
      <Row gap={spacing.md}>
        <Button title="New instructor" icon="person-add-outline" onPress={() => router.push('/admin/new-instructor')} style={{ flex: 1 }} />
        <Button title="Payments" icon="receipt-outline" variant="secondary" onPress={() => router.push('/admin/payments')} style={{ flex: 1 }} />
      </Row>
      <SectionHeader title="Recent payments" action="See all" onAction={() => router.push('/admin/payments')} />
      {payments.isLoading ? (
        <Loading />
      ) : recent.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {recent.map((p) => (
            <ListRow
              key={p.id}
              icon={p.planName ? 'diamond-outline' : 'book-outline'}
              tone={p.status === 'completed' ? 'success' : p.status === 'failed' ? 'danger' : 'neutral'}
              title={p.description}
              subtitle={`${p.userName ?? p.userEmail ?? ''} · ${date(p.createdAt)}`}
              right={<Txt variant="bodyStrong">{money(p.amount, p.currency)}</Txt>}
              chevron={false}
            />
          ))}
        </Card>
      ) : (
        <Card>
          <Txt muted center>
            No payments yet.
          </Txt>
        </Card>
      )}
      <Txt variant="small" muted center>
        {s ? `${s.completedPayments} completed · ${s.failedPayments} failed or cancelled` : ''}
      </Txt>
    </HomeScroll>
  );
}
