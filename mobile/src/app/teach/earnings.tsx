import { BarList } from '@/components/charts';
import { Card, column, EmptyState, ErrorState, Loading, Row, Screen, SectionHeader, StatTile, Txt } from '@/components/ui';
import { money, plural } from '@/lib/format';
import { useTeachingRevenue } from '@/lib/queries';
import { spacing } from '@/theme';

export default function EarningsScreen() {
  const revenue = useTeachingRevenue();
  if (revenue.isLoading) return <Loading />;
  if (!revenue.data) return <ErrorState error={revenue.error} onRetry={() => revenue.refetch()} />;
  const r = revenue.data;
  return (
    <Screen contentStyle={column(820)} refreshing={revenue.isRefetching} onRefresh={() => revenue.refetch()}>
      <Row gap={spacing.md} wrap>
        <StatTile label="Course sales" value={money(r.total, r.currency)} icon="cash-outline" />
        <StatTile label="Last 30 days" value={money(r.last30Days, r.currency)} icon="trending-up-outline" tone="info" />
      </Row>
      <SectionHeader title="By course" />
      {r.courses.length ? (
        <Card>
          <BarList
            items={r.courses.map((c) => ({
              key: c.courseId,
              label: c.courseTitle ?? 'Course',
              value: Number(c.revenue),
              text: money(c.revenue, r.currency),
              detail: `${plural(c.sales, 'sale')} · ${money(c.last30Days, r.currency)} in the last 30 days`,
            }))}
          />
        </Card>
      ) : (
        <EmptyState icon="cash-outline" title="No sales yet" message="Purchases of your premium courses appear here." />
      )}
      <Txt variant="small" muted>
        What students paid for single courses, before fees and after refunds. Students who come in through a plan are not counted here.
      </Txt>
    </Screen>
  );
}
