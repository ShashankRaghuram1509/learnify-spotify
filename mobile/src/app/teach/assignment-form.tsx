import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button, Card, Chip, ErrorState, Field, Loading, Row, Screen, Segmented, SwitchRow, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { confirm, useToast } from '@/lib/feedback';
import { pickAndUpload } from '@/lib/files';
import { parseLocalDateTime, toLocalDateTimeInput } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { keys, useAssignment, useTeaching } from '@/lib/queries';
import type { Assignment, AssignmentInput, AssignmentType, PresignedUpload } from '@/lib/types';
import { spacing } from '@/theme';

interface Form {
  courseId: string;
  type: AssignmentType;
  title: string;
  description: string;
  due: string;
  totalMarks: string;
  durationMinutes: string;
  maxAttempts: string;
  attachmentLink: string;
  allowLateSubmission: boolean;
  proctoringEnabled: boolean;
  published: boolean;
}

function toForm(a: Assignment | undefined, courseId: string | undefined): Form {
  if (!a) {
    return {
      courseId: courseId ?? '',
      type: 'assignment',
      title: '',
      description: '',
      due: '',
      totalMarks: '100',
      durationMinutes: '30',
      maxAttempts: '3',
      attachmentLink: '',
      allowLateSubmission: false,
      proctoringEnabled: true,
      published: true,
    };
  }
  return {
    courseId: a.courseId,
    type: a.type,
    title: a.title,
    description: a.description ?? '',
    due: toLocalDateTimeInput(a.dueDate),
    totalMarks: String(a.totalMarks),
    durationMinutes: a.durationMinutes ? String(a.durationMinutes) : '',
    maxAttempts: a.maxAttempts ? String(a.maxAttempts) : '',
    attachmentLink: a.attachmentLink ?? '',
    allowLateSubmission: a.allowLateSubmission,
    proctoringEnabled: a.proctoringEnabled,
    published: a.published,
  };
}

export default function AssignmentFormScreen() {
  const { id, courseId } = useLocalSearchParams<{ id?: string; courseId?: string }>();
  const existing = useAssignment(id ?? '');
  if (id && existing.isLoading) return <Loading />;
  if (id && !existing.data) return <ErrorState error={existing.error} onRetry={() => existing.refetch()} />;
  return <AssignmentForm assignment={existing.data} initialCourse={courseId} />;
}

