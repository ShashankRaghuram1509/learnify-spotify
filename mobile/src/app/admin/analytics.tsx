import { useState } from 'react';

import { BarList, ColumnChart, fillDays } from '@/components/charts';
import { Card, column, ErrorState, Loading, Row, Screen, SectionHeader, Segmented, StatTile, Txt } from '@/components/ui';
import { duration, money, plural, rating } from '@/lib/format';
import { useAssessmentStats, useCoursePlatformStats, useEnrollmentStats, usePaymentStats, useUserStats } from '@/lib/queries';
import { spacing } from '@/theme';

const PERIODS = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];

export default function AnalyticsScreen() {
  const [period, setPeriod] = useState('30');
  const days = Number(period);
  const users = useUserStats();
  const payments = usePaymentStats(days);
  const enrollments = useEnrollmentStats(days);
  const courses = useCoursePlatformStats();
  const assessments = useAssessmentStats();
  const all = [users, payments, enrollments, courses, assessments];
  const refresh = () => all.forEach((q) => q.refetch());

  const u = users.data;
  const p = payments.data;
  const e = enrollments.data;
  const c = courses.data;
  const a = assessments.data;
  const failed = all.find((q) => q.isError && !q.data);

  return (
    <Screen contentStyle={column(960)} refreshing={all.some((q) => q.isRefetching)} onRefresh={refresh}>
      <Segmented value={period} onChange={setPeriod} options={PERIODS} />
      {failed ? <ErrorState error={failed.error} onRetry={refresh} /> : null}

      <SectionHeader title="Money" />
      {payments.isLoading ? <Loading /> : null}
      {p ? (
        <>
          <ColumnChart
            title="Revenue"
            points={fillDays(p.perDay.map((d) => ({ day: d.day, value: Number(d.plans) + Number(d.courses) })), days)}
            format={(v) => money(v, p.currency)}
          />
          {p.plans.length ? (
            <Card style={{ gap: spacing.md }}>
              <Txt variant="bodyStrong">Plans sold, all time</Txt>
              <BarList items={p.plans.map((x) => ({ key: x.name ?? '', label: x.name ?? 'Plan', value: Number(x.revenue), text: money(x.revenue, p.currency), detail: plural(x.sales, 'sale') }))} />
            </Card>
          ) : null}
          {p.courses.length ? (
            <Card style={{ gap: spacing.md }}>
              <Txt variant="bodyStrong">Courses sold, all time</Txt>
              <BarList
                items={p.courses.map((x, i) => ({
                  key: `${i}-${x.name}`,
                  label: x.name ?? 'Course',
                  value: Number(x.revenue),
                  text: money(x.revenue, p.currency),
                  detail: plural(x.sales, 'sale'),
                }))}
              />
            </Card>
          ) : null}
        </>
      ) : null}

      <SectionHeader title="People" />
      {u ? (
        <>
          <Row gap={spacing.md} wrap>
            <StatTile label="Students" value={String(u.students)} icon="school-outline" tone="premium" />
            <StatTile label="Instructors" value={String(u.teachers)} icon="easel-outline" tone="info" />
            <StatTile label="Active plans" value={String(Object.values(u.activePlans).reduce((x, y) => x + y, 0))} icon="diamond-outline" />
          </Row>
          <ColumnChart title="New accounts" points={fillDays(u.signupsPerDay.map((d) => ({ day: d.day, value: d.signups })), 30)} />
        </>
      ) : null}

      <SectionHeader title="Learning" />
      {e ? (
        <>
          <Row gap={spacing.md} wrap>
            <StatTile label="Enrollments" value={String(e.enrollments)} icon="library-outline" />
            <StatTile label="Completed" value={String(e.completions)} icon="ribbon-outline" tone="premium" />
            <StatTile label="Avg. progress" value={`${Math.round(e.averageProgress)}%`} icon="trending-up-outline" tone="info" />
          </Row>
          <ColumnChart title="New enrollments" points={fillDays(e.perDay.map((d) => ({ day: d.day, value: d.enrollments })), days)} />
          {e.topCourses.length ? (
            <Card style={{ gap: spacing.md }}>
              <Txt variant="bodyStrong">Most popular courses</Txt>
              <BarList
                items={e.topCourses.map((x) => ({
                  key: x.courseId,
                  label: x.courseTitle ?? 'Course',
                  value: x.students,
                  text: plural(x.students, 'student'),
                  detail: `${x.completed} completed · ${Math.round(x.averageProgress)}% average progress`,
                }))}
              />
            </Card>
          ) : null}
          <Txt variant="small" muted>
            {duration(e.minutesWatched) || 'No'} of video watched in total
          </Txt>
        </>
      ) : null}
      {c ? (
        <Row gap={spacing.md} wrap>
          <StatTile label={`Courses (${c.published} published)`} value={String(c.courses)} icon="book-outline" />
          <StatTile label={plural(c.reviews, 'review')} value={c.reviews ? rating(c.averageRating) : '–'} icon="star-outline" tone="premium" />
        </Row>
      ) : null}
      {a ? (
        <Row gap={spacing.md} wrap>
          <StatTile label="Average grade" value={a.averagePercent == null ? '–' : `${Math.round(a.averagePercent)}%`} icon="school-outline" tone="info" />
          <StatTile label="Waiting for a grade" value={String(a.waitingForGrade)} icon="create-outline" tone={a.waitingForGrade ? 'warning' : 'success'} />
          <StatTile label="Locked out of a test" value={String(a.blockedStudents)} icon="lock-closed-outline" tone={a.blockedStudents ? 'danger' : 'success'} />
        </Row>
      ) : null}
    </Screen>
  );
}
