import { router } from 'expo-router';
import { View } from 'react-native';

import { paymentStatus } from '@/components/payment';

import { Badge, Card, EmptyState, ErrorState, ListRow, Loading, Screen, Txt } from '@/components/ui';
import { dateTime, money } from '@/lib/format';
import { useMyPayments } from '@/lib/queries';
import { spacing } from '@/theme';

export default function PaymentsScreen() {
  const payments = useMyPayments();
  if (payments.isLoading) return <Loading />;
  if (!payments.data) return <ErrorState error={payments.error} onRetry={() => payments.refetch()} />;
  const list = payments.data ?? [];
  return (
    <Screen refreshing={payments.isRefetching} onRefresh={() => payments.refetch()} contentStyle={{ maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      {list.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {list.map((p) => (
            <ListRow
              key={p.id}
              icon={p.planName ? 'diamond-outline' : 'book-outline'}
              tone={paymentStatus[p.status].tone}
              title={p.description}
              subtitle={dateTime(p.completedAt ?? p.createdAt)}
              onPress={() => router.push({ pathname: '/payment-result', params: { paymentId: p.id } })}
              right={
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Txt variant="bodyStrong">{money(p.amount, p.currency)}</Txt>
                  <Badge
                    label={paymentStatus[p.status].label}
                    tone={paymentStatus[p.status].tone}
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
