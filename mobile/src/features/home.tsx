import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CourseTile, EnrollmentRow } from '@/components/course';
import { paymentStatus } from '@/components/payment';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CountBadge,
  EmptyState,
  ErrorState,
  ListRow,
  Loading,
  Row,
  SectionHeader,
  StatTile,
  Txt,
} from '@/components/ui';
import { useUser } from '@/lib/auth';
import { date, dueLabel, firstName, money, plural, shortTime } from '@/lib/format';
import {
  flatten,
  useAdminPayments,
  useAdminSummary,
  useCatalog,
  useLiveSessions,
  useMyAssignments,
  useMyEnrollments,
  usePlans,
  useRefreshOnFocus,
  useTeaching,
  useTeachingAssignments,
  useTeachingStudents,
  useUnread,
  useUserStats,
} from '@/lib/queries';
import type { LiveSession, StudentAssignment } from '@/lib/types';
import { radius, spacing, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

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
  const unread = useUnread();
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
          <Row gap={spacing.md}>
            <HeaderIcon icon="chatbubbles-outline" label="Messages" count={unread.data?.messages ?? 0} href="/chat" />
            <HeaderIcon icon="notifications-outline" label="Notifications" count={unread.data?.notifications ?? 0} href="/notifications" />
            <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel="Profile">
              <View style={{ borderRadius: 24, borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' }}>
                <Avatar name={user.fullName} uri={user.avatarUrl} size={40} />
              </View>
            </Pressable>
          </Row>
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

function HeaderIcon({ icon, label, count, href }: { icon: IconName; label: string; count: number; href: Href }) {
  return (
    <Pressable
      onPress={() => router.push(href)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} unread` : label}
      style={({ pressed }) => ({ width: 34, height: 40, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons name={icon} size={24} color="#FFFFFF" />
      <View style={{ position: 'absolute', top: 0, right: -4 }}>
        <CountBadge count={count} />
      </View>
    </Pressable>
  );
}

interface Shortcut {
  icon: IconName;
  label: string;
  href: Href;
}

/** The places without a tab of their own. */
function Shortcuts({ items }: { items: Shortcut[] }) {
  const { colors } = useTheme();
  return (
    <Card padded={false} style={{ padding: spacing.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {items.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => router.push(item.href)}
            accessibilityRole="button"
            style={({ pressed }) => ({ width: '33.33%', alignItems: 'center', gap: 6, paddingVertical: spacing.md, opacity: pressed ? 0.6 : 1 })}
          >
            <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={item.icon} size={22} color={colors.primary} />
            </View>
            <Txt variant="small" center numberOfLines={1}>
              {item.label}
            </Txt>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

/** The next confirmed session, or a request that waits for this teacher. */
function NextSession({ sessions, teacher }: { sessions: LiveSession[] | undefined; teacher?: boolean }) {
  const waiting = teacher ? (sessions ?? []).filter((s) => s.status === 'requested').length : 0;
  const next = (sessions ?? []).filter((s) => s.status === 'scheduled').sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  if (!next && !waiting) return null;
  return (
    <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
      {waiting ? (
        <ListRow
          icon="videocam-outline"
          tone="warning"
          title={`${plural(waiting, 'session request')} to answer`}
          subtitle="Students are waiting for a time"
          onPress={() => router.push('/sessions')}
        />
      ) : null}
      {next ? (
        <ListRow
          icon="videocam-outline"
          tone="info"
          title={next.topic}
          subtitle={`${shortTime(next.startsAt)} · with ${(teacher ? next.studentName : next.teacherName) ?? 'your partner'}`}
          onPress={() => router.push('/sessions')}
        />
      ) : null}
    </Card>
  );
}

// ---------------- Student ----------------

/** Still to do, and still possible: not blocked, and not past a deadline that is final. */
function isOpen(item: StudentAssignment) {
  const s = item.latestSubmission;
  if (s && s.status !== 'in_progress') return false;
  if (item.blockedUntil) return false;
  return !dueLabel(item.assignment.dueDate)?.overdue || item.assignment.allowLateSubmission || s?.status === 'in_progress';
}

export function StudentHome() {
  const user = useUser();
  const { colors } = useTheme();
  const enrollments = useMyEnrollments();
  const assignments = useMyAssignments();
  const catalog = useCatalog({ q: '', categoryId: null, pricing: 'all' });
  const sessions = useLiveSessions(false);
  const plans = usePlans();
  useRefreshOnFocus(enrollments.refetch);
  const cheapest = plans.data?.length ? Math.min(...plans.data.map((p) => Number(p.price))) : null;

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
    sessions.refetch();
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
                {cheapest === null ? 'One plan, a whole year' : `Plans from ${money(cheapest)} a year`}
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
      <NextSession sessions={sessions.data} />
      <Shortcuts
        items={[
          { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant' },
          { icon: 'videocam-outline', label: 'Live sessions', href: '/sessions' },
          { icon: 'briefcase-outline', label: 'Placements', href: '/placements' },
          { icon: 'stats-chart-outline', label: 'My progress', href: '/progress' },
          { icon: 'ribbon-outline', label: 'Certificates', href: '/certificates' },
          { icon: 'help-buoy-outline', label: 'Help', href: '/contact' },
        ]}
      />

      <SectionHeader title="Continue learning" action={enrollments.data?.length ? 'See all' : undefined} onAction={() => router.push('/learning')} />
      {enrollments.isLoading ? (
        <Loading />
      ) : !enrollments.data ? (
        <ErrorState error={enrollments.error} onRetry={() => enrollments.refetch()} />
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
  const people = useTeachingStudents();
  const sessions = useLiveSessions(false);
  useRefreshOnFocus(assignments.refetch);

  const students = people.data ?? [];
  const toGrade = (assignments.data ?? []).reduce((sum, a) => sum + a.pendingGrading, 0);
  const avg = students.length ? Math.round(students.reduce((sum, s) => sum + s.averageProgress, 0) / students.length) : 0;
  const pending = (assignments.data ?? []).filter((a) => a.pendingGrading > 0).slice(0, 5);

  const refresh = () => {
    teaching.refetch();
    assignments.refetch();
    people.refetch();
    sessions.refetch();
  };

  return (
    <HomeScroll subtitle="Here's how your classes are doing." refreshing={teaching.isRefetching} onRefresh={refresh}>
      <Row gap={spacing.md} wrap>
        <StatTile label="Courses" value={String(teaching.data?.length ?? 0)} icon="library-outline" />
        <StatTile label="Students" value={String(students.length)} icon="people-outline" tone="info" />
      </Row>
      <Row gap={spacing.md} wrap>
        <StatTile label="Avg. progress" value={`${avg}%`} icon="trending-up-outline" tone="premium" />
        <StatTile label="To grade" value={String(toGrade)} icon="create-outline" tone={toGrade ? 'warning' : 'success'} />
      </Row>
      <Row gap={spacing.md}>
        <Button title="New course" icon="add" onPress={() => router.push('/teach/course-form')} style={{ flex: 1 }} />
        <Button title="New task" icon="add" variant="secondary" onPress={() => router.push('/teach/assignment-form')} style={{ flex: 1 }} />
      </Row>
      <NextSession sessions={sessions.data} teacher />
      <Shortcuts
        items={[
          { icon: 'stats-chart-outline', label: 'Performance', href: '/teach/performance' },
          { icon: 'videocam-outline', label: 'Live sessions', href: '/sessions' },
          { icon: 'briefcase-outline', label: 'Placements', href: '/teach/placements' },
          { icon: 'cash-outline', label: 'Sales', href: '/teach/earnings' },
          { icon: 'chatbox-ellipses-outline', label: 'Feedback', href: '/teach/feedback' },
          { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant' },
        ]}
      />

      <SectionHeader title="Waiting for your grade" action="All" onAction={() => router.push('/tasks')} />
      {assignments.isLoading ? (
        <Loading />
      ) : !assignments.data ? (
        <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} />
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
      ) : !teaching.data ? (
        <ErrorState error={teaching.error} onRetry={() => teaching.refetch()} />
      ) : teaching.data.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {teaching.data.slice(0, 4).map((course) => {
            const enrolled = students.filter((s) => s.courses.some((c) => c.courseId === course.id)).length;
            return (
              <ListRow
                key={course.id}
                icon="book-outline"
                title={course.title}
                subtitle={`${plural(enrolled, 'student')} · ${course.published ? 'Published' : 'Unpublished'}`}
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

export function AdminHome() {
  const summary = useAdminSummary();
  const payments = useAdminPayments('all');
  const users = useUserStats();
  const recent = flatten(payments.data?.pages).slice(0, 5);
  const refresh = () => {
    summary.refetch();
    payments.refetch();
    users.refetch();
  };
  const s = summary.data;
  return (
    <HomeScroll subtitle="Platform overview" refreshing={summary.isRefetching} onRefresh={refresh}>
      <Row gap={spacing.md} wrap>
        <StatTile label="Total revenue" value={s ? money(s.totalRevenue) : '–'} icon="cash-outline" />
        <StatTile label="Last 30 days" value={s ? money(s.last30DaysRevenue) : '–'} icon="trending-up-outline" tone="info" />
      </Row>
      <Row gap={spacing.md} wrap>
        <StatTile label="Students" value={String(users.data?.students ?? '–')} icon="school-outline" tone="premium" />
        <StatTile label="Instructors" value={String(users.data?.teachers ?? '–')} icon="easel-outline" tone="warning" />
      </Row>
      <Row gap={spacing.md}>
        <Button title="New instructor" icon="person-add-outline" onPress={() => router.push('/admin/new-instructor')} style={{ flex: 1 }} />
        <Button title="Analytics" icon="stats-chart-outline" variant="secondary" onPress={() => router.push('/admin/analytics')} style={{ flex: 1 }} />
      </Row>
      <Shortcuts
        items={[
          { icon: 'briefcase-outline', label: 'Placements', href: '/admin/placements' },
          { icon: 'star-half-outline', label: 'Reviews', href: '/admin/reviews' },
          { icon: 'chatbox-ellipses-outline', label: 'Feedback', href: '/teach/feedback' },
          { icon: 'mail-outline', label: 'Inbox', href: '/admin/messages' },
          { icon: 'receipt-outline', label: 'Payments', href: '/admin/payments' },
          { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant' },
        ]}
      />
      <SectionHeader title="Recent payments" action="See all" onAction={() => router.push('/admin/payments')} />
      {payments.isLoading ? (
        <Loading />
      ) : !payments.data ? (
        <ErrorState error={payments.error} onRetry={() => payments.refetch()} />
      ) : recent.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {recent.map((p) => (
            <ListRow
              key={p.id}
              icon={p.planName ? 'diamond-outline' : 'book-outline'}
              tone={paymentStatus[p.status].tone}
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
