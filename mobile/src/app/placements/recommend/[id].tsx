import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { verdictLabels } from '@/components/placements';
import { Button, Chip, column, ErrorState, Field, Loading, Row, Screen, Stars, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import { type Errors, orNull, useSubmit } from '@/lib/forms';
import { goBack } from '@/lib/navigation';
import { useApplication } from '@/lib/queries';
import type { JobApplication, Verdict } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

export default function RecommendScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const application = useApplication(id);
  if (application.isLoading) return <Loading />;
  if (!application.data) return <ErrorState error={application.error} onRetry={() => application.refetch()} />;
  return <RecommendForm application={application.data} />;
}

function RecommendForm({ application: a }: { application: JobApplication }) {
  const user = useUser();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { errors, busy, submit, toast } = useSubmit();
  const existing = a.recommendations.find((r) => r.teacherId === user.id);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [verdict, setVerdict] = useState<Verdict | null>(existing?.verdict ?? null);
  const [form, setForm] = useState({
    technicalSkills: existing?.technicalSkills ?? '',
    softSkills: existing?.softSkills ?? '',
    strengths: existing?.strengths ?? '',
    improvements: existing?.improvements ?? '',
  });
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = () =>
    submit(
      () => {
        const e: Errors = {};
        if (!rating) e.rating = 'Choose a rating';
        if (!verdict) e.verdict = 'Choose one';
        return e;
      },
      async () => {
        await api.put(`/api/placements/applications/${a.id}/recommendation`, {
          rating,
          verdict,
          technicalSkills: orNull(form.technicalSkills),
          softSkills: orNull(form.softSkills),
          strengths: orNull(form.strengths),
          improvements: orNull(form.improvements),
        });
        queryClient.invalidateQueries({ queryKey: ['placements'] });
        toast.success('Recommendation saved');
        goBack(`/placements/application/${a.id}`);
      },
    );

  return (
    <Screen contentStyle={column(640)} footer={<Button title="Save recommendation" size="lg" loading={busy} onPress={save} />}>
      <View>
        <Txt variant="h2">{a.studentName ?? 'Student'}</Txt>
        <Txt muted>
          {a.jobTitle} · {a.companyName}
        </Txt>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Rating</Txt>
        <Stars value={rating} onChange={setRating} size={32} />
        {errors.rating && !rating ? <Txt variant="small" color={colors.danger}>{errors.rating}</Txt> : null}
      </View>
      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Would you recommend them?</Txt>
        <Row gap={spacing.sm} wrap>
          {(Object.keys(verdictLabels) as Verdict[]).map((v) => (
            <Chip key={v} label={verdictLabels[v].label} selected={verdict === v} onPress={() => setVerdict(v)} />
          ))}
        </Row>
        {errors.verdict && !verdict ? <Txt variant="small" color={colors.danger}>{errors.verdict}</Txt> : null}
      </View>
      <Field label="Technical skills" value={form.technicalSkills} onChangeText={set('technicalSkills')} multiline maxLength={2000} />
      <Field label="Working with others" value={form.softSkills} onChangeText={set('softSkills')} multiline maxLength={2000} />
      <Field label="Strengths" value={form.strengths} onChangeText={set('strengths')} multiline maxLength={2000} />
      <Field label="Can improve" value={form.improvements} onChangeText={set('improvements')} multiline maxLength={2000} />
      <Txt variant="small" muted>
        The student and the placement team can read this.
      </Txt>
    </Screen>
  );
}
