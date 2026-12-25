import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';

import { Scene } from '@/components/art';
import { HighlightStroke } from '@/components/brand';
import { Button, column, ErrorState, Loading, Row, Screen, Txt } from '@/components/ui';
import { useUser } from '@/lib/auth';
import { checkout } from '@/lib/checkout';
import { useToast } from '@/lib/feedback';
import { date, money } from '@/lib/format';
import { useContentWidth } from '@/lib/layout';
import { usePlans } from '@/lib/queries';
import { fonts, inks, radius, spacing, useTheme } from '@/theme';

export default function PlansScreen() {
  const user = useUser();
  const plans = usePlans();
  const toast = useToast();
  const { colors } = useTheme();
  const wide = useContentWidth() >= 860;
  const [buying, setBuying] = useState<string | null>(null);
  const sub = user.subscription;

  const buy = async (planName: string) => {
    setBuying(planName);
    try {
      await checkout({ planName });
    } catch (error) {
      toast.error(error);
    } finally {
      setBuying(null);
    }
  };

  if (plans.isLoading) return <Loading />;
  if (!plans.data) return <ErrorState error={plans.error} onRetry={() => plans.refetch()} />;
  return (
    <Screen contentStyle={column(1080)}>
      <View style={{ gap: spacing.xs }}>
        <Txt variant="display" accessibilityRole="header">
          One plan, every course
        </Txt>
        <Txt muted>
          {sub.active
            ? `Your ${sub.tier} plan is active until ${date(sub.expiresAt)}. Buying another plan starts a new year from today.`
            : 'Each plan opens all premium courses for a whole year.'}
        </Txt>
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg }}>
        {plans.data.map((plan, n) => {
          const current = sub.active && sub.tier?.toLowerCase() === plan.name.toLowerCase();
          const world = [inks.lagoon, inks.plum, inks.tomato, inks.jade][n % 4];
          return (
            <View key={plan.name} style={{ flex: wide ? 1 : undefined, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: world.base }}>
              <View style={{ height: 118, overflow: 'hidden' }}>
                <Scene scene="tiles" world={world} seed={[4, 14, 22, 30][n % 4]} />
              </View>
              <View style={{ padding: 22, gap: spacing.lg, flexGrow: 1 }}>
                <View style={{ gap: 2 }}>
                  <Row style={{ justifyContent: 'space-between', minHeight: 30 }}>
                    <Txt variant="h2" color="#FFFFFF">
                      {plan.name}
                    </Txt>
                    {current || plan.popular ? (
                      <View style={{ paddingHorizontal: 9, paddingVertical: 3 }}>
                        {current ? <HighlightStroke /> : null}
                        <Txt variant="smallStrong" color={current ? colors.onHighlight : '#FFFFFF'}>
                          {current ? 'Your plan' : 'Most popular'}
                        </Txt>
                      </View>
                    ) : null}
                  </Row>
                  <Row gap={6} style={{ alignItems: 'baseline' }}>
                    <Txt color="#FFFFFF" style={{ fontFamily: fonts.display, fontSize: 54, lineHeight: 58, letterSpacing: -1.6 }}>
                      {money(plan.price, plan.currency)}
                    </Txt>
                    <Txt color={world.pale}>a year</Txt>
                  </Row>
                </View>
                <View style={{ gap: 10, flexGrow: 1 }}>
                  {plan.features.map((feature) => (
                    <Row key={feature} gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
                      <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                      <Txt color="#FFFFFF" style={{ flex: 1 }}>
                        {feature}
                      </Txt>
                    </Row>
                  ))}
                </View>
                <Button
                  title={current ? 'Renew for a year' : `Choose ${plan.name}`}
                  variant={plan.popular ? 'highlight' : 'onInk'}
                  size="lg"
                  loading={buying === plan.name}
                  disabled={!!buying && buying !== plan.name}
                  onPress={() => buy(plan.name)}
                />
              </View>
            </View>
          );
        })}
      </View>
      <Txt variant="small" muted center>
        You pay on Razorpay’s page and come back to Learnify afterwards.
      </Txt>
    </Screen>
  );
}
