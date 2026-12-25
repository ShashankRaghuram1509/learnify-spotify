import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, Card, column, ErrorState, Field, Loading, ProgressBar, Row, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { pickAndUpload, type UploadedFile } from '@/lib/files';
import { type Errors, isWebLink, orNull, useSubmit } from '@/lib/forms';
import { useJob } from '@/lib/queries';
import type { JobApplication, PresignedUpload } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

const RESUME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export default function ApplyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { errors, busy, submit, toast } = useSubmit();
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [link, setLink] = useState('');
  const [letter, setLetter] = useState('');
  const [uploading, setUploading] = useState<number | null>(null);

  const attach = async () => {
    setUploading(0);
    try {
      const uploaded = await pickAndUpload((f) => api.post<PresignedUpload>('/api/placements/resume-upload', f), RESUME_TYPES, setUploading);
      if (uploaded) setFile(uploaded);
    } catch (error) {
      toast.error(error);
    } finally {
      setUploading(null);
    }
  };

  const send = () =>
    submit(
      () => {
        const e: Errors = {};
        if (!file && !link.trim()) e.resume = 'Attach your résumé or paste a link to it';
        if (link.trim() && !isWebLink(link)) e.resumeLink = 'Links must start with https://';
        return e;
      },
      async () => {
        const saved = await api.post<JobApplication>(`/api/placements/jobs/${id}/apply`, {
          resumeKey: file?.key ?? null,
          resumeLink: orNull(link),
          coverLetter: orNull(letter),
        });
        queryClient.invalidateQueries({ queryKey: ['placements'] });
        toast.success('Application sent');
        router.dismiss();
        router.push(`/placements/application/${saved.id}`);
      },
    );

  if (job.isLoading) return <Loading />;
  if (!job.data) return <ErrorState error={job.error} onRetry={() => job.refetch()} />;
  return (
    <Screen
      contentStyle={column(640)}
      footer={<Button title="Send application" icon="paper-plane-outline" size="lg" loading={busy} disabled={uploading !== null} onPress={send} />}
    >
      <Txt variant="h2">{job.data.title}</Txt>
      <Txt muted>{job.data.companyName}</Txt>
      <Card style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Résumé</Txt>
        <Txt muted={!file} numberOfLines={1}>
          {file ? file.name : 'PDF or Word file'}
        </Txt>
        <Row>
          <Button title={file ? 'Replace file' : 'Attach a file'} icon="cloud-upload-outline" variant="outline" size="sm" loading={uploading !== null} onPress={attach} />
        </Row>
        {uploading ? <ProgressBar value={uploading} /> : null}
        <Field value={link} onChangeText={setLink} placeholder="…or paste a link" autoCapitalize="none" keyboardType="url" error={errors.resumeLink} />
        {errors.resume && !file && !link.trim() ? <Txt variant="small" color={colors.danger}>{errors.resume}</Txt> : null}
      </Card>
      <Field
        label="Cover letter (optional)"
        value={letter}
        onChangeText={setLetter}
        multiline
        maxLength={5000}
        style={{ minHeight: 160 }}
        placeholder="Why are you a good fit?"
        error={errors.coverLetter}
      />
      <Txt variant="small" muted>
        The Learnify placement team and the instructors of your courses can see your application.
      </Txt>
    </Screen>
  );
}
