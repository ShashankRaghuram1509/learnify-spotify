import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PagedList } from '@/components/PagedList';
import { ApplicationRow, employmentLabels, JobCard } from '@/components/placements';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  ChipScroller,
  column,
  EmptyState,
  ErrorState,
  Field,
  Loading,
  Row,
  Screen,
  SearchBox,
  Segmented,
  Stack,
  Txt,
  useSettled,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { useToast } from '@/lib/feedback';
import { openUrl } from '@/lib/files';
import { date, plural, salary } from '@/lib/format';
import { keys, useApplications, useExternalJobs, useJobs, usePartners, useRefreshOnFocus, useSavedJobs } from '@/lib/queries';
import type { ExternalJob, SavedJob } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

type Tab = 'jobs' | 'mine' | 'boards' | 'partners';

export default function PlacementsScreen() {
  const { colors } = useTheme();
  const user = useUser();
  const { role } = useAuth();
  const [tab, setTab] = useState<Tab>('jobs');
  const member = role !== 'student' || user.subscription.active;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }, column(820)]}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'jobs', label: 'Openings' },
            ...(role === 'student' ? [{ value: 'mine' as const, label: 'Applied' }] : []),
            { value: 'boards', label: 'Job boards' },
            { value: 'partners', label: 'Partners' },
          ]}
        />
      </View>
      {tab === 'partners' ? (
        <Partners />
      ) : !member ? (
        <EmptyState
          icon="briefcase-outline"
          title="Placement help comes with every plan"
          message="See openings at our partner companies, apply in the app and get recommendations from your instructors."
          action="See plans"
          onAction={() => router.push('/plans')}
        />
      ) : tab === 'jobs' ? (
        <Openings />
      ) : tab === 'mine' ? (
        <MyApplications />
      ) : (
        <JobBoards />
      )}
    </View>
  );
}

function Openings() {
  const [text, setText] = useState('');
  const [type, setType] = useState('');
  const jobs = useJobs(useSettled(text), type);
  return (
    <PagedList
      query={jobs}
      itemsOf={(p) => p.content}
      keyOf={(j) => j.id}
      header={
        <Stack gap={spacing.md}>
          <SearchBox value={text} onChangeText={setText} placeholder="Search title, company or skill" />
          <ChipScroller>
            <Chip label="All" selected={!type} onPress={() => setType('')} />
            {Object.entries(employmentLabels).map(([value, label]) => (
              <Chip key={value} label={label} selected={type === value} onPress={() => setType(value)} />
            ))}
          </ChipScroller>
        </Stack>
      }
      renderItem={(job) => <JobCard job={job} onPress={() => router.push(`/placements/job/${job.id}`)} />}
      empty={<EmptyState icon="briefcase-outline" title="No openings found" message={text || type ? 'Try another search.' : 'New openings appear here.'} />}
    />
  );
}

function MyApplications() {
  const applications = useApplications('me');
  useRefreshOnFocus(applications.refetch);
  if (applications.isLoading) return <Loading />;
  if (!applications.data) return <ErrorState error={applications.error} onRetry={() => applications.refetch()} />;
  return (
    <Screen contentStyle={column(820)} refreshing={applications.isRefetching} onRefresh={() => applications.refetch()}>
      {applications.data.length ? (
        applications.data.map((a) => <ApplicationRow key={a.id} application={a} />)
      ) : (
        <EmptyState icon="paper-plane-outline" title="No applications yet" message="Apply to an opening and follow it here." />
      )}
    </Screen>
  );
}

