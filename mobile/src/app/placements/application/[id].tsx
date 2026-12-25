import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { applicationStatus, RecommendationCard, ResumeButtons } from '@/components/placements';
import { Avatar, Badge, Banner, Button, Card, Chip, column, ErrorState, Field, Loading, Row, Screen, SectionHeader, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { confirm, useToast } from '@/lib/feedback';
import { downloadApiFile } from '@/lib/files';
import { date } from '@/lib/format';
import { orNull } from '@/lib/forms';
import { keys, useApplication, useRefreshOnFocus } from '@/lib/queries';
import type { ApplicationStatus, JobApplication } from '@/lib/types';
import { spacing } from '@/theme';

/** One application, as its student, the student's instructors and the admins see it. */
export default function ApplicationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useUser();
  const { role } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const application = useApplication(id);
  useRefreshOnFocus(application.refetch);
  const [downloading, setDownloading] = useState(false);

  const withdraw = useMutation({
    mutationFn: () => api.post(`/api/placements/applications/${id}/withdraw`),
    onSuccess: () => {
      toast.success('Application withdrawn');
      queryClient.invalidateQueries({ queryKey: ['placements'] });
    },
    onError: toast.error,
  });

  if (application.isLoading) return <Loading />;
  if (!application.data) return <ErrorState error={application.error} onRetry={() => application.refetch()} />;
  const a = application.data;
  const mine = a.studentId === user.id;
  const status = applicationStatus[a.status];
  const own = a.recommendations.find((r) => r.teacherId === user.id);

  const letter = async () => {
    setDownloading(true);
    try {
      await downloadApiFile(`/api/placements/applications/${a.id}/letter`, `Learnify-placement-${a.companyName.replace(/[^\w-]+/g, '-')}.pdf`, 'application/pdf');
    } catch (error) {
      toast.error(error);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Screen contentStyle={column(820)} refreshing={application.isRefetching} onRefresh={() => application.refetch()}>
      <Stack.Screen options={{ title: mine ? 'Your application' : (a.studentName ?? 'Application') }} />
      <Row gap={spacing.md}>
        <Avatar name={a.companyName} uri={a.companyLogoUrl} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="h2">{a.jobTitle}</Txt>
          <Txt muted>{a.companyName}</Txt>
        </View>
      </Row>
      <Row gap={spacing.sm} wrap>
        <Badge label={status.label} tone={status.tone} />
        <Txt variant="small" muted>
          Applied {date(a.appliedAt)}
          {a.decidedAt ? ` · decided ${date(a.decidedAt)}` : ''}
        </Txt>
      </Row>
      {!mine ? (
        <Txt variant="small" muted>
          {[a.studentName, a.studentEmail].filter(Boolean).join(' · ')}
        </Txt>
      ) : null}
      {a.response ? <Banner tone={a.status === 'rejected' ? 'info' : 'success'} icon="chatbox-ellipses-outline" title="Answer from the placement team" message={a.response} /> : null}
      <Row gap={spacing.sm} wrap>
        <ResumeButtons application={a} />
        {a.letterAvailable && (mine || role === 'admin') ? (
          <Button title="Download letter" icon="download-outline" size="sm" loading={downloading} onPress={letter} />
        ) : null}
      </Row>
      {a.coverLetter ? (
        <>
          <SectionHeader title="Cover letter" />
          <Card>
            <Txt selectable>{a.coverLetter}</Txt>
          </Card>
        </>
      ) : null}

      <SectionHeader title="Recommendations" />
      {a.recommendations.length ? (
        a.recommendations.map((r) => <RecommendationCard key={r.id} recommendation={r} />)
      ) : (
        <Txt muted>{mine ? 'Your instructors can add a recommendation while the application is open.' : 'None yet.'}</Txt>
      )}
      {role === 'teacher' && !mine && a.status !== 'withdrawn' ? (
        <Button
          title={own ? 'Edit your recommendation' : 'Write a recommendation'}
          icon="create-outline"
          onPress={() => router.push(`/placements/recommend/${a.id}`)}
        />
      ) : null}

      {role === 'admin' && a.status !== 'withdrawn' ? <Decision key={`${a.status}-${a.decidedAt}`} application={a} /> : null}
      {mine && (a.status === 'pending' || a.status === 'shortlisted') ? (
        <Button
          title="Withdraw application"
          variant="danger"
          loading={withdraw.isPending}
          onPress={async () => {
            if (await confirm('Withdraw this application?', 'You can apply again while the opening is open.', 'Withdraw', true)) withdraw.mutate();
          }}
        />
      ) : null}
    </Screen>
  );
}

const DECISIONS: ApplicationStatus[] = ['pending', 'shortlisted', 'selected', 'rejected'];

function Decision({ application: a }: { application: JobApplication }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(a.status);
  const [response, setResponse] = useState(a.response ?? '');
  const save = useMutation({
    mutationFn: () => api.put<JobApplication>(`/api/admin/placements/applications/${a.id}/status`, { status, response: orNull(response) }),
    onSuccess: (saved) => {
      toast.success('Saved. The student has been told.');
      queryClient.setQueryData(keys.application(a.id), saved);
      queryClient.invalidateQueries({ queryKey: ['placements'] });
    },
    onError: toast.error,
  });
  return (
    <Card style={{ gap: spacing.md }}>
      <Txt variant="h3">Decision</Txt>
      <Row gap={spacing.sm} wrap>
        {DECISIONS.map((d) => (
          <Chip key={d} label={applicationStatus[d].label} selected={status === d} onPress={() => setStatus(d)} />
        ))}
      </Row>
      <Field label="Message to the student (optional)" value={response} onChangeText={setResponse} multiline maxLength={5000} />
      <Button title="Save decision" loading={save.isPending} disabled={status === a.status && response === (a.response ?? '')} onPress={() => save.mutate()} />
    </Card>
  );
}
