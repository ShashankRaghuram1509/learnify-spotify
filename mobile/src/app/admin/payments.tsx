import { useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { Badge, Card, Chip, ChipScroller, EmptyState, ErrorState, Loading, Row, StatTile, Txt } from '@/components/ui';
import { dateTime, money } from '@/lib/format';
import { flatten, useAdminPayments, useAdminSummary } from '@/lib/queries';
import type { Payment, PaymentStatus } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

const FILTERS: { value: PaymentStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'completed', label: 'Paid' },
  { value: 'created', label: 'Pending' },
  { value: 'failed', label: 'Cancelled' },
];

export default function AdminPaymentsScreen() {
  const { colors } = useTheme();
  const [status, setStatus] = useState<PaymentStatus | 'all'>('all');
  const summary = useAdminSummary();
  const payments = useAdminPayments(status);
  const list = flatten(payments.data?.pages);
  const total = payments.data?.pages[0]?.totalElements ?? 0;

  const header = (
    <View style={{ gap: spacing.lg, paddingBottom: spacing.md }}>
      <Row gap={spacing.md} wrap>
        <StatTile label="Total revenue" value={money(summary.data?.totalRevenue ?? 0)} icon="cash-outline" />
        <StatTile label="Last 30 days" value={money(summary.data?.last30DaysRevenue ?? 0)} icon="trending-up-outline" tone="info" />
        <StatTile label="Paid orders" value={String(summary.data?.completedPayments ?? 0)} icon="checkmark-done-outline" tone="premium" />
      </Row>
      <ChipScroller>
        {FILTERS.map((f) => (
          <Chip key={f.value} label={f.label} selected={status === f.value} onPress={() => setStatus(f.value)} />
        ))}
      </ChipScroller>
      <Txt variant="small" muted>
        {total} payment{total === 1 ? '' : 's'}
      </Txt>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ padding: spacing.lg, maxWidth: 900, width: '100%', alignSelf: 'center' }}
        renderItem={({ item }) => (
          <Card padded={false}>
            <PaymentRow payment={item} />
          </Card>
        )}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        onEndReached={() => payments.hasNextPage && !payments.isFetchingNextPage && payments.fetchNextPage()}
        onEndReachedThreshold={0.5}
        refreshing={payments.isRefetching && !payments.isFetchingNextPage}
        onRefresh={() => {
          payments.refetch();
          summary.refetch();
        }}
        ListEmptyComponent={
          payments.isLoading ? (
            <Loading />
          ) : payments.isError ? (
            <ErrorState error={payments.error} onRetry={() => payments.refetch()} />
          ) : (
            <EmptyState icon="receipt-outline" title="No payments" />
          )
        }
        ListFooterComponent={payments.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} color={colors.primary} /> : undefined}
      />
    </View>
  );
}

function PaymentRow({ payment: p }: { payment: Payment }) {
  return (
    <Row gap={spacing.md} style={{ padding: spacing.lg, alignItems: 'flex-start' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="bodyStrong" numberOfLines={2}>
          {p.description}
        </Txt>
        <Txt variant="small" muted numberOfLines={1}>
          {p.userName ?? 'Unknown'}
          {p.userEmail ? ` · ${p.userEmail}` : ''}
        </Txt>
        <Txt variant="small" muted>
          {dateTime(p.completedAt ?? p.createdAt)} · {p.provider}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Txt variant="bodyStrong">{money(p.amount, p.currency)}</Txt>
        <Badge
          label={p.status === 'completed' ? 'Paid' : p.status === 'failed' ? 'Cancelled' : 'Pending'}
          tone={p.status === 'completed' ? 'success' : p.status === 'failed' ? 'danger' : 'neutral'}
        />
      </View>
    </Row>
  );
}
