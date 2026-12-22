import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { Button, Card, EmptyState, ErrorState, Loading, Row, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { markPaymentResultShown } from '@/lib/checkout';
import { dateTime, money } from '@/lib/format';
import { keys, usePayment } from '@/lib/queries';
import { spacing } from '@/theme';

/** Where the checkout page sends the user back to, in the apps (deep link) and on the web (redirect). */
export default function PaymentResultScreen() {
  const { paymentId = '' } = useLocalSearchParams<{ paymentId?: string; status?: string }>();
  const { refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const payment = usePayment(paymentId);
  const applied = useRef(false);

  useEffect(() => {
    if (paymentId) markPaymentResultShown(paymentId);
  }, [paymentId]);

  const p = payment.data;
  useEffect(() => {
    if (!p || p.status !== 'completed' || applied.current) return;
    applied.current = true;
    queryClient.invalidateQueries({ queryKey: keys.myPayments });
    if (p.planName) {
      // The plan is activated by an event; give it a moment, then reload the profile.
      setTimeout(() => refreshUser().catch(() => undefined), 1500);
    }
    if (p.courseId) {
      // Enrollment also happens through an event; enrolling here too is harmless (idempotent) and immediate.
      api
        .post('/api/enrollments', { courseId: p.courseId })
        .catch(() => undefined)
        .finally(() => {
          queryClient.invalidateQueries({ queryKey: keys.enrollment(p.courseId!) });
          queryClient.invalidateQueries({ queryKey: keys.enrollments });
          queryClient.invalidateQueries({ queryKey: keys.purchase(p.courseId!) });
        });
    }
  }, [p, queryClient, refreshUser]);

  if (!paymentId) return <EmptyState icon="help-circle-outline" title="No payment to show" action="Home" onAction={() => router.replace('/')} />;
  if (payment.isLoading) return <Loading label="Confirming your payment…" />;
  if (payment.isError || !p) return <ErrorState error={payment.error} onRetry={() => payment.refetch()} />;

  const done = p.status === 'completed';
  return (
    <Screen contentStyle={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <EmptyState
        icon={done ? 'checkmark-circle-outline' : p.status === 'failed' ? 'close-circle-outline' : 'hourglass-outline'}
        title={done ? 'Payment successful' : p.status === 'failed' ? 'Payment cancelled' : 'Payment not completed'}
        message={
          done
            ? p.planName
              ? `${p.planName} is active. Every premium course is now open to you.`
              : `You now own ${p.courseTitle ?? 'this course'}.`
            : "You haven't been charged."
        }
      />
      <Card style={{ gap: spacing.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt muted>Item</Txt>
          <Txt variant="bodyStrong" style={{ flexShrink: 1, textAlign: 'right' }}>
            {p.description}
          </Txt>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt muted>Amount</Txt>
          <Txt variant="bodyStrong">{money(p.amount, p.currency, true)}</Txt>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt muted>Date</Txt>
          <Txt>{dateTime(p.completedAt ?? p.createdAt)}</Txt>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt muted>Reference</Txt>
          <Txt variant="small" selectable>
            {p.providerPaymentId ?? p.id.slice(0, 8)}
          </Txt>
        </Row>
      </Card>
      <View style={{ gap: spacing.sm }}>
        {done && p.courseId ? <Button title="Start learning" icon="play" size="lg" onPress={() => router.replace(`/learn/${p.courseId}`)} /> : null}
        {done && p.planName ? <Button title="Explore premium courses" icon="compass-outline" size="lg" onPress={() => router.replace('/explore')} /> : null}
        {!done && p.courseId ? <Button title="Back to the course" onPress={() => router.replace(`/course/${p.courseId}`)} /> : null}
        {!done && p.planName ? <Button title="See plans" onPress={() => router.replace('/plans')} /> : null}
        <Button title="Home" variant="ghost" onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}
