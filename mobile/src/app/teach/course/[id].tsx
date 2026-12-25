import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Book } from '@/components/course';
import {
  Badge,
  Button,
  Card,
  column,
  EmptyState,
  ErrorState,
  IconButton,
  ListRow,
  Loading,
  Row,
  Screen,
  SectionHeader,
  StatTile,
  Txt,
} from '@/components/ui';
import { api } from '@/lib/api';
import { confirm, useToast } from '@/lib/feedback';
import { dueLabel, plural, priceLabel } from '@/lib/format';
import { keys, useCourse, useCourseAssignments, useCourseStats, useRefreshOnFocus } from '@/lib/queries';
import { courseInput } from '@/lib/courses';
import type { CourseDetail } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

export default function ManageCourseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const course = useCourse(id);
  const stats = useCourseStats([id]);
  const assignments = useCourseAssignments(id);
  useRefreshOnFocus(course.refetch);
  useRefreshOnFocus(assignments.refetch);

  const publish = useMutation({
    mutationFn: (published: boolean) => api.put<CourseDetail>(`/api/courses/${id}`, courseInput(course.data!, { published })),
    onSuccess: (updated) => {
      queryClient.setQueryData(keys.course(id), updated);
      queryClient.invalidateQueries({ queryKey: keys.teaching });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
      toast.success(updated.published ? 'Published. Students can find it now' : 'Unpublished. It is hidden from the catalogue');
    },
    onError: toast.error,
  });

  if (course.isLoading) return <Loading />;
  if (!course.data) return <ErrorState error={course.error} onRetry={() => course.refetch()} />;
  const c = course.data;
  const s = stats.data?.[0];

  const togglePublish = async () => {
    if (c.published) {
      const ok = await confirm(
        'Unpublish this course?',
        'It disappears from the catalogue. Students already enrolled keep access.',
        'Unpublish',
        true,
      );
      if (!ok) return;
    }
    publish.mutate(!c.published);
  };

  return (
    <Screen refreshing={course.isRefetching} onRefresh={() => course.refetch()} contentStyle={column(820)}>
      <Row gap={20} style={{ alignItems: 'flex-start' }}>
        <Book id={c.id} title={c.title} width={112} thumbnailUrl={c.thumbnailUrl} label={false} />
        <View style={{ flex: 1, gap: spacing.sm, alignItems: 'flex-start' }}>
          <Txt variant="title" accessibilityRole="header">
            {c.title}
          </Txt>
          <Txt muted>
            {priceLabel(c)}, {plural(c.lessonCount, 'lesson')}
          </Txt>
          <Badge label={c.published ? 'Published' : 'Not published'} tone={c.published ? 'success' : 'warning'} />
          <Button
            title={c.published ? 'Unpublish' : 'Publish'}
            variant={c.published ? 'outline' : 'primary'}
            icon={c.published ? 'eye-off-outline' : 'rocket-outline'}
            size={c.published ? 'sm' : 'md'}
            loading={publish.isPending}
            onPress={togglePublish}
          />
        </View>
      </Row>

      <Row gap={spacing.md} wrap>
        <StatTile label="Students" value={String(s?.students ?? 0)} icon="people-outline" />
        <StatTile label="Completed" value={String(s?.completed ?? 0)} icon="ribbon-outline" />
        <StatTile label="Average progress" value={`${Math.round(s?.averageProgress ?? 0)}%`} icon="trending-up-outline" />
      </Row>

      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <ListRow icon="create-outline" title="Course details" subtitle="Title, description, price, cover" onPress={() => router.push({ pathname: '/teach/course-form', params: { id } })} />
        <ListRow
          icon="list-outline"
          title="Lessons"
          subtitle={`${plural(c.lessonCount, 'lesson')} in ${plural(c.modules.length, 'module')}`}
          onPress={() => router.push(`/teach/curriculum/${id}`)}
        />
        <ListRow icon="people-outline" title="Students and their progress" onPress={() => router.push(`/teach/students/${id}`)} />
        <ListRow icon="eye-outline" title="See the lessons as a student" onPress={() => router.push(`/learn/${id}`)} />
        <ListRow icon="storefront-outline" title="See the page in the catalogue" onPress={() => router.push(`/course/${id}`)} />
      </Card>

      <SectionHeader
        title="Assignments and tests"
        action="New"
        onAction={() => router.push({ pathname: '/teach/assignment-form', params: { courseId: id } })}
      />
      {assignments.isLoading ? (
        <Loading />
      ) : assignments.data?.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {assignments.data.map((a) => (
            <ListRow
              key={a.id}
              icon={a.type === 'test' ? 'timer-outline' : 'create-outline'}
              title={a.title}
              subtitle={[a.type === 'test' ? (a.durationMinutes ? `${a.durationMinutes} min test` : 'Test') : 'Assignment', dueLabel(a.dueDate)?.text, a.published ? null : 'Hidden']
                .filter(Boolean)
                .join(' · ')}
              action={
                <IconButton
                  icon="pencil-outline"
                  label="Edit"
                  color={colors.textMuted}
                  onPress={() => router.push({ pathname: '/teach/assignment-form', params: { id: a.id } })}
                />
              }
              onPress={() => router.push(`/teach/submissions/${a.id}`)}
            />
          ))}
        </Card>
      ) : (
        <Card>
          <EmptyState
            icon="create-outline"
            title="No assignments yet"
            message="Set homework or a timed test. A test with more than 75% of the marks adds 10% to the student's progress."
          />
        </Card>
      )}
    </Screen>
  );
}
