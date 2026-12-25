import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Field, ProgressBar, Row, Screen, Segmented, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { pickAndUpload } from '@/lib/files';
import { goBack } from '@/lib/navigation';
import { keys } from '@/lib/queries';
import type { CourseContent, PresignedUpload } from '@/lib/types';
import { spacing } from '@/theme';

export default function ResourceFormScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<'link' | 'file'>('link');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<{ key: string; name: string; contentType: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);

  const upload = async () => {
    setUploading(0);
    try {
      const picked = await pickAndUpload(
        (f) => api.post<PresignedUpload>('/api/courses/uploads', { ...f, kind: 'resource', courseId }),
        '*/*',
        setUploading,
      );
      if (picked) {
        setFile(picked);
        if (!title) setTitle(picked.name.replace(/\.[^.]+$/, ''));
      }
    } catch (error) {
      toast.error(error);
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    const local: Record<string, string> = {};
    if (!title.trim()) local.title = 'Give it a title';
    if (kind === 'link' && !/^https?:\/\//i.test(url.trim())) local.url = 'Paste a link starting with https://';
    if (kind === 'file' && !file) local.file = 'Upload a file';
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const resourceType = kind === 'link' ? 'link' : file!.contentType === 'application/pdf' ? 'pdf' : file!.contentType.startsWith('video/') ? 'video' : 'file';
      const updated = await api.post<CourseContent>(`/api/courses/${courseId}/resources`, {
        title: title.trim(),
        description: description.trim() || null,
        resourceType,
        url: kind === 'link' ? url.trim() : null,
        fileKey: kind === 'file' ? file!.key : null,
      });
      queryClient.setQueryData(keys.content(courseId), updated);
      toast.success('Resource added');
      goBack(`/teach/curriculum/${courseId}`);
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen contentStyle={{ maxWidth: 600, width: '100%', alignSelf: 'center' }} footer={<Button title="Add resource" size="lg" loading={busy} disabled={uploading !== null} onPress={save} />}>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'link', label: 'Link' },
          { value: 'file', label: 'File' },
        ]}
      />
      {kind === 'file' ? (
        <Card style={{ gap: spacing.sm }}>
          {file ? <Txt numberOfLines={1}>📎 {file.name}</Txt> : <Txt muted>Slides, notebooks, datasets, PDFs…</Txt>}
          <Row>
            <Button title={file ? 'Replace file' : 'Upload file'} icon="cloud-upload-outline" variant="outline" size="sm" loading={uploading !== null} onPress={upload} />
          </Row>
          {uploading ? <ProgressBar value={uploading} /> : null}
          {errors.file ? <Txt variant="small" color="#D93636">{errors.file}</Txt> : null}
        </Card>
      ) : (
        <Field label="Link" value={url} onChangeText={setUrl} placeholder="https://…" autoCapitalize="none" keyboardType="url" error={errors.url} />
      )}
      <View style={{ gap: spacing.lg }}>
        <Field label="Title" value={title} onChangeText={setTitle} error={errors.title} maxLength={200} />
        <Field label="Description (optional)" value={description} onChangeText={setDescription} multiline maxLength={2000} />
      </View>
    </Screen>
  );
}
