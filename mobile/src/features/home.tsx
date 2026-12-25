import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HighlightStroke, ProgressStroke } from '@/components/brand';
import { fillDays } from '@/components/charts';
import { Book, CourseTile, EnrollmentRow } from '@/components/course';
import { paymentStatus } from '@/components/payment';
import {
  Avatar,
  Button,
  Card,
  CountBadge,
  EmptyState,
  ErrorState,
  type IconName,
  isHovered,
  ListRow,
  Loading,
  Row,
  SectionHeader,
  StatTile,
  Txt,
} from '@/components/ui';
import { Week, type WeekItem } from '@/components/Week';
import { useUser } from '@/lib/auth';
import { date, dueLabel, duration, firstName, money, plural, shortTime } from '@/lib/format';
import { useContentWidth } from '@/lib/layout';
import {
  flatten,
  useAdminPayments,
  useAdminSummary,
  useCatalog,
  useCourseContent,
  useEnrollment,
  useLiveSessions,
  useMyAssignments,
  useMyEnrollments,
  usePaymentStats,
  usePlans,
  useRefreshOnFocus,
  useTeaching,
  useTeachingAssignments,
  useTeachingStudents,
  useUnread,
  useUserStats,
} from '@/lib/queries';
import type { Enrollment, LiveSession, StudentAssignment } from '@/lib/types';
import { radius, spacing, useTheme, WIDE } from '@/theme';

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/** From this width the homes stand in two columns: what to do next, and beside it what is coming. */
const TWO_COLUMNS = 860;

function HomeScroll({ refreshing, onRefresh, children }: { refreshing: boolean; onRefresh: () => void; children: ReactNode }) {
  const user = useUser();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const unread = useUnread();
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingTop: insets.top + (width >= WIDE ? spacing.xxl : spacing.lg),
        paddingHorizontal: width >= WIDE ? spacing.xxl : spacing.lg,
        paddingBottom: spacing.xxl,
        gap: spacing.lg,
        maxWidth: 1180,
        width: '100%',
        alignSelf: 'center',
      }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <View style={{ marginBottom: spacing.xs, gap: 2 }}>
        <Row gap={spacing.md}>
          <Txt variant="small" muted style={{ flex: 1 }}>
            {today}
          </Txt>
          {width < WIDE ? (
          <Row gap={2}>
            <HeaderIcon icon="chatbubbles-outline" label="Messages" count={unread.data?.messages ?? 0} href="/chat" />
            <HeaderIcon icon="notifications-outline" label="Notifications" count={unread.data?.notifications ?? 0} href="/notifications" />
            <Pressable onPress={() => router.push('/profile')} hitSlop={4} accessibilityRole="button" accessibilityLabel="Profile" style={{ marginLeft: 4 }}>
              <Avatar name={user.fullName} uri={user.avatarUrl} size={38} />
            </Pressable>
          </Row>
          ) : null}
        </Row>
        <Txt variant="display" accessibilityRole="header" numberOfLines={2} style={width < 480 ? { fontSize: 29, lineHeight: 34 } : null}>
          {greeting()}, {firstName(user.fullName)}
        </Txt>
      </View>
      {children}
    </ScrollView>
  );
}

