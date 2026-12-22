import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button, Card, ErrorState, Field, Loading, Row, Screen, Segmented, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { confirm, useToast } from '@/lib/feedback';
import { pickAndUpload } from '@/lib/files';
import { goBack } from '@/lib/navigation';
import { keys, useCourseContent } from '@/lib/queries';
import type { CourseContent, LessonContent, LessonInput, LessonType, PresignedUpload } from '@/lib/types';
import { spacing } from '@/theme';

const TYPES: { value: LessonType; label: string }[] = [
  { value: 'video', label: 'Video' },
  { value: 'text', label: 'Text' },
  { value: 'pdf', label: 'PDF' },
  { value: 'link', label: 'Link' },
];

const ACCEPT: Record<LessonType, string | string[]> = {
  video: 'video/*',
  pdf: 'application/pdf',
  text: '*/*',
  link: '*/*',
};

function isStorageKey(ref: string) {
  return ref.startsWith('private/') || ref.startsWith('public/');
}

export default function LessonFormScreen() {
  const { courseId, moduleId, lessonId } = useLocalSearchParams<{ courseId: string; moduleId: string; lessonId?: string }>();
  const content = useCourseContent(courseId);
  const lesson = content.data?.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
  if (lessonId && content.isLoading) return <Loading />;
  if (lessonId && !lesson) {
    return <ErrorState error={content.error ?? new Error('This lesson was deleted.')} onRetry={() => content.refetch()} />;
  }
  return <LessonForm courseId={courseId} moduleId={moduleId} lesson={lesson} />;
}

function LessonForm({ courseId, moduleId, lesson }: { courseId: string; moduleId: string; lesson: LessonContent | undefined }) {
  const lessonId = lesson?.id;
  const toast = useToast();
  const queryClient = useQueryClient();
  // Editors get contentRef, the stored value, so saving keeps an uploaded file instead of an expiring link.
  const initialRef = lesson ? (lesson.contentRef ?? lesson.contentUrl ?? '') : '';
  const [title, setTitle] = useState(lesson?.title ?? '');
  const [type, setType] = useState<LessonType>(lesson?.contentType ?? 'video');
  const [url, setUrl] = useState(initialRef);
  const [fileName, setFileName] = useState<string | null>(
    initialRef && isStorageKey(initialRef) ? (initialRef.split('/').pop() ?? 'Uploaded file') : null,
  );
  const [text, setText] = useState(lesson?.contentText ?? '');
  const [minutes, setMinutes] = useState(lesson?.durationMinutes ? String(lesson.durationMinutes) : '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const apply = (updated: CourseContent) => {
    queryClient.setQueryData(keys.content(courseId), updated);
    queryClient.invalidateQueries({ queryKey: keys.course(courseId) });
  };

  const upload = async () => {
    setUploading(true);
    try {
      const file = await pickAndUpload(
        (f) => api.post<PresignedUpload>('/api/courses/uploads', { ...f, kind: 'lesson', courseId }),
        ACCEPT[type],
      );
      if (file) {
        setUrl(file.key);
        setFileName(file.name);
      }
    } catch (error) {
      toast.error(error);
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const local: Record<string, string> = {};
    if (!title.trim()) local.title = 'Give the lesson a title';
    if (type === 'text' && !text.trim()) local.contentText = 'Write the lesson text';
    if (type !== 'text' && !url.trim()) local.contentUrl = type === 'link' ? 'Paste the link' : 'Upload a file or paste a link';
    const mins = minutes.trim() ? Number(minutes) : null;
    if (mins !== null && (!Number.isInteger(mins) || mins < 0 || mins > 1440)) local.durationMinutes = 'Whole minutes, up to 1440';
    setErrors(local);
    if (Object.keys(local).length) return;
    const body: LessonInput = {
      title: title.trim(),
      contentType: type,
      contentUrl: type === 'text' ? null : url.trim(),
      contentText: type === 'text' ? text : null,
      durationMinutes: mins,
    };
    setBusy(true);
    try {
      const updated = lessonId
        ? await api.put<CourseContent>(`/api/courses/${courseId}/lessons/${lessonId}`, { ...body, position: lesson?.position })
        : await api.post<CourseContent>(`/api/courses/${courseId}/modules/${moduleId}/lessons`, body);
      apply(updated);
      toast.success(lessonId ? 'Lesson saved' : 'Lesson added');
      goBack(`/teach/curriculum/${courseId}`);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      else toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!lessonId || !(await confirm('Delete this lesson?', title, 'Delete', true))) return;
    try {
      apply(await api.delete<CourseContent>(`/api/courses/${courseId}/lessons/${lessonId}`));
      toast.success('Lesson deleted');
      goBack(`/teach/curriculum/${courseId}`);
    } catch (error) {
      toast.error(error);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        contentStyle={{ maxWidth: 680, width: '100%', alignSelf: 'center' }}
        footer={<Button title={lessonId ? 'Save lesson' : 'Add lesson'} size="lg" loading={busy} disabled={uploading} onPress={save} />}
      >
        <Field label="Title" value={title} onChangeText={setTitle} error={errors.title} maxLength={200} placeholder="e.g. Your first DataFrame" />
        <View style={{ gap: spacing.sm }}>
          <Txt variant="smallStrong">Type</Txt>
          <Segmented options={TYPES} value={type} onChange={setType} />
        </View>

        {type === 'text' ? (
          <Field
            label="Lesson text"
            value={text}
            onChangeText={setText}
            multiline
            style={{ minHeight: 260 }}
            hint="Markdown: # headings, **bold**, - lists, ```code```"
            error={errors.contentText}
          />
        ) : (
          <Card style={{ gap: spacing.sm }}>
            {type !== 'link' ? (
              <>
                <Txt variant="smallStrong">{type === 'video' ? 'Video file' : 'PDF file'}</Txt>
                {fileName ? <Txt numberOfLines={1}>📎 {fileName}</Txt> : null}
                <Row>
                  <Button
                    title={fileName ? 'Replace file' : 'Upload file'}
                    icon="cloud-upload-outline"
                    variant="outline"
                    size="sm"
                    loading={uploading}
                    onPress={upload}
                  />
                </Row>
                <Txt variant="small" muted>
                  Uploaded files are private: only enrolled students can open them.
                </Txt>
              </>
            ) : null}
            <Field
              label={type === 'link' ? 'Link' : 'Or paste a link'}
              value={fileName ? '' : url}
              onChangeText={(v) => {
                setUrl(v);
                setFileName(null);
              }}
              placeholder={type === 'video' ? 'https://…/lesson.mp4' : 'https://…'}
              autoCapitalize="none"
              keyboardType="url"
              error={errors.contentUrl}
            />
          </Card>
        )}

        <Field label="Duration (minutes)" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" placeholder="12" error={errors.durationMinutes} />
        {lessonId ? <Button title="Delete lesson" variant="danger" icon="trash-outline" onPress={remove} /> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}
