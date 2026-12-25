import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hash, Scene, type SceneName, sceneFor, worldFor } from '@/components/art';
import { useReducedMotion } from '@/components/brand';
import { fillDays } from '@/components/charts';
import { Book, CourseBanner, CourseTile } from '@/components/course';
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
import { LessonRuler, LightStatusBar, Stage, StageTitle } from '@/components/stage';
import { Week, type WeekItem } from '@/components/Week';
import { useUser } from '@/lib/auth';
import { date, dueLabel, duration, firstName, money, plural, shortTime } from '@/lib/format';
import { useContentWidth } from '@/lib/layout';
import {
  flatten,
  useAdminPayments,
  useAdminSummary,
  useAssistantStatus,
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
import { fonts, inks, radius, spacing, useTheme, WIDE, type World } from '@/theme';

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/** From this width the homes stand in two columns: what to do next, and beside it what is coming. */
const TWO_COLUMNS = 860;

/** A home: the stage from edge to edge, and the page below it. */
function HomeScroll({ refreshing, onRefresh, world, stage, children }: { refreshing: boolean; onRefresh: () => void; world: World; stage: ReactNode; children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const width = useContentWidth();
  const side = width >= 700 ? spacing.xxl : spacing.lg;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LightStatusBar />
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
        {stage}
        <View style={{ padding: side, paddingBottom: 48, gap: spacing.xl, maxWidth: 1180, width: '100%', alignSelf: 'center' }}>{children}</View>
      </ScrollView>
      {/* Behind the clock and the battery, so that they stay readable when the page is scrolled. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: world.base }} />
    </View>
  );
}

/** The line above the title of a home. On a phone it also holds what the sidebar holds on a wide window. */
function HomeTop() {
  const user = useUser();
  const { width } = useWindowDimensions();
  const unread = useUnread();
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Row gap={spacing.md} style={{ minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong" color="#FFFFFF" numberOfLines={1}>
          {greeting()}, {firstName(user.fullName)}
        </Txt>
        <Txt variant="small" color="#FFFFFF">
          {today}
        </Txt>
      </View>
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
  );
}

function useStageTop() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return insets.top + (width >= WIDE ? 26 : spacing.md);
}

function HeaderIcon({ icon, label, count, href }: { icon: IconName; label: string; count: number; href: Href }) {
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} unread` : label}
      style={({ pressed }) => ({ width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(0,0,0,0.2)' : 'transparent' })}
    >
      <Ionicons name={icon} size={24} color="#FFFFFF" />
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

interface Place {
  icon: IconName;
  label: string;
  href: Href;
  world: World;
}

/** The places without a tab of their own, as a box of coloured blocks. On a wide window they are in the sidebar. */
function Places({ items }: { items: Place[] }) {
  const { width } = useWindowDimensions();
  if (width >= WIDE) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {items.map((item) => (
        <Pressable
          key={item.label}
          onPress={() => router.push(item.href)}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          style={(state) => ({
            flexGrow: 1,
            flexBasis: '30%',
            height: 96,
            padding: 12,
            justifyContent: 'space-between',
            borderRadius: radius.md,
            overflow: 'hidden',
            backgroundColor: state.pressed || isHovered(state) ? item.world.deep : item.world.base,
          })}
        >
          <View style={{ position: 'absolute', right: -22, top: -22, width: 84, height: 84, borderRadius: 42, backgroundColor: item.world.deep, opacity: 0.5 }} />
          <Ionicons name={item.icon} size={25} color={item.world.pale} />
          <Txt variant="smallStrong" color="#FFFFFF" numberOfLines={2}>
            {item.label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}

/** A printed block that leads somewhere, with its scene on the right. */
function PosterTile({ world, scene, title, text, onPress }: { world: World; scene: SceneName; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${text}`}
      style={(state) => ({ flex: 1, minHeight: 132, borderRadius: radius.lg, overflow: 'hidden', flexDirection: 'row', backgroundColor: state.pressed || isHovered(state) ? world.deep : world.base })}
    >
      <View style={{ flex: 1, padding: 18, gap: 4, justifyContent: 'center' }}>
        <Txt variant="h2" color="#FFFFFF">
          {title}
        </Txt>
        <Txt variant="small" color={world.pale}>
          {text}
        </Txt>
      </View>
      <View style={{ width: 132, overflow: 'hidden' }}>
        <Scene scene={scene} world={world} seed={4} />
      </View>
    </Pressable>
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
  const width = useContentWidth();
  const paddingTop = useStageTop();
  const content = useCourseContent(enrollment.courseId);
  const detail = useEnrollment(enrollment.courseId);
  const lessons = content.data?.modules.flatMap((m) => m.lessons) ?? [];
  const done = new Set(detail.data?.completedLessonIds ?? []);
  const next = detail.data ? lessons.find((l) => !done.has(l.id)) : undefined;
  const title = enrollment.courseTitle ?? 'Your course';
  const open = () =>
    router.push(next ? { pathname: '/learn/[id]', params: { id: enrollment.courseId, lesson: next.id } } : `/learn/${enrollment.courseId}`);
  return (
    <Stage
      world={worldFor(enrollment.courseId)}
      scene={sceneFor(title)}
      seed={hash(enrollment.courseId)}
      paddingTop={paddingTop}
      top={<HomeTop />}
      foot={lessons.length && detail.data ? <LessonRuler done={lessons.map((l) => done.has(l.id))} /> : null}
    >
      <StageTitle>{title}</StageTitle>
      <Txt color="#FFFFFF" style={{ fontSize: 17, lineHeight: 25 }} numberOfLines={3}>
        {next ? `Next: ${next.title}${next.durationMinutes ? `, ${duration(next.durationMinutes)}` : ''}` : (enrollment.teacherName ?? '')}
      </Txt>
      <Button
        title={enrollment.combinedProgress > 0 ? 'Continue' : 'Start the first lesson'}
        icon="play"
        variant="highlight"
        size="lg"
        onPress={open}
        style={{ alignSelf: width >= 560 ? 'flex-start' : 'stretch', paddingHorizontal: 30, marginTop: 4 }}
      />
    </Stage>
  );
}

export function StudentHome() {
  const user = useUser();
  const paddingTop = useStageTop();
  const wide = useContentWidth() >= TWO_COLUMNS;
  const assistant = useAssistantStatus();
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

  const anytime = (assignments.data ?? [])
    .filter((item) => isOpen(item) && !item.assignment.dueDate)
    .map((item) => {
      const test = item.assignment.type === 'test';
      return {
        key: `a-${item.assignment.id}`,
        title: item.assignment.title,
        detail: ['No deadline', item.assignment.courseTitle].filter(Boolean).join(' · '),
        icon: (test ? 'timer-outline' : 'create-outline') as IconName,
        tone: 'primary' as const,
        href: (test ? `/test/${item.assignment.id}` : `/assignment/${item.assignment.id}`) as Href,
      };
    });

  const refresh = () => {
    enrollments.refetch();
    assignments.refetch();
    catalog.refetch();
    sessions.refetch();
  };

  const plan = (
    <PosterTile
      world={inks.plum}
      scene="tiles"
      title={sub.active ? `${sub.tier} plan` : 'One plan, every course'}
      text={
        sub.active ? `Every premium course until ${date(sub.expiresAt)}` : cheapest === null ? 'Open for a whole year' : `From ${money(cheapest)} for a whole year`
      }
      onPress={() => router.push('/plans')}
    />
  );
  const ask = assistant.data?.available ? (
    <PosterTile world={inks.lagoon} scene="network" title="Stuck on something?" text="Ask the AI assistant about any lesson" onPress={() => router.push('/assistant')} />
  ) : (
    <PosterTile world={inks.lagoon} scene="bubbles" title="Talk it through" text="Ask an instructor for a live session" onPress={() => router.push('/sessions')} />
  );

  const stage = enrollments.data ? (
    inProgress.length ? (
      <Resume enrollment={inProgress[0]} />
    ) : (
      <Stage world={inks.cobalt} scene={completed ? 'stairs' : 'tiles'} seed={14} paddingTop={paddingTop} top={<HomeTop />}>
        <StageTitle>{completed ? 'All your courses are finished' : 'Pick your first course'}</StageTitle>
        <Txt color="#FFFFFF" style={{ fontSize: 17, lineHeight: 25 }}>
          {completed ? 'Your certificates are waiting. What will you learn next?' : 'Free courses open at once. Your progress shows up here.'}
        </Txt>
        <Button title="Explore courses" icon="compass-outline" variant="highlight" size="lg" onPress={() => router.push('/explore')} style={{ alignSelf: 'flex-start' }} />
      </Stage>
    )
  ) : (
    <Stage world={inks.cobalt} paddingTop={paddingTop} top={<HomeTop />}>
      {enrollments.isLoading ? null : <StageTitle>Your courses did not load</StageTitle>}
    </Stage>
  );

  return (
    <HomeScroll refreshing={enrollments.isRefetching} onRefresh={refresh} world={inProgress.length ? worldFor(inProgress[0].courseId) : inks.cobalt} stage={stage}>
      {!enrollments.data && !enrollments.isLoading ? <ErrorState error={enrollments.error} onRetry={() => enrollments.refetch()} /> : null}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg, alignItems: 'stretch' }}>
        <View style={{ flex: wide ? 1.55 : undefined }}>
          <Week items={week} anytime={anytime} empty="Nothing is due in the next seven days." />
        </View>
        {wide ? (
          <View style={{ flex: 1, gap: spacing.lg }}>
            {plan}
            {ask}
          </View>
        ) : null}
      </View>

      {inProgress.length > 1 ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Also open" action={`All ${all.length} courses`} onAction={() => router.push('/learning')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }}>
            {inProgress.slice(1, 5).map((e) => (
              <CourseBanner key={e.id} enrollment={e} onPress={() => router.push(`/learn/${e.courseId}`)} />
            ))}
          </View>
        </View>
      ) : null}

      <Places
        items={[
          { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant', world: inks.lagoon },
          { icon: 'videocam-outline', label: 'Live sessions', href: '/sessions', world: inks.tomato },
          { icon: 'briefcase-outline', label: 'Placements', href: '/placements', world: inks.cobalt },
          { icon: 'stats-chart-outline', label: 'Progress', href: '/progress', world: inks.jade },
          { icon: 'ribbon-outline', label: 'Certificates', href: '/certificates', world: inks.rust },
          { icon: 'help-buoy-outline', label: 'Help', href: '/contact', world: inks.ink },
        ]}
      />

      {recommended.length ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="New on the shelf" action="All courses" onAction={() => router.push('/explore')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -spacing.xxl }}
            contentContainerStyle={{ paddingHorizontal: spacing.xxl, paddingTop: 6, paddingBottom: spacing.sm, gap: 26 }}
          >
            {recommended.map((course) => (
              <CourseTile key={course.id} course={course} onPress={() => router.push(`/course/${course.id}`)} />
            ))}
          </ScrollView>
        </View>
      ) : null}
      {wide ? null : plan}
    </HomeScroll>
  );
}

