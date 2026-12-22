import { View } from 'react-native';

import { Badge, Card, EmptyState, ErrorState, ListRow, Loading, Screen, Txt } from '@/components/ui';
import { dateTime, money } from '@/lib/format';
import { useMyPayments } from '@/lib/queries';
import { spacing } from '@/theme';

export default function PaymentsScreen() {
  const payments = useMyPayments();
  if (payments.isLoading) return <Loading />;
  if (payments.isError) return <ErrorState error={payments.error} onRetry={() => payments.refetch()} />;
  const list = payments.data ?? [];
  return (
    <Screen refreshing={payments.isRefetching} onRefresh={() => payments.refetch()} contentStyle={{ maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      {list.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {list.map((p) => (
            <ListRow
              key={p.id}
              icon={p.planName ? 'diamond-outline' : 'book-outline'}
              tone={p.status === 'completed' ? 'success' : p.status === 'failed' ? 'danger' : 'neutral'}
              title={p.description}
              subtitle={dateTime(p.completedAt ?? p.createdAt)}
              chevron={false}
              right={
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Txt variant="bodyStrong">{money(p.amount, p.currency)}</Txt>
                  <Badge
                    label={p.status === 'completed' ? 'Paid' : p.status === 'failed' ? 'Cancelled' : 'Pending'}
                    tone={p.status === 'completed' ? 'success' : p.status === 'failed' ? 'danger' : 'neutral'}
                  />
                </View>
              }
            />
          ))}
        </Card>
      ) : (
        <EmptyState icon="receipt-outline" title="No payments yet" message="Course purchases and plans appear here." />
      )}
    </Screen>
  );
}
