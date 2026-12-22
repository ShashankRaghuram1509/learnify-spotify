import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Markdown } from '@/components/Markdown';
import { Avatar, Badge, Banner, Button, Card, ErrorState, Field, ListRow, Loading, Row, Screen, SectionHeader, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { openUrl } from '@/lib/files';
import { dateTime, plural } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { keys, useSubmission } from '@/lib/queries';
import type { ProctoringEventType, Submission, SubmissionDetail } from '@/lib/types';
import { spacing } from '@/theme';

const EVENT_LABELS: Record<ProctoringEventType, string> = {
  tab_switch: 'Switched tab',
  window_blur: 'Left the window',
  copy: 'Copied text',
  paste: 'Pasted text',
  fullscreen_exit: 'Left full screen',
  app_background: 'Left the app',
  screenshot: 'Took a screenshot',
};

export default function GradeSubmissionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useSubmission(id);
  if (detail.isLoading) return <Loading />;
  if (detail.isError || !detail.data) return <ErrorState error={detail.error} onRetry={() => detail.refetch()} />;
  return <GradeSubmission detail={detail.data} />;
}

function GradeSubmission({ detail }: { detail: SubmissionDetail }) {
  const { submission: s, assignment: a, events } = detail;
  const toast = useToast();
  const queryClient = useQueryClient();
  const [marks, setMarks] = useState(s.marksObtained != null ? String(s.marksObtained) : '');
  const [feedback, setFeedback] = useState(s.feedback ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const failed = a.proctoringEnabled && s.violationCount >= 10;

  const openFile = async () => {
    setOpening(true);
    try {
      const { url } = await api.get<{ url: string }>(`/api/submissions/${s.id}/file`);
      await openUrl(url);
    } catch (error) {
      toast.error(error);
    } finally {
      setOpening(false);
    }
  };

  const grade = async () => {
    const value = Number(marks);
    if (!marks.trim() || Number.isNaN(value) || value < 0 || value > s.totalMarks) {
      setErrors({ marksObtained: `Enter marks from 0 to ${s.totalMarks}` });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const saved = await api.put<Submission>(`/api/submissions/${s.id}/grade`, { marksObtained: value, feedback: feedback.trim() || null });
      queryClient.setQueryData(keys.submission(s.id), { ...detail, submission: saved });
      queryClient.invalidateQueries({ queryKey: keys.submissions(a.id) });
      queryClient.invalidateQueries({ queryKey: keys.teachingAssignments });
      toast.success(`Graded ${saved.marksObtained}/${saved.totalMarks}`);
      goBack(`/teach/submissions/${a.id}`);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      else toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: s.studentName ?? 'Submission' }} />
      <Screen
        contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}
        footer={
          s.status === 'in_progress' ? undefined : (
            <Button title={s.status === 'graded' ? 'Update grade' : 'Save grade'} icon="checkmark" size="lg" loading={busy} onPress={grade} />
          )
        }
      >
        <Row gap={spacing.md}>
          <Avatar name={s.studentName} size={48} />
          <View style={{ flex: 1 }}>
            <Txt variant="h3">{s.studentName ?? 'Student'}</Txt>
            <Txt variant="small" muted>
              {a.title}
              {s.attemptNumber > 1 ? ` · attempt ${s.attemptNumber}` : ''}
            </Txt>
          </View>
        </Row>
        <Row gap={spacing.sm} wrap>
          <Badge
            label={s.status === 'graded' ? 'Graded' : s.status === 'in_progress' ? 'In progress' : 'Waiting for grade'}
            tone={s.status === 'graded' ? 'success' : s.status === 'in_progress' ? 'info' : 'warning'}
          />
          {s.late ? <Badge label="Late" tone="danger" icon="time-outline" /> : null}
          {a.proctoringEnabled ? <Badge label={plural(s.violationCount, 'warning')} tone={failed ? 'danger' : s.violationCount ? 'warning' : 'neutral'} icon="eye-outline" /> : null}
        </Row>
        <Txt variant="small" muted>
          {s.startedAt && a.type === 'test' ? `Started ${dateTime(s.startedAt)} · ` : ''}
          {s.submittedAt ? `Submitted ${dateTime(s.submittedAt)}` : 'Not submitted yet'}
        </Txt>
        {failed ? (
          <Banner
            tone="danger"
            icon="alert-circle-outline"
            title="Failed by proctoring"
            message="This attempt reached 10 warnings, so it counts as failed. Grading it doesn't change that."
          />
        ) : null}

        <SectionHeader title="Answer" />
        <Card style={{ gap: spacing.md }}>
          {s.content ? <Markdown text={s.content} /> : <Txt muted>No written answer.</Txt>}
          {s.linkUrl ? <Button title="Open link" icon="link-outline" variant="outline" size="sm" onPress={() => openUrl(s.linkUrl!)} style={{ alignSelf: 'flex-start' }} /> : null}
          {s.hasFile ? (
            <Button title="Open uploaded file" icon="document-attach-outline" variant="outline" size="sm" loading={opening} onPress={openFile} style={{ alignSelf: 'flex-start' }} />
          ) : null}
        </Card>

        {a.proctoringEnabled && events.length ? (
          <>
            <SectionHeader title="Proctoring log" />
            <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
              {events.map((e, i) => (
                <ListRow
                  key={`${e.occurredAt}-${i}`}
                  icon="warning-outline"
                  tone="warning"
                  title={EVENT_LABELS[e.eventType] ?? e.eventType}
                  subtitle={[dateTime(e.occurredAt), e.details !== EVENT_LABELS[e.eventType] ? e.details : null].filter(Boolean).join(' · ')}
                />
              ))}
            </Card>
          </>
        ) : null}

        {s.status !== 'in_progress' ? (
          <>
            <SectionHeader title="Grade" />
            <Field
              label={`Marks (out of ${s.totalMarks})`}
              value={marks}
              onChangeText={setMarks}
              keyboardType="decimal-pad"
              error={errors.marksObtained}
              placeholder={String(s.totalMarks)}
            />
            <Field label="Feedback (optional)" value={feedback} onChangeText={setFeedback} multiline maxLength={5000} error={errors.feedback} />
            {a.type === 'test' ? (
              <Txt variant="small" muted>
                Tests graded above 75% add a 10% bonus to the student’s course progress.
              </Txt>
            ) : null}
          </>
        ) : (
          <Banner tone="info" icon="hourglass-outline" title="The student is still taking this test" message="You can grade it once it's submitted." />
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
