import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Markdown } from '@/components/Markdown';
import { AttachmentButton, GradeCard } from '@/components/assessment';
import { Badge, Banner, Button, Card, ErrorState, Field, Loading, ProgressBar, Row, Screen, SectionHeader, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { loadDraft, removeDraft, saveDraft } from '@/lib/drafts';
import { useToast } from '@/lib/feedback';
import { openFetchedUrl, openUrl, pickAndUpload, type UploadedFile } from '@/lib/files';
import { dateTime, dueLabel } from '@/lib/format';
import { keys, useAssignment, useMySubmissions } from '@/lib/queries';
import type { PresignedUpload, Submission } from '@/lib/types';
import { spacing } from '@/theme';

export default function AssignmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const student = role === 'student';
  const assignment = useAssignment(id);
  const mine = useMySubmissions(id);
  const latest = student ? mine.data?.[0] : undefined;

  const [content, setContent] = useState('');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  // An answer in progress stays on this device until it is submitted.
  const draftId = `assignment.${id}`;
  useEffect(() => {
    if (!student) return;
    loadDraft<{ content: string; link: string }>(draftId).then((draft) => {
      if (draft) {
        setContent((current) => current || draft.content);
        setLink((current) => current || draft.link);
      }
    });
  }, [draftId, student]);
  useEffect(() => {
    if (student && (content || link)) saveDraft(draftId, { content, link });
  }, [draftId, student, content, link]);

  const startEditing = () => {
    setContent(latest?.content ?? '');
    setLink(latest?.linkUrl ?? '');
    setFile(null);
    setRemoveFile(false);
    setEditing(true);
  };

  const submit = useMutation({
    mutationFn: () =>
      api.post<Submission>(`/api/assignments/${id}/submit`, {
        content,
        linkUrl: link.trim(),
        // omitted = keep the attached file, '' = remove it
        ...(file ? { fileKey: file.key } : removeFile ? { fileKey: '' } : {}),
      }),
    onSuccess: () => {
      toast.success('Submitted');
      setContent('');
      setLink('');
      removeDraft(draftId);
      setFile(null);
      setRemoveFile(false);
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: keys.mySubmissions(id) });
      queryClient.invalidateQueries({ queryKey: keys.myAssignments });
    },
    onError: toast.error,
  });

  const attach = async () => {
    setUploading(0);
    try {
      const uploaded = await pickAndUpload(
        (f) => api.post<PresignedUpload>('/api/assignments/uploads', { ...f, kind: 'answer', assignmentId: id }),
        '*/*',
        setUploading,
      );
      if (uploaded) {
        setFile(uploaded);
        setRemoveFile(false);
      }
    } catch (error) {
      toast.error(error);
    } finally {
      setUploading(null);
    }
  };

  const send = () => {
    if (link.trim() && !/^https?:\/\/\S+$/i.test(link.trim())) {
      setLinkError('Links must start with https://');
      return;
    }
    setLinkError(null);
    submit.mutate();
  };

  const downloadMine = async () => {
    if (!latest) return;
    try {
      await openFetchedUrl(() => api.get<{ url: string }>(`/api/submissions/${latest.id}/file`));
    } catch (error) {
      toast.error(error);
    }
  };

  if (assignment.isLoading || (student && mine.isLoading)) return <Loading />;
  if (!assignment.data) return <ErrorState error={assignment.error} onRetry={() => assignment.refetch()} />;
  if (student && !mine.data) return <ErrorState error={mine.error} onRetry={() => mine.refetch()} />;
  const a = assignment.data;
  const due = dueLabel(a.dueDate);
  const closed = !!due?.overdue && !a.allowLateSubmission;
  const graded = latest?.status === 'graded';
  const showForm = student && !graded && (!latest || editing) && !closed;

  return (
    <>
      <Stack.Screen options={{ title: a.title }} />
      <Screen
        contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}
        refreshing={assignment.isRefetching}
        onRefresh={() => {
          assignment.refetch();
          mine.refetch();
        }}
        footer={
          showForm ? (
            <Button title={latest ? 'Update submission' : 'Submit'} icon="send" size="lg" loading={submit.isPending} disabled={uploading !== null} onPress={send} />
          ) : undefined
        }
      >
        <View style={{ gap: spacing.sm }}>
          <Row gap={spacing.sm} wrap>
            <Badge label="Assignment" tone="success" icon="document-text-outline" />
            <Badge label={`${a.totalMarks} marks`} />
            {due ? <Badge label={due.text} tone={due.overdue ? 'danger' : 'info'} /> : <Badge label="No deadline" />}
          </Row>
          <Txt variant="title">{a.title}</Txt>
          <Txt variant="small" muted>
            {a.courseTitle}
            {a.dueDate ? ` · due ${dateTime(a.dueDate)}` : ''}
            {a.allowLateSubmission ? ' · late submissions accepted' : ''}
          </Txt>
        </View>

        {a.description ? (
          <Card>
            <Markdown text={a.description} />
          </Card>
        ) : null}
        <AttachmentButton assignment={a} />

        {!student ? (
          <Button title="View submissions" icon="people-outline" onPress={() => router.push(`/teach/submissions/${a.id}`)} />
        ) : null}

        {latest ? (
          <>
            <SectionHeader title="Your submission" action={!graded && !editing && !closed ? 'Edit' : undefined} onAction={startEditing} />
            <GradeCard submission={latest} />
            {!editing ? (
              <Card>
                <Row gap={spacing.sm} style={{ marginBottom: spacing.sm }}>
                  <Badge label={latest.status === 'graded' ? 'Graded' : 'Submitted'} tone={latest.status === 'graded' ? 'success' : 'info'} />
                  {latest.late ? <Badge label="Late" tone="warning" /> : null}
                  <Txt variant="small" muted>
                    {dateTime(latest.submittedAt)}
                  </Txt>
                </Row>
                {latest.content ? <Txt>{latest.content}</Txt> : null}
                {latest.linkUrl ? (
                  <Button title={latest.linkUrl} variant="ghost" size="sm" icon="link-outline" onPress={() => openUrl(latest.linkUrl!)} />
                ) : null}
                {latest.hasFile ? <Button title="Download your file" variant="ghost" size="sm" icon="download-outline" onPress={downloadMine} /> : null}
              </Card>
            ) : null}
          </>
        ) : null}

        {student && closed && !latest ? (
          <Banner tone="danger" icon="time-outline" title="The deadline has passed" message="This assignment doesn't accept late submissions." />
        ) : null}

        {showForm ? (
          <>
            <SectionHeader title={latest ? 'Update your answer' : 'Your answer'} />
            <Field label="Answer" value={content} onChangeText={setContent} multiline placeholder="Write your answer here" />
            <Field
              label="Link (optional)"
              value={link}
              onChangeText={setLink}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://github.com/you/project"
              error={linkError}
            />
            <Card>
              <Txt variant="smallStrong">File (optional)</Txt>
              {file ? (
                <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
                  <Txt numberOfLines={1} style={{ flex: 1 }}>
                    📎 {file.name}
                  </Txt>
                  <Button title="Remove" size="sm" variant="ghost" onPress={() => setFile(null)} />
                </Row>
              ) : latest?.hasFile && !removeFile ? (
                <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
                  <Txt style={{ flex: 1 }}>📎 Your current file is attached</Txt>
                  <Button title="Remove" size="sm" variant="ghost" onPress={() => setRemoveFile(true)} />
                </Row>
              ) : null}
              <Button
                title={file || (latest?.hasFile && !removeFile) ? 'Replace file' : 'Attach a file'}
                icon="cloud-upload-outline"
                variant="outline"
                size="sm"
                loading={uploading !== null}
                onPress={attach}
                style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
              />
              {uploading ? (
                <View style={{ marginTop: spacing.sm }}>
                  <ProgressBar value={uploading} />
                </View>
              ) : null}
            </Card>
            {editing ? <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} /> : null}
          </>
        ) : null}
      </Screen>
    </>
  );
}