function HeaderIcon({ icon, label, count, href }: { icon: IconName; label: string; count: number; href: Href }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} unread` : label}
      style={({ pressed }) => ({ width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surfaceMuted : 'transparent' })}
    >
      <Ionicons name={icon} size={24} color={colors.text} />
      <View style={{ position: 'absolute', top: 1, right: -1 }}>
        <CountBadge count={count} />
      </View>
    </Pressable>
  );
}

/** Side by side when there is room, one below the other on a phone. */
function Columns({ main, side }: { main: ReactNode; side: ReactNode }) {
  const wide = useContentWidth() >= TWO_COLUMNS;
  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? spacing.xl : spacing.lg, alignItems: wide ? 'flex-start' : 'stretch' }}>
      <View style={{ flex: wide ? 1.65 : undefined, gap: spacing.lg, minWidth: 0 }}>{main}</View>
      <View style={{ flex: wide ? 1 : undefined, gap: spacing.lg, minWidth: 0 }}>{side}</View>
    </View>
  );
}

/** The one dark block on the screen. It holds what to do next, and nothing else. */
function Hero({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={{ backgroundColor: colors.hero, borderRadius: radius.xl, padding: 22, gap: spacing.lg }}>{children}</View>;
}

interface Place {
  icon: IconName;
  label: string;
  href: Href;
}

/** The places without a tab of their own. On a wide window they are in the sidebar. */
function Places({ items }: { items: Place[] }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  if (width >= WIDE) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {items.map((item) => (
        <Pressable
          key={item.label}
          onPress={() => router.push(item.href)}
          accessibilityRole="button"
          style={(state) => ({
            flexGrow: 1,
            flexBasis: '46%',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            height: 54,
            paddingHorizontal: 14,
            borderRadius: radius.md,
            backgroundColor: state.pressed || isHovered(state) ? colors.surfaceMuted : colors.surface,
          })}
        >
          <Ionicons name={item.icon} size={21} color={colors.primary} />
          <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
            {item.label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}

function sessionItems(sessions: LiveSession[] | undefined, teacher: boolean): WeekItem[] {
  return (sessions ?? [])
    .filter((s) => s.status === 'scheduled')
    .map((s) => ({
      key: `s-${s.id}`,
      at: s.startsAt,
      title: s.topic,
      detail: `${shortTime(s.startsAt)} with ${(teacher ? s.studentName : s.teacherName) ?? 'your partner'}`,
      icon: 'videocam-outline',
      tone: 'info',
      href: '/sessions',
    }));
}

// ---------------- Student ----------------

/** Still to do, and still possible: not blocked, and not past a deadline that is final. */
function isOpen(item: StudentAssignment) {
  const s = item.latestSubmission;
  if (s && s.status !== 'in_progress') return false;
  if (item.blockedUntil) return false;
  return !dueLabel(item.assignment.dueDate)?.overdue || item.assignment.allowLateSubmission || s?.status === 'in_progress';
}

/** The course to go on with, opened at the lesson where the student stopped. */
function Resume({ enrollment }: { enrollment: Enrollment }) {
  const { colors } = useTheme();
  const roomy = useContentWidth() >= 560;
  const content = useCourseContent(enrollment.courseId);
  const detail = useEnrollment(enrollment.courseId);
  const lessons = content.data?.modules.flatMap((m) => m.lessons) ?? [];
  const done = new Set(detail.data?.completedLessonIds ?? []);
  const next = detail.data ? lessons.find((l) => !done.has(l.id)) : undefined;
  const title = enrollment.courseTitle ?? 'Your course';
  const open = () =>
    router.push(next ? { pathname: '/learn/[id]', params: { id: enrollment.courseId, lesson: next.id } } : `/learn/${enrollment.courseId}`);
  return (
    <Hero>
      <Row gap={20} style={{ alignItems: 'flex-start' }}>
        <Book id={enrollment.courseId} title={title} author={enrollment.teacherName} label={roomy} width={roomy ? 148 : 74} />
        <View style={{ flex: 1, gap: 6 }}>
          <Txt variant={roomy ? 'display' : 'title'} color={colors.onHero} numberOfLines={3}>
            {title}
          </Txt>
          <Txt color={colors.onHeroMuted} numberOfLines={2}>
            {next ? `Next: ${next.title}${next.durationMinutes ? `, ${duration(next.durationMinutes)}` : ''}` : (enrollment.teacherName ?? '')}
          </Txt>
        </View>
      </Row>
      <Row gap={spacing.lg}>
        <View style={{ flex: 1 }}>
          <ProgressStroke value={enrollment.combinedProgress} height={14} onHero />
        </View>
        <Txt variant="h2" color={colors.onHero} style={{ fontVariant: ['tabular-nums'] }}>
          {Math.round(enrollment.combinedProgress)}%
        </Txt>
      </Row>
      <Button title={enrollment.combinedProgress > 0 ? 'Continue' : 'Start the first lesson'} icon="play" variant="highlight" size="lg" onPress={open} style={{ alignSelf: roomy ? 'flex-start' : 'stretch', paddingHorizontal: 30 }} />
    </Hero>
  );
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

  const all = enrollments.data ?? [];
  // The course that is furthest along comes first: it is the one closest to a certificate.
  const inProgress = all.filter((e) => !e.completedAt).sort((a, b) => b.combinedProgress - a.combinedProgress);
  const completed = all.length - inProgress.length;
  const enrolledIds = new Set(all.map((e) => e.courseId));
  const recommended = flatten(catalog.data?.pages).filter((c) => !enrolledIds.has(c.id)).slice(0, 10);
  const sub = user.subscription;

  const week: WeekItem[] = [
    ...(assignments.data ?? [])
      .filter((item) => isOpen(item) && item.assignment.dueDate)
      .map((item): WeekItem => {
        const test = item.assignment.type === 'test';
        const due = dueLabel(item.assignment.dueDate)!;
        return {
          key: `a-${item.assignment.id}`,
          at: item.assignment.dueDate!,
          title: item.assignment.title,
          detail: [due.text, item.assignment.courseTitle].filter(Boolean).join(' · '),
          icon: test ? 'timer-outline' : 'create-outline',
          tone: due.overdue ? 'danger' : 'primary',
          href: test ? `/test/${item.assignment.id}` : `/assignment/${item.assignment.id}`,
        };
      }),
    ...sessionItems(sessions.data, false),
  ];

  const refresh = () => {
    enrollments.refetch();
    assignments.refetch();
    catalog.refetch();
    sessions.refetch();
  };

  return (
    <HomeScroll refreshing={enrollments.isRefetching} onRefresh={refresh}>
      <Columns
        main={
          <>
            {enrollments.isLoading ? (
              <Loading />
            ) : !enrollments.data ? (
              <ErrorState error={enrollments.error} onRetry={() => enrollments.refetch()} />
            ) : inProgress.length ? (
              <Resume enrollment={inProgress[0]} />
            ) : (
              <Hero>
                <View style={{ gap: 6 }}>
                  <Txt variant="display" color={colors.onHero}>
                    {completed ? 'All your courses are finished' : 'Pick your first course'}
                  </Txt>
                  <Txt color={colors.onHeroMuted}>
                    {completed ? 'Your certificates are waiting. What will you learn next?' : 'Free courses open at once. Your progress shows up here.'}
                  </Txt>
                </View>
                <Button title="Explore courses" icon="compass-outline" variant="highlight" size="lg" onPress={() => router.push('/explore')} style={{ alignSelf: 'flex-start' }} />
              </Hero>
            )}
            {inProgress.length > 1 ? (
              <>
                <SectionHeader title="Also open" action={`All ${all.length} courses`} onAction={() => router.push('/learning')} />
                {inProgress.slice(1, 4).map((e) => (
                  <EnrollmentRow key={e.id} enrollment={e} onPress={() => router.push(`/learn/${e.courseId}`)} />
                ))}
              </>
            ) : null}
          </>
        }
        side={
          <>
            <Week items={week} empty="Nothing is due in the next seven days." />
            <Places
              items={[
                { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant' },
                { icon: 'videocam-outline', label: 'Live sessions', href: '/sessions' },
                { icon: 'briefcase-outline', label: 'Placements', href: '/placements' },
                { icon: 'stats-chart-outline', label: 'Progress', href: '/progress' },
                { icon: 'ribbon-outline', label: 'Certificates', href: '/certificates' },
                { icon: 'help-buoy-outline', label: 'Help', href: '/contact' },
              ]}
            />
            <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
              <ListRow
                icon={sub.active ? 'diamond' : 'diamond-outline'}
                tone="premium"
                title={sub.active ? `${sub.tier} plan` : 'Every premium course, one plan'}
                subtitle={
                  sub.active
                    ? `All premium courses until ${date(sub.expiresAt)}`
                    : cheapest === null
                      ? 'Open for a whole year'
                      : `From ${money(cheapest)} for a whole year`
                }
                onPress={() => router.push('/plans')}
              />
            </Card>
          </>
        }
      />

      {recommended.length ? (
        <>
          <SectionHeader title="New for you" action="All courses" onAction={() => router.push('/explore')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -spacing.lg }}
            contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: 6, paddingBottom: spacing.sm, gap: 20 }}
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
  const { colors } = useTheme();
  const teaching = useTeaching();
  const assignments = useTeachingAssignments();
  const people = useTeachingStudents();
  const sessions = useLiveSessions(false);
  useRefreshOnFocus(assignments.refetch);

  const students = people.data ?? [];
  const pending = (assignments.data ?? []).filter((a) => a.pendingGrading > 0).sort((a, b) => b.pendingGrading - a.pendingGrading);
  const toGrade = pending.reduce((sum, a) => sum + a.pendingGrading, 0);
  const avg = students.length ? Math.round(students.reduce((sum, s) => sum + s.averageProgress, 0) / students.length) : 0;
  const requests = (sessions.data ?? []).filter((s) => s.status === 'requested').length;

  const week: WeekItem[] = [
    ...(assignments.data ?? [])
      .filter((a) => a.assignment.published && a.assignment.dueDate && !dueLabel(a.assignment.dueDate)?.overdue)
      .map((a): WeekItem => ({
        key: `a-${a.assignment.id}`,
        at: a.assignment.dueDate!,
        title: a.assignment.title,
        detail: `${dueLabel(a.assignment.dueDate)!.text} · ${plural(a.submissions, 'answer')} so far`,
        icon: a.assignment.type === 'test' ? 'timer-outline' : 'create-outline',
        tone: 'primary',
        href: `/teach/submissions/${a.assignment.id}`,
      })),
    ...sessionItems(sessions.data, true),
  ];

  const refresh = () => {
    teaching.refetch();
    assignments.refetch();
    people.refetch();
    sessions.refetch();
  };

  return (
    <HomeScroll refreshing={teaching.isRefetching} onRefresh={refresh}>
      <Columns
        main={
          <>
            {assignments.isLoading ? (
              <Loading />
            ) : !assignments.data ? (
              <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} />
            ) : (
              <Hero>
                <View style={{ gap: 6 }}>
                  <Txt variant="display" color={colors.onHero}>
                    {toGrade ? `${plural(toGrade, 'answer')} to grade` : 'Everything is graded'}
                  </Txt>
                  <Txt color={colors.onHeroMuted}>
                    {toGrade
                      ? pending
                          .slice(0, 3)
                          .map((a) => `${a.assignment.title} (${a.pendingGrading})`)
                          .join(', ')
                      : 'New answers show up here as soon as a student hands them in.'}
                  </Txt>
                </View>
                {toGrade ? (
                  <Button title="Start grading" icon="pencil" variant="highlight" size="lg" onPress={() => router.push(`/teach/submissions/${pending[0].assignment.id}`)} style={{ alignSelf: 'flex-start' }} />
                ) : (
                  <Button title="Set new work" icon="add" variant="highlight" size="lg" onPress={() => router.push('/teach/assignment-form')} style={{ alignSelf: 'flex-start' }} />
                )}
              </Hero>
            )}
            {requests ? (
              <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
                <ListRow
                  icon="videocam-outline"
                  tone="warning"
                  title={`${plural(requests, 'student')} asked for a live session`}
                  subtitle="Confirm a time or decline"
                  onPress={() => router.push('/sessions')}
                />
              </Card>
            ) : null}
            <Row gap={spacing.md}>
              <StatTile label="Students" value={String(students.length)} icon="people-outline" />
              <StatTile label="Average progress" value={`${avg}%`} icon="trending-up-outline" />
            </Row>

            <SectionHeader title="Your courses" action="Manage all" onAction={() => router.push('/learning')} />
            {teaching.isLoading ? (
              <Loading />
            ) : !teaching.data ? (
              <ErrorState error={teaching.error} onRetry={() => teaching.refetch()} />
            ) : teaching.data.length ? (
              <Card padded={false} style={{ paddingHorizontal: spacing.lg, paddingVertical: 4 }}>
                {teaching.data.slice(0, 5).map((course) => {
                  const enrolled = students.filter((s) => s.courses.some((c) => c.courseId === course.id)).length;
                  return (
                    <Pressable
                      key={course.id}
                      onPress={() => router.push(`/teach/course/${course.id}`)}
                      accessibilityRole="button"
                      style={(state) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: spacing.lg,
                        paddingVertical: 9,
                        marginHorizontal: -spacing.sm,
                        paddingHorizontal: spacing.sm,
                        borderRadius: 10,
                        backgroundColor: state.pressed || isHovered(state) ? colors.surfaceMuted : 'transparent',
                      })}
                    >
                      <Book id={course.id} title={course.title} thumbnailUrl={course.thumbnailUrl} label={false} width={42} />
                      <View style={{ flex: 1 }}>
                        <Txt variant="bodyStrong" numberOfLines={2}>
                          {course.title}
                        </Txt>
                        <Txt variant="small" color={course.published ? colors.textMuted : colors.warning}>
                          {course.published ? plural(enrolled, 'student') : 'Not published yet'}
                        </Txt>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                    </Pressable>
                  );
                })}
              </Card>
            ) : (
              <Card>
                <EmptyState icon="easel-outline" title="Create your first course" message="Add lessons, then publish it to the catalogue." action="New course" onAction={() => router.push('/teach/course-form')} />
              </Card>
            )}
          </>
        }
        side={
          <>
            <Week items={week} empty="No deadlines or live sessions in the next seven days." />
            <Row gap={10}>
              <Button title="New course" icon="add" variant="secondary" onPress={() => router.push('/teach/course-form')} style={{ flex: 1 }} />
              <Button title="New task" icon="add" variant="secondary" onPress={() => router.push('/teach/assignment-form')} style={{ flex: 1 }} />
            </Row>
            <Places
              items={[
                { icon: 'stats-chart-outline', label: 'Performance', href: '/teach/performance' },
                { icon: 'videocam-outline', label: 'Live sessions', href: '/sessions' },
                { icon: 'briefcase-outline', label: 'Placements', href: '/teach/placements' },
                { icon: 'cash-outline', label: 'Sales', href: '/teach/earnings' },
                { icon: 'chatbox-ellipses-outline', label: 'Feedback', href: '/teach/feedback' },
                { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant' },
              ]}
            />
          </>
        }
      />
    </HomeScroll>
  );
}

// ---------------- Admin ----------------

const DAYS = 30;

/** What came in, day by day. Today's column carries the highlighter. */
function Revenue() {
  const { colors } = useTheme();
  const summary = useAdminSummary();
  const stats = usePaymentStats(DAYS);
  const points = fillDays((stats.data?.perDay ?? []).map((d) => ({ day: d.day, value: Number(d.plans) + Number(d.courses) })), DAYS);
  const max = Math.max(...points.map((p) => p.value), 0);
  const s = summary.data;
  return (
    <Hero>
      <View style={{ gap: 2 }}>
        <Txt variant="display" color={colors.onHero} style={{ fontSize: 42, lineHeight: 46, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
          {s ? money(s.last30DaysRevenue) : '–'}
        </Txt>
        <Txt color={colors.onHeroMuted}>received in the last {DAYS} days</Txt>
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={`Payments per day, at most ${money(max)} on one day`} style={{ gap: 6 }}>
        <View style={{ height: 92, flexDirection: 'row', alignItems: 'flex-end', gap: 3, borderBottomWidth: 1, borderBottomColor: colors.heroLine }}>
          {points.map((p, i) => {
            const today = i === points.length - 1;
            const height = p.value > 0 ? Math.max(6, (p.value / max) * 88) : 3;
            return (
              <View key={p.day} style={{ flex: 1, height, borderTopLeftRadius: 2, borderTopRightRadius: 2, overflow: 'hidden', backgroundColor: today ? 'transparent' : p.value > 0 ? colors.onHeroMuted : colors.heroLine }}>
                {today ? <HighlightStroke /> : null}
              </View>
            );
          })}
        </View>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="caption" color={colors.onHeroMuted}>
            {new Date(`${points[0].day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
          </Txt>
          <Txt variant="caption" color={colors.onHeroMuted}>
            Today
          </Txt>
        </Row>
      </View>
      <Row gap={10} wrap>
        <Button title="See analytics" icon="stats-chart" variant="highlight" onPress={() => router.push('/admin/analytics')} />
        <Txt variant="small" color={colors.onHeroMuted} style={{ flexShrink: 1 }}>
          {s ? `${money(s.totalRevenue)} in total` : ''}
        </Txt>
      </Row>
    </Hero>
  );
}

