import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { CourseBanner, CourseCardView } from '@/components/course';
import { Button, column, EmptyState, ErrorState, Loading, Row, Screen, SearchBox, Segmented, Txt, useSettled } from '@/components/ui';
import { plural } from '@/lib/format';
import { useBookGrid } from '@/lib/layout';
import { flatten, useAllCourses, useCourseStats, useMyEnrollments, useRefreshOnFocus, useTeaching } from '@/lib/queries';
import { spacing, useTheme } from '@/theme';

export function StudentLearning() {
  const enrollments = useMyEnrollments();
  const [tab, setTab] = useState<'active' | 'done'>('active');
  useRefreshOnFocus(enrollments.refetch);
  const all = enrollments.data ?? [];
  const list = all.filter((e) => (tab === 'done' ? !!e.completedAt : !e.completedAt));
  return (
    <Screen refreshing={enrollments.isRefetching} onRefresh={() => enrollments.refetch()} contentStyle={column(1180)}>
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
      ) : !enrollments.data ? (
        <ErrorState error={enrollments.error} onRetry={() => enrollments.refetch()} />
      ) : list.length ? (
        (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }}>
            {list.map((e) => (
              <CourseBanner key={e.id} enrollment={e} onPress={() => router.push(`/learn/${e.courseId}`)} />
            ))}
          </View>
        )
      ) : tab === 'active' ? (
        <EmptyState
          icon="library-outline"
          title="No courses in progress"
          message="Enroll in a course and it shows up here."
          action="Explore courses"
          onAction={() => router.push('/explore')}
        />
      ) : (
        <EmptyState icon="ribbon-outline" title="No finished courses yet" message="Finish every lesson of a course to earn its certificate." />
      )}
    </Screen>
  );
}

export function TeacherCourses() {
  const teaching = useTeaching();
  const { columns, gap, itemWidth } = useBookGrid();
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
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl, rowGap: 28, maxWidth: 1200, width: '100%', alignSelf: 'center' }}
        columnWrapperStyle={{ gap }}
        ListHeaderComponent={
          <Button title="New course" icon="add" onPress={() => router.push('/teach/course-form')} style={{ alignSelf: columns > 2 ? 'flex-start' : 'stretch' }} />
        }
        renderItem={({ item }) => {
          const s = stats.data?.find((x) => x.courseId === item.id);
          return (
            <CourseCardView
              course={item}
              width={itemWidth}
              status={item.published ? plural(s?.students ?? 0, 'student') : 'Not published'}
              onPress={() => router.push(`/teach/course/${item.id}`)}
            />
          );
        }}
        refreshing={teaching.isRefetching}
        onRefresh={() => teaching.refetch()}
        ListEmptyComponent={
          teaching.isLoading ? (
            <Loading />
          ) : !teaching.data ? (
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
  const { columns, gap, itemWidth } = useBookGrid();
  const [text, setText] = useState('');
  const courses = useAllCourses(useSettled(text));
  const list = flatten(courses.data?.pages);
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        key={columns}
        data={list}
        numColumns={columns}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl, rowGap: 28, maxWidth: 1200, width: '100%', alignSelf: 'center' }}
        columnWrapperStyle={{ gap }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <SearchBox value={text} onChangeText={setText} placeholder="Search all courses" />
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="small" muted style={{ flex: 1 }}>
                {plural(courses.data?.pages[0]?.totalElements ?? 0, 'course')}, unpublished ones included
              </Txt>
              <Button title="New course" icon="add" size="sm" onPress={() => router.push('/teach/course-form')} />
            </Row>
          </View>
        }
        renderItem={({ item }) => (
          <CourseCardView
            course={item}
            width={itemWidth}
            status={item.published ? undefined : 'Not published'}
            onPress={() => router.push(`/teach/course/${item.id}`)}
          />
        )}
        onEndReached={() => courses.hasNextPage && !courses.isFetchingNextPage && courses.fetchNextPage()}
        onEndReachedThreshold={0.4}
        refreshing={courses.isRefetching && !courses.isFetchingNextPage}
        onRefresh={() => courses.refetch()}
        ListEmptyComponent={courses.isLoading ? (
            <Loading />
          ) : !courses.data ? (
            <ErrorState error={courses.error} onRetry={() => courses.refetch()} />
          ) : (
            <EmptyState icon="library-outline" title="No courses found" />
          )}
        ListFooterComponent={courses.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
      />
    </View>
  );
}
