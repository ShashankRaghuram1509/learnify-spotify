import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PagedList } from '@/components/PagedList';
import { ApplicationRow, applicationStatus, JobCard } from '@/components/placements';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  ChipScroller,
  column,
  EmptyState,
  ErrorState,
  Loading,
  Row,
  Screen,
  SearchBox,
  Segmented,
  Stack,
  StatTile,
  Txt,
  useSettled,
} from '@/components/ui';
import { date, plural } from '@/lib/format';
import { useAdminApplications, useAdminCompanies, useAdminJobs, usePlacementStats, useRefreshOnFocus } from '@/lib/queries';
import type { ApplicationStatus } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

type Tab = 'applications' | 'jobs' | 'companies';

export default function AdminPlacementsScreen() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>('applications');
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }, column(820)]}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'applications', label: 'Applications' },
            { value: 'jobs', label: 'Openings' },
            { value: 'companies', label: 'Companies' },
          ]}
        />
      </View>
      {tab === 'applications' ? <Applications /> : tab === 'jobs' ? <Jobs /> : <Companies />}
    </View>
  );
}

function Applications() {
  const [status, setStatus] = useState<ApplicationStatus | 'all'>('pending');
  const stats = usePlacementStats();
  const applications = useAdminApplications(status, '');
  useRefreshOnFocus(applications.refetch);
  const s = stats.data;
  return (
    <PagedList
      query={applications}
      itemsOf={(p) => p.content}
      keyOf={(a) => a.id}
      header={
        <Stack gap={spacing.md}>
          <Row gap={spacing.md} wrap>
            <StatTile label="Open jobs" value={String(s?.openJobs ?? '–')} icon="briefcase-outline" />
            <StatTile label="To review" value={String(s?.pending ?? '–')} icon="hourglass-outline" tone={s?.pending ? 'warning' : 'success'} />
            <StatTile label="Selected" value={String(s?.selected ?? '–')} icon="trophy-outline" tone="premium" />
          </Row>
          <ChipScroller>
            <Chip label="All" selected={status === 'all'} onPress={() => setStatus('all')} />
            {(Object.keys(applicationStatus) as ApplicationStatus[]).map((v) => (
              <Chip key={v} label={applicationStatus[v].label} selected={status === v} onPress={() => setStatus(v)} />
            ))}
          </ChipScroller>
        </Stack>
      }
      renderItem={(a) => <ApplicationRow application={a} showStudent />}
      empty={<EmptyState icon="file-tray-outline" title="No applications here" />}
    />
  );
}

function Jobs() {
  const [text, setText] = useState('');
  const jobs = useAdminJobs(useSettled(text));
  useRefreshOnFocus(jobs.refetch);
  return (
    <PagedList
      query={jobs}
      itemsOf={(p) => p.content}
      keyOf={(j) => j.id}
      header={
        <Stack gap={spacing.md}>
          <Button title="New opening" icon="add" onPress={() => router.push('/admin/job-form')} />
          <SearchBox value={text} onChangeText={setText} placeholder="Search openings" />
        </Stack>
      }
      renderItem={(j) => <JobCard job={j} admin onPress={() => router.push({ pathname: '/admin/job-form', params: { id: j.id } })} />}
      empty={<EmptyState icon="briefcase-outline" title="No openings" message="Add a company first, then its openings." />}
    />
  );
}

function Companies() {
  const companies = useAdminCompanies();
  useRefreshOnFocus(companies.refetch);
  if (companies.isLoading) return <Loading />;
  if (!companies.data) return <ErrorState error={companies.error} onRetry={() => companies.refetch()} />;
  return (
    <Screen contentStyle={column(820)} refreshing={companies.isRefetching} onRefresh={() => companies.refetch()}>
      <Button title="New company" icon="add" onPress={() => router.push('/admin/company-form')} />
      {companies.data.map((c) => (
        <Card key={c.id} onPress={() => router.push({ pathname: '/admin/company-form', params: { id: c.id } })}>
          <Row gap={spacing.md}>
            <Avatar name={c.name} uri={c.logoUrl} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong">{c.name}</Txt>
              <Txt variant="small" muted>
                {[c.industry, c.location, plural(c.openJobs, 'opening')].filter(Boolean).join(' · ')}
              </Txt>
            </View>
            {c.mouSignedOn ? <Badge label={`MOU ${date(c.mouSignedOn)}`} tone="premium" /> : null}
          </Row>
        </Card>
      ))}
      {!companies.data.length ? <EmptyState icon="business-outline" title="No companies yet" /> : null}
    </Screen>
  );
}