// ---------------- Teacher ----------------

export function TeacherHome() {
  const { colors } = useTheme();
  const paddingTop = useStageTop();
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

  const stage = (
    <Stage world={inks.ink} scene={toGrade ? 'papers' : 'cup'} count={toGrade} paddingTop={paddingTop} top={<HomeTop />}>
      {assignments.data ? (
        <>
          {toGrade ? (
            <View accessible accessibilityRole="header" accessibilityLabel={`${plural(toGrade, 'answer')} to grade`}>
              <Txt color="#FFFFFF" style={{ fontFamily: fonts.display, fontSize: 150, lineHeight: 136, letterSpacing: -6 }}>
                {toGrade}
              </Txt>
              <Txt variant="display" color="#FFFFFF">
                {toGrade === 1 ? 'answer' : 'answers'} to grade
              </Txt>
            </View>
          ) : (
            <StageTitle>Everything is graded</StageTitle>
          )}
          <Txt color={inks.ink.pale} style={{ fontSize: 17, lineHeight: 25 }}>
            {toGrade
              ? pending
                  .slice(0, 3)
                  .map((a) => `${a.assignment.title} (${a.pendingGrading})`)
                  .join(', ')
              : 'New answers show up here as soon as a student hands them in.'}
          </Txt>
          {toGrade ? (
            <Button title="Start grading" icon="pencil" variant="highlight" size="lg" onPress={() => router.push(`/teach/submissions/${pending[0].assignment.id}`)} style={{ alignSelf: 'flex-start', paddingHorizontal: 30 }} />
          ) : (
            <Button title="Set new work" icon="add" variant="highlight" size="lg" onPress={() => router.push('/teach/assignment-form')} style={{ alignSelf: 'flex-start', paddingHorizontal: 30 }} />
          )}
        </>
      ) : null}
    </Stage>
  );

  return (
    <HomeScroll refreshing={teaching.isRefetching} onRefresh={refresh} world={inks.ink} stage={stage}>
      {!assignments.data && !assignments.isLoading ? <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} /> : null}
      <Columns
        main={
          <>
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
                { icon: 'stats-chart-outline', label: 'Performance', href: '/teach/performance', world: inks.jade },
                { icon: 'videocam-outline', label: 'Live sessions', href: '/sessions', world: inks.tomato },
                { icon: 'briefcase-outline', label: 'Placements', href: '/teach/placements', world: inks.cobalt },
                { icon: 'cash-outline', label: 'Sales', href: '/teach/earnings', world: inks.rust },
                { icon: 'chatbox-ellipses-outline', label: 'Feedback', href: '/teach/feedback', world: inks.rose },
                { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant', world: inks.lagoon },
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
  const paddingTop = useStageTop();
  const beside = useContentWidth() >= 700;
  const summary = useAdminSummary();
  const stats = usePaymentStats(DAYS);
  const points = fillDays((stats.data?.perDay ?? []).map((d) => ({ day: d.day, value: Number(d.plans) + Number(d.courses) })), DAYS);
  const max = Math.max(...points.map((p) => p.value), 0);
  const s = summary.data;
  const chart = (
    <View accessible accessibilityRole="image" accessibilityLabel={`Payments per day, at most ${money(max)} on one day`} style={{ flex: 1, justifyContent: 'flex-end', gap: 8, paddingBottom: beside ? 40 : 0, paddingHorizontal: beside ? 0 : spacing.lg }}>
      <View style={{ height: beside ? 270 : 180, flexDirection: 'row', alignItems: 'flex-end', gap: 4, borderBottomWidth: 2, borderBottomColor: inks.ink.soft }}>
        {points.map((p, i) => {
          const today = i === points.length - 1;
          const height = p.value > 0 ? Math.max(8, (p.value / max) * (beside ? 262 : 172)) : 3;
          return <Bar key={p.day} height={height} order={i} color={today ? colors.highlight : p.value > 0 ? inks.ink.hot : inks.ink.soft} />;
        })}
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="smallStrong" color={inks.ink.pale}>
          {new Date(`${points[0].day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
        </Txt>
        <Txt variant="smallStrong" color={inks.ink.pale}>
          Today
        </Txt>
      </Row>
    </View>
  );
  return (
    <Stage world={inks.ink} picture={chart} paddingTop={paddingTop} top={<HomeTop />}>
      <View>
        <StageTitle lines={1}>{s ? money(s.last30DaysRevenue) : '–'}</StageTitle>
        <Txt variant="h2" color={inks.ink.pale} style={{ marginTop: 8 }}>
          received in the last {DAYS} days
        </Txt>
      </View>
      <Txt color={inks.ink.pale} style={{ fontSize: 17, lineHeight: 25 }}>
        {s ? `${money(s.totalRevenue)} in total` : ''}
      </Txt>
      <Button title="See analytics" icon="stats-chart" variant="highlight" size="lg" onPress={() => router.push('/admin/analytics')} style={{ alignSelf: 'flex-start', paddingHorizontal: 30 }} />
    </Stage>
  );
}

/** One day on the stage of the admins; the days grow one after another. */
function Bar({ height, order, color }: { height: number; order: number; color: string }) {
  const reduced = useReducedMotion();
  const [grown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      grown.setValue(1);
      return;
    }
    const animation = Animated.timing(grown, { toValue: 1, duration: 420, delay: 120 + order * 22, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [grown, order, reduced]);
  return <Animated.View style={{ flex: 1, height: grown.interpolate({ inputRange: [0, 1], outputRange: [0, height] }), backgroundColor: color, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />;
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
    <HomeScroll refreshing={summary.isRefetching} onRefresh={refresh} world={inks.ink} stage={<Revenue />}>
      <Columns
        main={
          <>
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
                { icon: 'briefcase-outline', label: 'Placements', href: '/admin/placements', world: inks.cobalt },
                { icon: 'star-half-outline', label: 'Reviews', href: '/admin/reviews', world: inks.rust },
                { icon: 'chatbox-ellipses-outline', label: 'Feedback', href: '/teach/feedback', world: inks.rose },
                { icon: 'mail-outline', label: 'Inbox', href: '/admin/messages', world: inks.tomato },
                { icon: 'receipt-outline', label: 'Payments', href: '/admin/payments', world: inks.jade },
                { icon: 'sparkles-outline', label: 'AI assistant', href: '/assistant', world: inks.lagoon },
              ]}
            />
          </>
        }
      />
    </HomeScroll>
  );
}
