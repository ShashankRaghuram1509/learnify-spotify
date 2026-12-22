import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { CourseCover } from '@/components/course';
import {
  Badge,
  Button,
  Card,
  Divider,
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
import { dueLabel, isPaid, money, plural } from '@/lib/format';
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
      toast.success(updated.published ? 'Published — students can find it now' : 'Unpublished — hidden from the catalog');
    },
    onError: toast.error,
  });

  if (course.isLoading) return <Loading />;
  if (course.isError || !course.data) return <ErrorState error={course.error} onRetry={() => course.refetch()} />;
  const c = course.data;
  const s = stats.data?.[0];

  const togglePublish = async () => {
    if (c.published) {
      const ok = await confirm(
        'Unpublish this course?',
        'It disappears from the catalog. Students already enrolled keep access.',
        'Unpublish',
        true,
      );
      if (!ok) return;
    }
    publish.mutate(!c.published);
  };

  return (
    <>
      <Stack.Screen options={{ title: c.title }} />
      <Screen refreshing={course.isRefetching} onRefresh={() => course.refetch()} contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}>
        <Card padded={false}>
          <CourseCover id={c.id} title={c.title} thumbnailUrl={c.thumbnailUrl} height={150} />
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Row gap={spacing.sm} wrap>
              <Badge label={c.published ? 'Published' : 'Unpublished'} tone={c.published ? 'success' : 'warning'} />
              <Badge label={isPaid(c) ? money(c.price) : 'Free'} tone={isPaid(c) ? 'premium' : 'neutral'} />
              <Badge label={plural(c.lessonCount, 'lesson')} />
            </Row>
            <Txt variant="h2">{c.title}</Txt>
            <Button
              title={c.published ? 'Unpublish' : 'Publish course'}
              variant={c.published ? 'outline' : 'primary'}
              icon={c.published ? 'eye-off-outline' : 'rocket-outline'}
              loading={publish.isPending}
              onPress={togglePublish}
            />
          </View>
        </Card>

        <Row gap={spacing.md} wrap>
          <StatTile label="Students" value={String(s?.students ?? 0)} icon="people-outline" tone="info" />
          <StatTile label="Completed" value={String(s?.completed ?? 0)} icon="ribbon-outline" tone="premium" />
          <StatTile label="Avg. progress" value={`${Math.round(s?.averageProgress ?? 0)}%`} icon="trending-up-outline" />
        </Row>

        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          <ListRow icon="create-outline" title="Course details" subtitle="Title, description, price, cover" onPress={() => router.push({ pathname: '/teach/course-form', params: { id } })} />
          <Divider />
          <ListRow
            icon="list-outline"
            title="Curriculum"
            subtitle={`${plural(c.modules.length, 'module')} · ${plural(c.lessonCount, 'lesson')}`}
            onPress={() => router.push(`/teach/curriculum/${id}`)}
          />
          <Divider />
          <ListRow icon="people-outline" tone="info" title="Students & progress" onPress={() => router.push(`/teach/students/${id}`)} />
          <Divider />
          <ListRow icon="eye-outline" tone="neutral" title="Preview lessons" onPress={() => router.push(`/learn/${id}`)} />
          <Divider />
          <ListRow icon="storefront-outline" tone="neutral" title="Catalog page" onPress={() => router.push(`/course/${id}`)} />
        </Card>

        <SectionHeader
          title="Assignments & tests"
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
                icon={a.type === 'test' ? 'timer-outline' : 'document-text-outline'}
                tone={a.type === 'test' ? 'info' : 'success'}
                title={a.title}
                subtitle={[a.type === 'test' ? `${a.durationMinutes ?? '–'} min test` : 'Assignment', dueLabel(a.dueDate)?.text, a.published ? null : 'Hidden']
                  .filter(Boolean)
                  .join(' · ')}
                right={
                  <IconButton
                    icon="create-outline"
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
              icon="document-text-outline"
              title="No assignments yet"
              message="Add homework or a timed, proctored test. Tests graded above 75% give students a 10% progress bonus."
            />
          </Card>
        )}
      </Screen>
    </>
  );
}
