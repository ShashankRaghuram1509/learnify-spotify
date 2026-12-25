import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { LessonRow } from '@/components/course';
import { Button, Card, column, EmptyState, ErrorState, IconButton, ListRow, Loading, Row, Screen, SectionHeader, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm, useToast } from '@/lib/feedback';
import { duration, plural } from '@/lib/format';
import { keys, useCourseContent } from '@/lib/queries';
import type { CourseContent, ModuleContent } from '@/lib/types';
import { radius, spacing, typography, useTheme } from '@/theme';

export default function CurriculumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const queryClient = useQueryClient();
  const content = useCourseContent(id);
  const [newModule, setNewModule] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = (updated: CourseContent) => {
    queryClient.setQueryData(keys.content(id), updated);
    queryClient.invalidateQueries({ queryKey: keys.course(id) });
    queryClient.invalidateQueries({ queryKey: keys.teaching });
  };

  const run = async (action: () => Promise<CourseContent>, message?: string) => {
    setBusy(true);
    try {
      apply(await action());
      if (message) toast.success(message);
    } catch (error) {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  const addModule = () => {
    const title = newModule.trim();
    if (!title) return;
    run(() => api.post<CourseContent>(`/api/courses/${id}/modules`, { title }), 'Module added').then(() => setNewModule(''));
  };

  if (content.isLoading) return <Loading />;
  if (!content.data) return <ErrorState error={content.error} onRetry={() => content.refetch()} />;
  const data = content.data;
  const lessons = data.modules.reduce((n, m) => n + m.lessons.length, 0);
  const minutes = data.modules.reduce((n, m) => n + m.lessons.reduce((x, l) => x + (l.durationMinutes ?? 0), 0), 0);

  return (
    <Screen refreshing={content.isRefetching} onRefresh={() => content.refetch()} contentStyle={column(820)}>
      <View>
        <Txt variant="h2">{data.title}</Txt>
        <Txt variant="small" muted>
          {plural(data.modules.length, 'module')} · {plural(lessons, 'lesson')} · {duration(minutes)}
        </Txt>
      </View>

      {data.modules.map((module, index) => (
        <ModuleCard
          key={module.id}
          courseId={id}
          module={module}
          index={index}
          busy={busy}
          onRename={(title) => run(() => api.put<CourseContent>(`/api/courses/${id}/modules/${module.id}`, { title, position: module.position }), 'Module renamed')}
          onDelete={async () => {
            const ok = await confirm(
              `Delete "${module.title}"?`,
              module.lessons.length ? `Its ${plural(module.lessons.length, 'lesson')} will be deleted too.` : 'This module is empty.',
              'Delete',
              true,
            );
            if (ok) run(() => api.delete<CourseContent>(`/api/courses/${id}/modules/${module.id}`), 'Module deleted');
          }}
        />
      ))}
      {!data.modules.length ? (
        <EmptyState icon="albums-outline" title="Start with a module" message="Modules group lessons, e.g. “Getting started”, “Week 1”." />
      ) : null}

      <Card style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">New module</Txt>
        <ModuleTitleInput value={newModule} onChange={setNewModule} onSubmit={addModule} placeholder={`Module ${data.modules.length + 1} title`} />
        <Button title="Add module" icon="add" variant="secondary" onPress={addModule} disabled={!newModule.trim()} loading={busy} />
      </Card>

      <SectionHeader title="Files and links" action="Add" onAction={() => router.push({ pathname: '/teach/resource-form', params: { courseId: id } })} />
      {data.resources.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {data.resources.map((r) => (
            <ListRow
              key={r.id}
              icon={r.resourceType === 'link' ? 'link-outline' : 'document-attach-outline'}
              title={r.title}
              subtitle={r.description ?? r.resourceType}
              chevron={false}
              action={
                <IconButton
                  icon="trash-outline"
                  label={`Delete ${r.title}`}
                  onPress={async () => {
                    if (await confirm('Delete this resource?', r.title, 'Delete', true)) {
                      run(() => api.delete<CourseContent>(`/api/courses/${id}/resources/${r.id}`), 'Resource deleted');
                    }
                  }}
                />
              }
            />
          ))}
        </Card>
      ) : (
        <Txt muted>Slides, notebooks and reading lists: anything students can download or open.</Txt>
      )}
    </Screen>
  );
}

function ModuleTitleInput({
  value,
  onChange,
  onSubmit,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  placeholder?: string;
}) {
  const { colors } = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      onSubmitEditing={onSubmit}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      returnKeyType="done"
      maxLength={200}
      style={[
        typography.body,
        {
          color: colors.text,
          borderWidth: 1.5,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: 14,
          height: 50,
          backgroundColor: colors.surface,
        },
      ]}
    />
  );
}

function ModuleCard({
  courseId,
  module,
  index,
  busy,
  onRename,
  onDelete,
}: {
  courseId: string;
  module: ModuleContent;
  index: number;
  busy: boolean;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(module.title);
  const save = () => {
    if (title.trim() && title.trim() !== module.title) onRename(title.trim());
    setEditing(false);
  };
  return (
    <Card padded={false}>
      <View style={{ padding: spacing.md, gap: spacing.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          {editing ? (
            <View style={{ flex: 1 }}>
              <ModuleTitleInput value={title} onChange={setTitle} onSubmit={save} placeholder={`Title of module ${index + 1}`} />
            </View>
          ) : (
            <Txt variant="h3" style={{ flex: 1 }}>
              {module.title}
            </Txt>
          )}
          <Row gap={0}>
            <IconButton icon={editing ? 'checkmark' : 'pencil-outline'} label="Rename module" onPress={editing ? save : () => setEditing(true)} />
            <IconButton icon="trash-outline" label="Delete module" onPress={onDelete} />
          </Row>
        </Row>
      </View>
      <View style={{ paddingHorizontal: 4 }}>
        {module.lessons.map((lesson) => (
          <LessonRow
            key={lesson.id}
            title={lesson.title}
            type={lesson.contentType}
            minutes={lesson.durationMinutes}
            onPress={() => router.push({ pathname: '/teach/lesson-form', params: { courseId, moduleId: module.id, lessonId: lesson.id } })}
          />
        ))}
      </View>
      <View style={{ padding: spacing.md, paddingTop: spacing.sm }}>
        <Button
          title="Add lesson"
          icon="add"
          variant="outline"
          size="sm"
          disabled={busy}
          onPress={() => router.push({ pathname: '/teach/lesson-form', params: { courseId, moduleId: module.id } })}
          style={{ alignSelf: 'flex-start' }}
        />
      </View>
    </Card>
  );
}
