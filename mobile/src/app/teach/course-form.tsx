import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Book } from '@/components/course';
import { Button, Card, Chip, column, ErrorState, Field, Loading, ProgressBar, Row, Screen, SwitchRow, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { pickAndUpload } from '@/lib/files';
import { goBack } from '@/lib/navigation';
import { keys, useCategories, useCourse } from '@/lib/queries';
import type { CourseDetail, PresignedUpload } from '@/lib/types';
import { spacing } from '@/theme';

interface Form {
  title: string;
  description: string;
  thumbnailUrl: string;
  videoUrl: string;
  premium: boolean;
  price: string;
  categoryIds: string[];
  tags: string;
  published: boolean;
}

const EMPTY: Form = {
  title: '',
  description: '',
  thumbnailUrl: '',
  videoUrl: '',
  premium: false,
  price: '',
  categoryIds: [],
  tags: '',
  published: false,
};

function toForm(c: CourseDetail | undefined): Form {
  if (!c) return EMPTY;
  return {
    title: c.title,
    description: c.description ?? '',
    thumbnailUrl: c.thumbnailUrl ?? '',
    videoUrl: c.videoUrl ?? '',
    premium: c.premium,
    price: Number(c.price) > 0 ? String(Number(c.price)) : '',
    categoryIds: c.categories.map((x) => x.id),
    tags: c.tags.join(', '),
    published: c.published,
  };
}

export default function CourseFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const course = useCourse(id ?? '');
  if (id && course.isLoading) return <Loading />;
  if (id && !course.data) return <ErrorState error={course.error} onRetry={() => course.refetch()} />;
  return <CourseForm course={course.data} />;
}

/** Starts from the course as loaded; a background refetch never overwrites what the teacher is typing. */
function CourseForm({ course }: { course: CourseDetail | undefined }) {
  const id = course?.id;
  const editing = !!course;
  const toast = useToast();
  const queryClient = useQueryClient();
  const categories = useCategories();
  const [form, setForm] = useState<Form>(() => toForm(course));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<'thumbnail' | 'intro' | null>(null);
  const [percent, setPercent] = useState(0);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const upload = async (kind: 'thumbnail' | 'intro') => {
    setUploading(kind);
    setPercent(0);
    try {
      const file = await pickAndUpload(
        (f) => api.post<PresignedUpload>('/api/courses/uploads', { ...f, kind, courseId: id ?? null }),
        kind === 'thumbnail' ? ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] : 'video/*',
        setPercent,
      );
      if (file) {
        set(kind === 'thumbnail' ? 'thumbnailUrl' : 'videoUrl', file.fileUrl ?? file.key);
        toast.success(kind === 'thumbnail' ? 'Cover uploaded' : 'Video uploaded');
      }
    } catch (error) {
      toast.error(error);
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    const local: Record<string, string> = {};
    if (!form.title.trim()) local.title = 'Give the course a title';
    const price = Number(form.price.replace(/[^\d.]/g, ''));
    if (form.premium && !(price > 0)) local.price = 'Set a price for a premium course';
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    const body = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      thumbnailUrl: form.thumbnailUrl.trim() || null,
      videoUrl: form.videoUrl.trim() || null,
      premium: form.premium,
      price: form.premium ? price : 0,
      categoryIds: form.categoryIds,
      tags: form.tags
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean)
        .slice(0, 20),
      published: form.published,
    };
    try {
      const saved = editing
        ? await api.put<CourseDetail>(`/api/courses/${id}`, body)
        : await api.post<CourseDetail>('/api/courses', body);
      queryClient.setQueryData(keys.course(saved.id), saved);
      queryClient.invalidateQueries({ queryKey: keys.teaching });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
      toast.success(editing ? 'Course saved' : 'Course created. Now add its lessons');
      if (editing) goBack(`/teach/course/${saved.id}`);
      else router.replace(`/teach/curriculum/${saved.id}`);
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      contentStyle={column(680)}
      footer={<Button title={editing ? 'Save changes' : 'Create course'} size="lg" loading={busy} disabled={!!uploading} onPress={save} />}
    >
      <Field label="Title" value={form.title} onChangeText={(v) => set('title', v)} error={errors.title} placeholder="e.g. Data Analysis with Python" maxLength={200} />
      <Field
        label="Description"
        value={form.description}
        onChangeText={(v) => set('description', v)}
        multiline
        hint="Markdown works: **bold**, lists, headings"
        error={errors.description}
      />

      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Cover</Txt>
        <Row gap={20} style={{ alignItems: 'flex-start' }}>
          <Book id={id ?? 'new'} title={form.title || 'New course'} width={168} thumbnailUrl={form.thumbnailUrl || null} />
          <View style={{ flex: 1, gap: spacing.sm, alignItems: 'flex-start' }}>
            <Txt variant="small" muted>
              {form.thumbnailUrl ? 'Your picture takes the place of the drawing.' : 'The drawing follows the words in your title. You can put a picture of your own there instead.'}
            </Txt>
            <Button title={form.thumbnailUrl ? 'Choose another picture' : 'Upload a picture'} icon="image-outline" variant="outline" size="sm" loading={uploading === 'thumbnail'} onPress={() => upload('thumbnail')} />
            {form.thumbnailUrl ? <Button title="Remove the picture" variant="ghost" size="sm" onPress={() => set('thumbnailUrl', '')} /> : null}
          </View>
        </Row>
        <Field value={form.thumbnailUrl} onChangeText={(v) => set('thumbnailUrl', v)} placeholder="Or paste the address of a picture" autoCapitalize="none" keyboardType="url" error={errors.thumbnailUrl} />
      </View>

      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Introduction video (optional)</Txt>
        <Row gap={spacing.sm}>
          <Button title="Upload video" icon="videocam-outline" variant="outline" size="sm" loading={uploading === 'intro'} onPress={() => upload('intro')} />
        </Row>
        {uploading === 'intro' && percent ? <ProgressBar value={percent} /> : null}
        <Field value={form.videoUrl} onChangeText={(v) => set('videoUrl', v)} placeholder="Or paste the address of an .mp4 video" autoCapitalize="none" keyboardType="url" error={errors.videoUrl} />
      </View>

      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Categories</Txt>
        <Row gap={spacing.sm} wrap>
          {(categories.data ?? []).map((cat) => {
            const on = form.categoryIds.includes(cat.id);
            return (
              <Chip
                key={cat.id}
                label={cat.name}
                selected={on}
                onPress={() => set('categoryIds', on ? form.categoryIds.filter((x) => x !== cat.id) : [...form.categoryIds, cat.id])}
              />
            );
          })}
        </Row>
      </View>
      <Field label="Tags" value={form.tags} onChangeText={(v) => set('tags', v)} error={errors.tags} placeholder="python, pandas, beginner" hint="Separate with commas" autoCapitalize="none" />

      <Card style={{ gap: spacing.md }}>
        <SwitchRow
          label="Premium course"
          description="Students buy it, or get it with a plan"
          value={form.premium}
          onValueChange={(v) => set('premium', v)}
        />
        {form.premium ? (
          <Field label="Price (₹)" value={form.price} onChangeText={(v) => set('price', v)} keyboardType="decimal-pad" placeholder="1499" error={errors.price} />
        ) : null}
        <SwitchRow
          label="Published"
          description={form.published ? 'Listed in the catalogue' : 'Hidden until you publish it'}
          value={form.published}
          onValueChange={(v) => set('published', v)}
        />
      </Card>
    </Screen>
  );
}
