import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, Txt } from '@/components/ui';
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
  const [enrolling, setEnrolling] = useState(true);

  useEffect(() => {
    if (paymentId) markPaymentResultShown(paymentId);
  }, [paymentId]);

  const p = payment.data;
  useEffect(() => {
    if (!p || p.status !== 'completed' || applied.current) return;
    applied.current = true;
    queryClient.invalidateQueries({ queryKey: keys.myPayments });
    if (p.planName) {
      // The plan is activated by an event a moment later, so look until it is there.
      const look = async (triesLeft: number) => {
        const user = await refreshUser().catch(() => null);
        const active = user?.subscription.active && user.subscription.tier?.toLowerCase() === p.planName?.toLowerCase();
        if (!active && triesLeft > 0) setTimeout(() => look(triesLeft - 1), 2000);
      };
      look(10);
    }
    if (p.courseId) {
      // Enrollment also happens through an event; enrolling here too is harmless (idempotent) and immediate.
      api
        .post('/api/enrollments', { courseId: p.courseId })
        .catch(() => undefined)
        .finally(() => {
          setEnrolling(false);
          queryClient.invalidateQueries({ queryKey: keys.enrollment(p.courseId!) });
          queryClient.invalidateQueries({ queryKey: keys.content(p.courseId!) });
          queryClient.invalidateQueries({ queryKey: keys.enrollments });
          queryClient.invalidateQueries({ queryKey: keys.purchase(p.courseId!) });
        });
    }
  }, [p, queryClient, refreshUser]);

  if (!paymentId) return <EmptyState icon="help-circle-outline" title="No payment to show" action="Home" onAction={() => router.replace('/')} />;
  if (payment.isLoading) return <Loading label="Confirming your payment…" />;
  if (!p) return <ErrorState error={payment.error} onRetry={() => payment.refetch()} />;

  const done = p.status === 'completed';
  const view = {
    completed: {
      icon: 'checkmark-circle-outline' as const,
      title: 'Payment successful',
      message: p.planName ? `${p.planName} is active. Every premium course is now open to you.` : `You now own ${p.courseTitle ?? 'this course'}.`,
    },
    created: {
      icon: 'hourglass-outline' as const,
      title: 'Not confirmed yet',
      message:
        'We have not received this payment. If you did pay, your bank can take a few minutes; this page checks by itself, and access opens as soon as the payment arrives.',
    },
    failed: {
      icon: 'close-circle-outline' as const,
      title: 'Payment not completed',
      message: 'The payment was cancelled or declined. If your bank took the money, it returns it automatically.',
    },
    refunded: { icon: 'arrow-undo-circle-outline' as const, title: 'Payment refunded', message: 'The money goes back to the account you paid from.' },
  }[p.status];
  return (
    <Screen contentStyle={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <EmptyState icon={view.icon} title={view.title} message={view.message} />
      {p.duplicate ? (
        <Banner tone="warning" icon="copy-outline" title="You had already paid for this" message="An administrator will refund this second payment." />
      ) : null}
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
        {done && p.courseId ? <Button title="Start learning" icon="play" size="lg" loading={enrolling} onPress={() => router.replace(`/learn/${p.courseId}`)} /> : null}
        {done && p.planName ? <Button title="Explore premium courses" icon="compass-outline" size="lg" onPress={() => router.replace('/explore')} /> : null}
        {p.status === 'created' ? <Button title="Check again" icon="refresh" loading={payment.isFetching} onPress={() => payment.refetch()} /> : null}
        {!done && p.courseId ? <Button title="Back to the course" variant="outline" onPress={() => router.replace(`/course/${p.courseId}`)} /> : null}
        {!done && p.planName ? <Button title="See plans" variant="outline" onPress={() => router.replace('/plans')} /> : null}
        <Button title="Home" variant="ghost" onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}
