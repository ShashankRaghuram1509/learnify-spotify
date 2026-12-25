import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Markdown } from '@/components/Markdown';
import { applicationStatus, employmentLabels, levelLabels } from '@/components/placements';
import { Avatar, Badge, Banner, Button, column, ErrorState, Loading, Row, Screen, SectionHeader, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { date, salary } from '@/lib/format';
import { useJob, useRefreshOnFocus } from '@/lib/queries';
import { spacing } from '@/theme';

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const job = useJob(id);
  useRefreshOnFocus(job.refetch);
  if (job.isLoading) return <Loading />;
  if (!job.data) return <ErrorState error={job.error} onRetry={() => job.refetch()} />;
  const j = job.data;
  const applied = !!j.myApplicationId && j.myStatus !== 'withdrawn';
  const pay = salary(j.salaryMin, j.salaryMax);
  return (
    <Screen
      contentStyle={column(820)}
      refreshing={job.isRefetching}
      onRefresh={() => job.refetch()}
      footer={
        role !== 'student' ? undefined : applied ? (
          <Button title="See your application" size="lg" variant="outline" onPress={() => router.push(`/placements/application/${j.myApplicationId}`)} />
        ) : (
          <Button title={j.open ? 'Apply' : 'Closed'} icon="paper-plane-outline" size="lg" disabled={!j.open} onPress={() => router.push(`/placements/apply/${j.id}`)} />
        )
      }
    >
      <Stack.Screen options={{ title: j.title }} />
      <Row gap={spacing.md}>
        <Avatar name={j.companyName} uri={j.companyLogoUrl} size={56} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="title">{j.title}</Txt>
          <Txt muted>{[j.companyName, j.location].filter(Boolean).join(' · ')}</Txt>
        </View>
      </Row>
      <Row gap={spacing.sm} wrap>
        <Badge label={employmentLabels[j.employmentType]} tone="info" />
        <Badge label={levelLabels[j.experienceLevel]} />
        {pay ? <Badge label={pay} tone="success" /> : null}
        {j.applyBy ? <Badge label={`Apply by ${date(j.applyBy)}`} tone="warning" /> : null}
      </Row>
      {applied && j.myStatus ? <Banner tone="info" icon="paper-plane-outline" title={`You applied: ${applicationStatus[j.myStatus].label.toLowerCase()}`} /> : null}
      {j.description ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="About the job" />
          <Markdown text={j.description} />
        </View>
      ) : null}
      {j.skills.length ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Skills" />
          <Row gap={6} wrap>
            {j.skills.map((s) => (
              <Badge key={s} label={s} />
            ))}
          </Row>
        </View>
      ) : null}
    </Screen>
  );
}