function JobBoards() {
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [search, setSearch] = useState({ q: '', location: '' });
  const jobs = useExternalJobs(search.q, search.location);
  const saved = useSavedJobs();
  const toast = useToast();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.savedJobs });
  const save = useMutation({
    mutationFn: (job: ExternalJob) =>
      api.post('/api/placements/saved', {
        source: job.source,
        externalId: job.id,
        title: job.title.slice(0, 300),
        company: job.company?.slice(0, 300) ?? null,
        location: job.location?.slice(0, 300) ?? null,
        url: job.url,
      }),
    onSuccess: refresh,
    onError: toast.error,
  });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/api/placements/saved/${id}`), onSuccess: refresh, onError: toast.error });
  const run = () => q.trim() && setSearch({ q: q.trim(), location: location.trim() });
  const off = jobs.data?.pages[0]?.configured === false;
  const savedOf = (job: ExternalJob) => saved.data?.find((s) => s.source === job.source && s.externalId === job.id);

  const form = (
    <Stack gap={spacing.md}>
      <Txt variant="small" muted>
        Search jobs across India on Adzuna and JSearch. You apply on their pages.
      </Txt>
      <Row gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
        <Field value={q} onChangeText={setQ} placeholder="Job or skill" maxLength={100} returnKeyType="search" onSubmitEditing={run} containerStyle={{ flex: 3 }} />
        <Field value={location} onChangeText={setLocation} placeholder="City" maxLength={100} returnKeyType="search" onSubmitEditing={run} containerStyle={{ flex: 2 }} />
      </Row>
      <Button title="Search" icon="search" onPress={run} disabled={!q.trim()} loading={jobs.isFetching && !jobs.isFetchingNextPage} />
      {off ? (
        <Banner tone="warning" icon="construct-outline" title="Job boards aren’t connected yet" message="An administrator has to add the Adzuna or JSearch keys on the server." />
      ) : null}
    </Stack>
  );

  if (!search.q || off) {
    return (
      <Screen contentStyle={column(820)}>
        {form}
        {saved.data?.length ? (
          <>
            <Txt variant="h3">Saved jobs</Txt>
            {saved.data.map((job) => (
              <BoardJob key={job.id} job={job} onRemove={() => remove.mutate(job.id)} />
            ))}
          </>
        ) : null}
      </Screen>
    );
  }
  return (
    <PagedList
      query={jobs}
      itemsOf={(p) => p.jobs}
      keyOf={(j) => `${j.source}-${j.id}`}
      header={form}
      renderItem={(job) => {
        const s = savedOf(job);
        return <BoardJob job={job} onSave={s ? undefined : () => save.mutate(job)} onRemove={s ? () => remove.mutate(s.id) : undefined} />;
      }}
      empty={<EmptyState icon="search-outline" title="Nothing found" message="Try other words or another city." />}
    />
  );
}

function BoardJob({ job, onSave, onRemove }: { job: ExternalJob | SavedJob; onSave?: () => void; onRemove?: () => void }) {
  const toast = useToast();
  const pay = 'salaryMin' in job ? salary(job.salaryMin, job.salaryMax) : null;
  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={{ gap: 2 }}>
        <Txt variant="bodyStrong">{job.title}</Txt>
        <Txt variant="small" muted>
          {[job.company, job.location, 'postedAt' in job && job.postedAt ? date(job.postedAt) : null].filter(Boolean).join(' · ')}
        </Txt>
        {pay ? <Txt variant="small">{pay}</Txt> : null}
      </View>
      <Row gap={spacing.sm} wrap>
        <Button title="Open" icon="open-outline" size="sm" variant="outline" onPress={() => openUrl(job.url).catch(toast.error)} />
        {onSave ? <Button title="Save" icon="bookmark-outline" size="sm" variant="ghost" onPress={onSave} /> : null}
        {onRemove ? <Button title={onSave === undefined && 'savedAt' in job ? 'Remove' : 'Saved'} icon="bookmark" size="sm" variant="ghost" onPress={onRemove} /> : null}
      </Row>
    </Card>
  );
}

function Partners() {
  const partners = usePartners();
  const toast = useToast();
  if (partners.isLoading) return <Loading />;
  if (!partners.data) return <ErrorState error={partners.error} onRetry={() => partners.refetch()} />;
  return (
    <Screen contentStyle={column(820)} refreshing={partners.isRefetching} onRefresh={() => partners.refetch()}>
      {partners.data.length ? (
        partners.data.map((c) => (
          <Card key={c.id} style={{ gap: spacing.sm }}>
            <Row gap={spacing.md}>
              <Avatar name={c.name} uri={c.logoUrl} size={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="bodyStrong">{c.name}</Txt>
                <Txt variant="small" muted>
                  {[c.industry, c.location].filter(Boolean).join(' · ')}
                </Txt>
              </View>
              {c.mouSignedOn ? <Badge label="Partner" tone="premium" icon="ribbon-outline" /> : null}
            </Row>
            {c.description ? <Txt>{c.description}</Txt> : null}
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="small" muted>
                {plural(c.openJobs, 'opening')}
              </Txt>
              {c.website ? <Button title="Website" icon="globe-outline" size="sm" variant="ghost" onPress={() => openUrl(c.website!).catch(toast.error)} /> : null}
            </Row>
          </Card>
        ))
      ) : (
        <EmptyState icon="business-outline" title="No partner companies yet" />
      )}
    </Screen>
  );
}
