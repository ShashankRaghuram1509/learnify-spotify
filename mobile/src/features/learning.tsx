import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, TextInput, useWindowDimensions, View } from 'react-native';

import { CourseCardView, EnrollmentRow } from '@/components/course';
import { Button, EmptyState, ErrorState, IconButton, Loading, Row, Screen, Segmented, Txt } from '@/components/ui';
import { plural } from '@/lib/format';
import { flatten, useAllCourses, useCourseStats, useMyEnrollments, useRefreshOnFocus, useTeaching } from '@/lib/queries';
import { radius, spacing, typography, useTheme } from '@/theme';

export function StudentLearning() {
  const enrollments = useMyEnrollments();
  const [tab, setTab] = useState<'active' | 'done'>('active');
  useRefreshOnFocus(enrollments.refetch);
  const all = enrollments.data ?? [];
  const list = all.filter((e) => (tab === 'done' ? !!e.completedAt : !e.completedAt));
  return (
    <Screen refreshing={enrollments.isRefetching} onRefresh={() => enrollments.refetch()} contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'active', label: `In progress (${all.filter((e) => !e.completedAt).length})` },
          { value: 'done', label: `Completed (${all.filter((e) => e.completedAt).length})` },
        ]}
      />
      {enrollments.isLoading ? (
        <Loading />
      ) : enrollments.isError ? (
        <ErrorState error={enrollments.error} onRetry={() => enrollments.refetch()} />
      ) : list.length ? (
        list.map((e) => <EnrollmentRow key={e.id} enrollment={e} onPress={() => router.push(`/learn/${e.courseId}`)} />)
      ) : tab === 'active' ? (
        <EmptyState
          icon="library-outline"
          title="No courses in progress"
          message="Enroll in a course and it shows up here."
          action="Explore courses"
          onAction={() => router.push('/explore')}
        />
      ) : (
        <EmptyState icon="ribbon-outline" title="No completed courses yet" message="Finish a course to earn a certificate." />
      )}
    </Screen>
  );
}

function useColumns() {
  const { width } = useWindowDimensions();
  return width >= 1100 ? 3 : width >= 720 ? 2 : 1;
}

export function TeacherCourses() {
  const teaching = useTeaching();
  const columns = useColumns();
  const ids = useMemo(() => (teaching.data ?? []).map((c) => c.id).sort(), [teaching.data]);
  const stats = useCourseStats(ids);
  useRefreshOnFocus(teaching.refetch);
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        key={columns}
        data={teaching.data ?? []}
        numColumns={columns}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, maxWidth: 1200, width: '100%', alignSelf: 'center' }}
        columnWrapperStyle={columns > 1 ? { gap: spacing.lg } : undefined}
        ListHeaderComponent={
          <Button title="New course" icon="add" onPress={() => router.push('/teach/course-form')} />
        }
        renderItem={({ item }) => {
          const s = stats.data?.find((x) => x.courseId === item.id);
          return (
            <View style={{ flex: 1 / columns, gap: 6 }}>
              <CourseCardView
                course={item}
                status={item.published ? plural(s?.students ?? 0, 'student') : 'Unpublished'}
                onPress={() => router.push(`/teach/course/${item.id}`)}
              />
            </View>
          );
        }}
        refreshing={teaching.isRefetching}
        onRefresh={() => teaching.refetch()}
        ListEmptyComponent={
          teaching.isLoading ? (
            <Loading />
          ) : teaching.isError ? (
            <ErrorState error={teaching.error} onRetry={() => teaching.refetch()} />
          ) : (
            <EmptyState icon="easel-outline" title="No courses yet" message="Create a course, add lessons and publish it." />
          )
        }
      />
    </View>
  );
}

export function AdminCourses() {
  const { colors } = useTheme();
  const columns = useColumns();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(text), 300);
    return () => clearTimeout(t);
  }, [text]);
  const courses = useAllCourses(q);
  const list = flatten(courses.data?.pages);
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        key={columns}
        data={list}
        numColumns={columns}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, maxWidth: 1200, width: '100%', alignSelf: 'center' }}
        columnWrapperStyle={columns > 1 ? { gap: spacing.lg } : undefined}
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <Row
              gap={spacing.sm}
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, height: 46 }}
            >
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Search all courses"
                placeholderTextColor={colors.textMuted}
                style={[typography.body, { flex: 1, color: colors.text, height: '100%' }]}
                accessibilityLabel="Search all courses"
              />
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="small" muted>
                {courses.data?.pages[0]?.totalElements ?? 0} courses, including unpublished
              </Txt>
              <IconButton icon="add-circle-outline" label="New course" onPress={() => router.push('/teach/course-form')} color={colors.primary} />
            </Row>
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ flex: 1 / columns }}>
            <CourseCardView
              course={item}
              status={item.published ? 'Published' : 'Unpublished'}
              onPress={() => router.push(`/teach/course/${item.id}`)}
            />
          </View>
        )}
        onEndReached={() => courses.hasNextPage && !courses.isFetchingNextPage && courses.fetchNextPage()}
        onEndReachedThreshold={0.4}
        refreshing={courses.isRefetching && !courses.isFetchingNextPage}
        onRefresh={() => courses.refetch()}
        ListEmptyComponent={courses.isLoading ? <Loading /> : <EmptyState icon="library-outline" title="No courses" />}
        ListFooterComponent={courses.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
      />
    </View>
  );
}
