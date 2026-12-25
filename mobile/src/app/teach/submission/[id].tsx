import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Markdown } from '@/components/Markdown';
import { Avatar, Badge, Banner, Button, Card, column, ErrorState, Field, FieldError, ListRow, Loading, Row, Screen, SectionHeader, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { openFetchedUrl, openUrl } from '@/lib/files';
import { dateTime, plural } from '@/lib/format';
import { useContentWidth } from '@/lib/layout';
import { goBack } from '@/lib/navigation';
import { keys, useSubmission } from '@/lib/queries';
import type { ProctoringEventType, Submission, SubmissionDetail } from '@/lib/types';
import { fonts, spacing, useTheme } from '@/theme';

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
  if (!detail.data) return <ErrorState error={detail.error} onRetry={() => detail.refetch()} />;
  return <GradeSubmission detail={detail.data} />;
}

function GradeSubmission({ detail }: { detail: SubmissionDetail }) {
  const { submission: s, assignment: a, events } = detail;
  const toast = useToast();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const wide = useContentWidth() >= 860;
  const [marks, setMarks] = useState(s.marksObtained != null ? String(s.marksObtained) : '');
  const [feedback, setFeedback] = useState(s.feedback ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const failed = a.proctoringEnabled && s.violationCount >= 10;

  const openFile = async () => {
    setOpening(true);
    try {
      await openFetchedUrl(() => api.get<{ url: string }>(`/api/submissions/${s.id}/file`));
    } catch (error) {
      toast.error(error);
    } finally {
      setOpening(false);
    }
  };

  const grade = async () => {
    const value = Number(marks);
    if (!marks.trim() || !Number.isInteger(value) || value < 0 || value > s.totalMarks) {
      setErrors({ marksObtained: `Enter whole marks from 0 to ${s.totalMarks}` });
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
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  const save =
    s.status === 'in_progress' ? undefined : (
      <Button title={s.status === 'graded' ? 'Save the new grade' : 'Save the grade'} icon="checkmark" size="lg" loading={busy} onPress={grade} />
    );

  const answer = (
    <>
      <Row gap={spacing.md}>
        <Avatar name={s.studentName} size={52} />
        <View style={{ flex: 1 }}>
          <Txt variant="h2" accessibilityRole="header">
            {s.studentName ?? 'Student'}
          </Txt>
          <Txt variant="small" muted>
            {a.title}
            {s.attemptNumber > 1 ? `, attempt ${s.attemptNumber}` : ''}
          </Txt>
        </View>
      </Row>
      <Row gap={spacing.sm} wrap>
        {s.late ? <Badge label="Late" tone="danger" icon="time-outline" /> : null}
        {a.proctoringEnabled ? <Badge label={plural(s.violationCount, 'warning')} tone={failed ? 'danger' : s.violationCount ? 'warning' : 'neutral'} icon="eye-outline" /> : null}
        <Txt variant="small" muted>
          {s.startedAt && a.type === 'test' ? `Started ${dateTime(s.startedAt)}, ` : ''}
          {s.submittedAt ? `handed in ${dateTime(s.submittedAt)}` : 'not handed in yet'}
        </Txt>
      </Row>
      {failed ? (
        <Banner
          tone="danger"
          icon="alert-circle-outline"
          title="This attempt failed because of its warnings"
          message="It reached 10 warnings. Grading it doesn't change that."
        />
      ) : null}
      <Card style={{ gap: spacing.md, padding: wide ? spacing.xl : spacing.lg }}>
        {s.content ? <Markdown text={s.content} /> : <Txt muted>No written answer.</Txt>}
        {s.linkUrl ? <Button title="Open the link" icon="link-outline" variant="outline" size="sm" onPress={() => openUrl(s.linkUrl!)} style={{ alignSelf: 'flex-start' }} /> : null}
        {s.hasFile ? (
          <Button title="Open the file" icon="document-attach-outline" variant="outline" size="sm" loading={opening} onPress={openFile} style={{ alignSelf: 'flex-start' }} />
        ) : null}
      </Card>
      {a.proctoringEnabled && events.length ? (
        <>
          <SectionHeader title="What happened during the test" />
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
    </>
  );

  // The marks are written with the red pen, as they appear on the student's side.
  const grading =
    s.status === 'in_progress' ? (
      <Banner tone="info" icon="hourglass-outline" title="The student is still taking this test" message="You can grade it as soon as it is handed in." />
    ) : (
      <Card style={{ gap: spacing.lg }}>
        <View style={{ gap: 6 }}>
          <Txt variant="h3">Marks</Txt>
          <Row gap={spacing.md}>
            <Field
              value={marks}
              onChangeText={setMarks}
              keyboardType="number-pad"
              accessibilityLabel={`Marks out of ${s.totalMarks}`}
              maxLength={5}
              containerStyle={{ width: 116 }}
              style={{ fontFamily: fonts.pen, fontSize: 32, lineHeight: 44, minHeight: 64, textAlign: 'center', color: colors.danger }}
            />
            <Txt style={{ fontFamily: fonts.pen, fontSize: 32, lineHeight: 46, color: colors.danger }}>/ {s.totalMarks}</Txt>
          </Row>
          {errors.marksObtained ? <FieldError text={errors.marksObtained} /> : null}
        </View>
        <Field label="Comment for the student (optional)" value={feedback} onChangeText={setFeedback} multiline maxLength={5000} error={errors.feedback} />
        {a.type === 'test' ? (
          <Txt variant="small" muted>
            More than 75% of the marks add 10% to the student’s progress in the course.
          </Txt>
        ) : null}
        {wide ? save : null}
      </Card>
    );

  return (
    <Screen contentStyle={column(wide ? 1100 : 820)} footer={wide ? undefined : save}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: spacing.xl, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.7, gap: spacing.lg, minWidth: 0 }}>{answer}</View>
          <View style={{ flex: 1, minWidth: 300 }}>{grading}</View>
        </View>
      ) : (
        <>
          {answer}
          {grading}
        </>
      )}
    </Screen>
  );
}
