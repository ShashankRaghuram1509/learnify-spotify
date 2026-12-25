import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { openFetchedUrl, openUrl } from '@/lib/files';
import { date, salary } from '@/lib/format';
import type { ApplicationStatus, EmploymentType, ExperienceLevel, Job, JobApplication, Recommendation, Verdict } from '@/lib/types';
import { spacing } from '@/theme';

import { Avatar, Badge, Button, Card, Row, Stars, type Tone, Txt } from './ui';

export const employmentLabels: Record<EmploymentType, string> = {
  full_time: 'Full time',
  part_time: 'Part time',
  internship: 'Internship',
  contract: 'Contract',
};

export const levelLabels: Record<ExperienceLevel, string> = {
  entry: 'Entry level',
  mid: 'Mid level',
  senior: 'Senior',
};

export const applicationStatus: Record<ApplicationStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Under review', tone: 'info' },
  shortlisted: { label: 'Shortlisted', tone: 'premium' },
  selected: { label: 'Selected', tone: 'success' },
  rejected: { label: 'Not selected', tone: 'neutral' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
};

export const verdictLabels: Record<Verdict, { label: string; tone: Tone }> = {
  highly_recommended: { label: 'Highly recommended', tone: 'success' },
  recommended: { label: 'Recommended', tone: 'info' },
  not_recommended: { label: 'Not recommended', tone: 'warning' },
};

export function JobCard({ job, onPress, admin }: { job: Job; onPress: () => void; admin?: boolean }) {
  return (
    <Card onPress={onPress}>
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        <Avatar name={job.companyName} uri={job.companyLogoUrl} size={44} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="bodyStrong">{job.title}</Txt>
          <Txt variant="small" muted>
            {[job.companyName, job.location].filter(Boolean).join(' · ')}
          </Txt>
          <Row gap={6} wrap>
            <Badge label={employmentLabels[job.employmentType]} />
            <Badge label={levelLabels[job.experienceLevel]} />
            {!job.open ? <Badge label="Closed" tone="warning" /> : null}
            {job.myStatus ? <Badge label={applicationStatus[job.myStatus].label} tone={applicationStatus[job.myStatus].tone} /> : null}
            {admin && job.applications ? <Badge label={`${job.applications} applied`} tone="info" /> : null}
          </Row>
          <Txt variant="small" muted>
            {[salary(job.salaryMin, job.salaryMax), job.applyBy ? `apply by ${date(job.applyBy)}` : null].filter(Boolean).join(' · ')}
          </Txt>
        </View>
      </Row>
    </Card>
  );
}

export function ApplicationRow({ application: a, showStudent }: { application: JobApplication; showStudent?: boolean }) {
  const s = applicationStatus[a.status];
  return (
    <Card onPress={() => router.push(`/placements/application/${a.id}`)}>
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        <Avatar name={showStudent ? a.studentName : a.companyName} uri={showStudent ? null : a.companyLogoUrl} size={44} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="bodyStrong">{showStudent ? (a.studentName ?? 'Former user') : a.jobTitle}</Txt>
          <Txt variant="small" muted>
            {showStudent ? `${a.jobTitle} · ${a.companyName}` : a.companyName}
          </Txt>
          <Row gap={6} wrap>
            <Badge label={s.label} tone={s.tone} />
            {a.recommendations.length ? <Badge label={`${a.recommendations.length} recommendation${a.recommendations.length === 1 ? '' : 's'}`} /> : null}
          </Row>
          <Txt variant="small" muted>
            Applied {date(a.appliedAt)}
          </Txt>
        </View>
      </Row>
    </Card>
  );
}

export function ResumeButtons({ application: a }: { application: JobApplication }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const openFile = async () => {
    setBusy(true);
    try {
      await openFetchedUrl(() => api.get<{ url: string }>(`/api/placements/applications/${a.id}/resume`));
    } catch (error) {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };
  if (!a.hasResumeFile && !a.resumeLink) return null;
  return (
    <Row gap={spacing.sm} wrap>
      {a.hasResumeFile ? <Button title="Open résumé" icon="document-text-outline" variant="outline" size="sm" loading={busy} onPress={openFile} /> : null}
      {a.resumeLink ? (
        <Button title="Open résumé link" icon="link-outline" variant="outline" size="sm" onPress={() => openUrl(a.resumeLink!).catch(toast.error)} />
      ) : null}
    </Row>
  );
}

export function RecommendationCard({ recommendation: r }: { recommendation: Recommendation }) {
  const v = verdictLabels[r.verdict];
  const parts: [string, string | null][] = [
    ['Technical skills', r.technicalSkills],
    ['Working with others', r.softSkills],
    ['Strengths', r.strengths],
    ['Can improve', r.improvements],
  ];
  return (
    <Card style={{ gap: spacing.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="bodyStrong">{r.teacherName ?? 'Instructor'}</Txt>
        <Stars value={r.rating} />
      </Row>
      <Row>
        <Badge label={v.label} tone={v.tone} />
      </Row>
      {parts.map(([label, text]) =>
        text ? (
          <View key={label}>
            <Txt variant="smallStrong" muted>
              {label}
            </Txt>
            <Txt>{text}</Txt>
          </View>
        ) : null,
      )}
      <Txt variant="small" muted>
        {date(r.updatedAt)}
      </Txt>
    </Card>
  );
}