function AssignmentForm({ assignment, initialCourse }: { assignment: Assignment | undefined; initialCourse: string | undefined }) {
  const id = assignment?.id;
  const editing = !!assignment;
  const toast = useToast();
  const queryClient = useQueryClient();
  const courses = useTeaching(!editing);
  const [form, setForm] = useState<Form>(() => toForm(assignment, initialCourse));
  // A file attached by the teacher: undefined = unchanged, null = removed, string = new storage key.
  const [fileKey, setFileKey] = useState<string | null | undefined>(undefined);
  const [fileName, setFileName] = useState<string | null>(assignment?.hasAttachmentFile ? 'Attached file' : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const test = form.type === 'test';

  const upload = async () => {
    if (!form.courseId) {
      setErrors({ courseId: 'Pick the course first' });
      return;
    }
    setUploading(true);
    try {
      const file = await pickAndUpload((f) =>
        api.post<PresignedUpload>('/api/assignments/uploads', { ...f, kind: 'attachment', courseId: form.courseId }),
      );
      if (file) {
        setFileKey(file.key);
        setFileName(file.name);
        set('attachmentLink', '');
      }
    } catch (error) {
      toast.error(error);
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const local: Record<string, string> = {};
    if (!form.courseId) local.courseId = 'Pick a course';
    if (!form.title.trim()) local.title = 'Give it a title';
    const due = form.due.trim() ? parseLocalDateTime(form.due) : null;
    if (form.due.trim() && !due) local.dueDate = 'Use the format 2026-12-31 18:00';
    const marks = Number(form.totalMarks);
    if (!Number.isInteger(marks) || marks < 1 || marks > 1000) local.totalMarks = 'Between 1 and 1000';
    const minutes = form.durationMinutes.trim() ? Number(form.durationMinutes) : null;
    const link = form.attachmentLink.trim();
    if (test && !link && !(minutes && Number.isInteger(minutes) && minutes >= 1 && minutes <= 600)) {
      local.durationMinutes = 'Set a time limit between 1 and 600 minutes';
    }
    const attempts = form.maxAttempts.trim() ? Number(form.maxAttempts) : null;
    if (test && attempts !== null && (!Number.isInteger(attempts) || attempts < 1 || attempts > 20)) local.maxAttempts = 'Between 1 and 20';
    if (link && !/^https?:\/\//i.test(link)) local.attachmentUrl = 'Links must start with https://';
    setErrors(local);
    if (Object.keys(local).length) return;

    // A link or a newly uploaded key replaces the attachment; null keeps the current file; '' removes it.
    let attachmentUrl: string | null;
    if (link) attachmentUrl = link;
    else if (typeof fileKey === 'string') attachmentUrl = fileKey;
    else if (assignment?.hasAttachmentFile && fileKey === undefined) attachmentUrl = null;
    else attachmentUrl = editing ? '' : null;

    const body: AssignmentInput = {
      courseId: form.courseId,
      type: form.type,
      title: form.title.trim(),
      description: form.description.trim() || null,
      dueDate: due,
      totalMarks: marks,
      durationMinutes: test ? minutes : null,
      attachmentUrl,
      allowLateSubmission: form.allowLateSubmission,
      proctoringEnabled: test && form.proctoringEnabled,
      maxAttempts: test ? attempts : null,
      published: form.published,
    };
    setBusy(true);
    try {
      const saved = editing ? await api.put<Assignment>(`/api/assignments/${id}`, body) : await api.post<Assignment>('/api/assignments', body);
      queryClient.setQueryData(keys.assignment(saved.id), saved);
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      toast.success(editing ? 'Saved' : test ? 'Test created' : 'Assignment created');
      goBack(`/teach/course/${form.courseId}`);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      else toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!id) return;
    const ok = await confirm('Delete this assignment?', 'All submissions and grades for it are deleted too.', 'Delete', true);
    if (!ok) return;
    try {
      await api.delete(`/api/assignments/${id}`);
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      toast.success('Deleted');
      goBack(`/teach/course/${form.courseId}`);
    } catch (error) {
      toast.error(error);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        contentStyle={{ maxWidth: 680, width: '100%', alignSelf: 'center' }}
        footer={<Button title={editing ? 'Save' : test ? 'Create test' : 'Create assignment'} size="lg" loading={busy} disabled={uploading} onPress={save} />}
      >
        {!editing ? (
          <Segmented
            value={form.type}
            onChange={(v) => set('type', v)}
            options={[
              { value: 'assignment', label: 'Assignment' },
              { value: 'test', label: 'Timed test' },
            ]}
          />
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <Txt variant="smallStrong">Course</Txt>
          {editing ? (
            <Txt>{assignment?.courseTitle}</Txt>
          ) : courses.isLoading ? (
            <Loading />
          ) : (
            <Row gap={spacing.sm} wrap>
              {(courses.data ?? []).map((c) => (
                <Chip key={c.id} label={c.title} selected={form.courseId === c.id} onPress={() => set('courseId', c.id)} />
              ))}
            </Row>
          )}
          {errors.courseId ? <Txt variant="small" color="#D93636">{errors.courseId}</Txt> : null}
        </View>

        <Field label="Title" value={form.title} onChangeText={(v) => set('title', v)} error={errors.title} maxLength={200} />
        <Field
          label={test ? 'Questions' : 'Instructions'}
          value={form.description}
          onChangeText={(v) => set('description', v)}
          multiline
          style={{ minHeight: 160 }}
          hint={test ? 'Students see this only after they start the test. Markdown works.' : 'Markdown works.'}
          error={errors.description}
        />

        <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
          <Field
            label="Total marks"
            value={form.totalMarks}
            onChangeText={(v) => set('totalMarks', v)}
            keyboardType="number-pad"
            error={errors.totalMarks}
            containerStyle={{ flex: 1 }}
          />
          {test ? (
            <Field
              label="Time limit (min)"
              value={form.durationMinutes}
              onChangeText={(v) => set('durationMinutes', v)}
              keyboardType="number-pad"
              error={errors.durationMinutes}
              containerStyle={{ flex: 1 }}
            />
          ) : null}
        </Row>
        <Field
          label={test ? 'Available until (optional)' : 'Due (optional)'}
          value={form.due}
          onChangeText={(v) => set('due', v)}
          placeholder="2026-12-31 18:00"
          hint="Your local time"
          error={errors.dueDate}
          autoCapitalize="none"
        />

        <Card style={{ gap: spacing.sm }}>
          <Txt variant="smallStrong">{test ? 'External form (optional)' : 'Attachment (optional)'}</Txt>
          {fileName && fileKey !== null && !form.attachmentLink ? (
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt numberOfLines={1} style={{ flex: 1 }}>
                📎 {fileName}
              </Txt>
              <Button
                title="Remove"
                variant="ghost"
                size="sm"
                onPress={() => {
                  setFileKey(null);
                  setFileName(null);
                }}
              />
            </Row>
          ) : null}
          {!test ? (
            <Row>
              <Button title={fileName ? 'Replace file' : 'Upload file'} icon="cloud-upload-outline" variant="outline" size="sm" loading={uploading} onPress={upload} />
            </Row>
          ) : null}
          <Field
            value={form.attachmentLink}
            onChangeText={(v) => set('attachmentLink', v)}
            placeholder={test ? 'https://forms.gle/…' : '…or paste a link'}
            autoCapitalize="none"
            keyboardType="url"
            error={errors.attachmentUrl}
            hint={test ? 'With a form link the time limit is optional: students answer in the form.' : undefined}
          />
        </Card>

        <Card style={{ gap: spacing.md }}>
          {test ? (
            <>
              <SwitchRow
                label="Proctoring"
                description="Records tab switches, leaving the app, copy/paste and screenshots. 10 warnings fail an attempt."
                value={form.proctoringEnabled}
                onValueChange={(v) => set('proctoringEnabled', v)}
              />
              <Field
                label="Attempts allowed"
                value={form.maxAttempts}
                onChangeText={(v) => set('maxAttempts', v)}
                keyboardType="number-pad"
                placeholder="Unlimited"
                error={errors.maxAttempts}
              />
            </>
          ) : null}
          <SwitchRow
            label="Accept late submissions"
            description="After the due date, marked as late"
            value={form.allowLateSubmission}
            onValueChange={(v) => set('allowLateSubmission', v)}
          />
          <SwitchRow
            label="Visible to students"
            description={form.published ? 'Students enrolled in the course can see it' : 'Hidden draft'}
            value={form.published}
            onValueChange={(v) => set('published', v)}
          />
        </Card>
        {editing ? <Button title="Delete" icon="trash-outline" variant="danger" onPress={remove} /> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}