export function AdminHome() {
  const summary = useAdminSummary();
  const stats = usePaymentStats(DAYS);
  const payments = useAdminPayments('all');
  const users = useUserStats();
  const recent = flatten(payments.data?.pages).slice(0, 6);
  const refresh = () => {
    summary.refetch();
    stats.refetch();
    payments.refetch();
    users.refetch();
  };
  const s = summary.data;
  return (
    <HomeScroll refreshing={summary.isRefetching} onRefresh={refresh}>
      <Columns
        main={
          <>
            <Revenue />
            <SectionHeader title="Latest payments" action="All payments" onAction={() => router.push('/admin/payments')} />
            {payments.isLoading ? (
              <Loading />
            ) : !payments.data ? (
              <ErrorState error={payments.error} onRetry={() => payments.refetch()} />
            ) : recent.length ? (
              <Card padded={false} style={{ paddingHorizontal: spacing.lg, paddingVertical: 4 }}>
                {recent.map((p) => (
                  <ListRow
                    key={p.id}
                    icon={p.planName ? 'diamond-outline' : 'book-outline'}
                    tone={paymentStatus[p.status].tone}
                    title={p.description}
                    subtitle={[p.userName ?? p.userEmail, date(p.createdAt), p.status === 'completed' ? null : paymentStatus[p.status].label].filter(Boolean).join(' · ')}
                    right={
                      <Txt variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                        {money(p.amount, p.currency)}
                      </Txt>
                    }
                    chevron={false}
                  />
                ))}
              </Card>
            ) : (
              <Card>
                <EmptyState icon="receipt-outline" title="No payments yet" message="They show up here as soon as someone buys a course or a plan." />
              </Card>
            )}
            {s ? (
              <Txt variant="small" muted>
                {s.completedPayments} completed, {s.failedPayments} failed or cancelled
              </Txt>
            ) : null}
          </>
        }
        side={
          <>
            <Row gap={spacing.md}>
              <StatTile label="Students" value={String(users.data?.students ?? '–')} icon="school-outline" />
              <StatTile label="Instructors" value={String(users.data?.teachers ?? '–')} icon="easel-outline" />
            </Row>
            <Button title="New instructor" icon="person-add-outline" variant="secondary" onPress={() => router.push('/admin/new-instructor')} />
            <Places
              items={[
                { icon: 'briefcase-outline', label: 'Placements', href: '/admin/placements' },
                { icon: 'star-half-outline', label: 'Reviews', href: '/admin/reviews' },
                { icon: 'chatbox-ellipses-outline', label: 'Feedback', href: '/teach/feedback' },
                { icon: 'mail-outline', label: 'Inbox', href: '/admin/messages' },
                { icon: 'receipt-outline', label: 'Payments', href: '/admin/payments' },
                { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant' },
              ]}
            />
          </>
        }
      />
    </HomeScroll>
  );
}
