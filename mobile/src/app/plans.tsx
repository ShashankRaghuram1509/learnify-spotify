import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Badge, Banner, Button, Card, ErrorState, Loading, Row, Screen, Txt } from '@/components/ui';
import { useUser } from '@/lib/auth';
import { checkout } from '@/lib/checkout';
import { useToast } from '@/lib/feedback';
import { date, money } from '@/lib/format';
import { usePlans } from '@/lib/queries';
import { spacing, useTheme } from '@/theme';

export default function PlansScreen() {
  const user = useUser();
  const plans = usePlans();
  const toast = useToast();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [buying, setBuying] = useState<string | null>(null);
  const sub = user.subscription;

  const buy = async (planName: string) => {
    setBuying(planName);
    try {
      const outcome = await checkout({ planName });
      if (outcome === 'dismissed') toast.show("Checkout closed. You haven't been charged.");
    } catch (error) {
      toast.error(error);
    } finally {
      setBuying(null);
    }
  };

  if (plans.isLoading) return <Loading />;
  if (plans.isError) return <ErrorState error={plans.error} onRetry={() => plans.refetch()} />;
  const wide = width >= 900;
  return (
    <Screen contentStyle={{ maxWidth: 1100, width: '100%', alignSelf: 'center' }}>
      <View style={{ gap: spacing.xs }}>
        <Txt variant="title">Learn without limits</Txt>
        <Txt muted>Every plan unlocks all premium courses for a year.</Txt>
      </View>
      {sub.active ? (
        <Banner tone="success" icon="diamond" title={`You're on ${sub.tier}`} message={`Active until ${date(sub.expiresAt)}. Buying another plan starts a new year from today.`} />
      ) : null}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg }}>
        {(plans.data ?? []).map((plan) => {
          const current = sub.active && sub.tier?.toLowerCase() === plan.name.toLowerCase();
          return (
            <Card
              key={plan.name}
              style={[{ flex: wide ? 1 : undefined, gap: spacing.md }, plan.popular && { borderColor: colors.primary, borderWidth: 2 }]}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt variant="h2">{plan.name}</Txt>
                {plan.popular ? <Badge label="Most popular" tone="success" icon="flame" /> : null}
                {current ? <Badge label="Current" tone="info" /> : null}
              </Row>
              <Row gap={4} style={{ alignItems: 'flex-end' }}>
                <Txt variant="display">{money(plan.price, plan.currency)}</Txt>
                <Txt muted style={{ marginBottom: 4 }}>
                  / year
                </Txt>
              </Row>
              <View style={{ gap: spacing.sm }}>
                {plan.features.map((feature) => (
                  <Row key={feature} gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
                    <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                    <Txt style={{ flex: 1 }}>{feature}</Txt>
                  </Row>
                ))}
              </View>
              <Button
                title={current ? 'Renew' : `Choose ${plan.name}`}
                variant={plan.popular ? 'primary' : 'outline'}
                loading={buying === plan.name}
                disabled={!!buying && buying !== plan.name}
                onPress={() => buy(plan.name)}
              />
            </Card>
          );
        })}
      </View>
      <Txt variant="small" muted center>
        Payments are processed securely by Razorpay. You’ll return to Learnify after paying.
      </Txt>
    </Screen>
  );
}
