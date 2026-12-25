import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CourseCover, CourseMeta, LessonRow } from '@/components/course';
import { Markdown } from '@/components/Markdown';
import { Badge, Banner, Button, Card, ErrorState, Loading, Row, Screen, SectionHeader, Stars, Txt } from '@/components/ui';
import { VideoPlayer } from '@/components/VideoPlayer';
import { api, ApiError } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { checkout } from '@/lib/checkout';
import { useToast } from '@/lib/feedback';
import { date, duration, isPaid, money, plural, rating } from '@/lib/format';
import { keys, useCourse, useEnrollment, useMyReview, usePurchase, useReviews } from '@/lib/queries';
import type { Enrollment } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

export default function CourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useUser();
  const { role } = useAuth();
  const { colors } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const course = useCourse(id);
  const enrollment = useEnrollment(id, role === 'student');
  const myReview = useMyReview(id, role === 'student');
  const paid = course.data ? isPaid(course.data) : false;
  const purchase = usePurchase(id, role === 'student' && paid && enrollment.isFetched && !enrollment.data);
  const reviews = useReviews(id);
  const [showIntro, setShowIntro] = useState(false);
  const [buying, setBuying] = useState(false);

  const enroll = useMutation({
    mutationFn: () => api.post<Enrollment>('/api/enrollments', { courseId: id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.enrollment(id) });
      queryClient.invalidateQueries({ queryKey: keys.content(id) }); // it was refused before enrolling
      queryClient.invalidateQueries({ queryKey: keys.enrollments });
      queryClient.invalidateQueries({ queryKey: keys.myAssignments });
      toast.success("You're enrolled");
      router.push(`/learn/${id}`);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 402) {
        queryClient.invalidateQueries({ queryKey: keys.purchase(id) });
      }
      toast.error(error);
    },
  });

  const buy = async () => {
    setBuying(true);
    try {
      await checkout({ courseId: id });
    } catch (error) {
      toast.error(error);
    } finally {
      setBuying(false);
    }
  };

  if (course.isLoading) return <Loading />;
  if (!course.data) return <ErrorState error={course.error} onRetry={() => course.refetch()} />;
  const c = course.data;
  const owner = role === 'admin' || c.teacherId === user.id;
  const enrolled = !!enrollment.data;
  const hasAccess = !paid || user.subscription.active || !!purchase.data?.purchased;
  const reviewList = reviews.data?.pages.flatMap((p) => p.reviews.content) ?? [];
  const reviewCount = reviews.data?.pages[0]?.reviewCount ?? c.reviewCount;

  let footer: React.ReactNode;
  if (owner) {
    footer = (
      <Row gap={spacing.md}>
        <Button title="Preview" variant="outline" icon="eye-outline" onPress={() => router.push(`/learn/${id}`)} style={{ flex: 1 }} />
        <Button title="Manage course" icon="construct-outline" onPress={() => router.push(`/teach/course/${id}`)} style={{ flex: 1 }} />
      </Row>
    );
  } else if (role !== 'student') {
    footer = null;
  } else if (enrollment.isLoading || (paid && purchase.isLoading)) {
    footer = <Button title="Loading…" size="lg" loading />;
  } else if (enrolled) {
    footer = (
      <Button
        title={enrollment.data!.enrollment.completedAt ? 'Revisit lessons' : `Continue learning · ${enrollment.data!.enrollment.combinedProgress}%`}
        icon="play"
        size="lg"
        onPress={() => router.push(`/learn/${id}`)}
      />
    );
  } else if (hasAccess) {
    footer = (
      <Button
        title={paid ? (purchase.data?.purchased ? 'Enroll — purchased' : `Enroll — included in ${user.subscription.tier ?? 'your plan'}`) : 'Enroll for free'}
        icon="add-circle-outline"
        size="lg"
        loading={enroll.isPending}
        disabled={enrollment.isLoading}
        onPress={() => enroll.mutate()}
      />
    );
  } else {
    footer = (
      <View style={{ gap: spacing.sm }}>
        <Button title={`Buy for ${money(c.price)}`} icon="cart-outline" size="lg" loading={buying} onPress={buy} />
        <Button title="Or get every premium course with a plan" variant="ghost" size="sm" onPress={() => router.push('/plans')} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: c.title }} />
      <Screen padded={false} footer={footer} onRefresh={() => course.refetch()} refreshing={course.isRefetching}>
        {showIntro && c.videoUrl ? <VideoPlayer uri={c.videoUrl} /> : <CourseCover id={c.id} title={c.title} thumbnailUrl={c.thumbnailUrl} height={210} />}
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.lg, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
          <View style={{ gap: spacing.sm }}>
            <Row gap={spacing.sm} wrap>
              {paid ? <Badge label={money(c.price)} tone="premium" icon="diamond" /> : <Badge label="Free" tone="success" />}
              {c.categories.map((cat) => (
                <Badge key={cat.id} label={cat.name} />
              ))}
              {!c.published ? <Badge label="Unpublished" tone="warning" /> : null}
            </Row>
            <Txt variant="title">{c.title}</Txt>
            {c.teacherName ? <Txt muted>by {c.teacherName}</Txt> : null}
            <CourseMeta course={c} />
            {c.videoUrl && !showIntro ? (
              <Button title="Watch the introduction" variant="secondary" icon="play-circle-outline" onPress={() => setShowIntro(true)} />
            ) : null}
          </View>

          {enrolled ? (
            <Banner tone="success" icon="checkmark-circle" title="You're enrolled">
              <Txt variant="small">
                Progress {enrollment.data!.enrollment.combinedProgress}% · since {date(enrollment.data!.enrollment.enrolledAt)}
              </Txt>
            </Banner>
          ) : null}

          {c.description ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="About this course" />
              <Markdown text={c.description} />
            </View>
          ) : null}

          {c.tags.length ? (
            <Row gap={6} wrap>
              {c.tags.map((tag) => (
                <Badge key={tag} label={`#${tag}`} tone="info" />
              ))}
            </Row>
          ) : null}

          <SectionHeader title="Course content" />
          <Txt variant="small" muted style={{ marginTop: -spacing.sm }}>
            {plural(c.modules.length, 'module')} · {plural(c.lessonCount, 'lesson')} · {duration(c.totalMinutes)}
          </Txt>
          {c.modules.length ? (
            c.modules.map((m, index) => (
              <Card key={m.id} padded={false}>
                <View style={{ padding: spacing.lg, paddingBottom: spacing.sm }}>
                  <Txt variant="caption" muted>
                    Module {index + 1}
                  </Txt>
                  <Txt variant="h3">{m.title}</Txt>
                </View>
                <View style={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.sm }}>
                  {m.lessons.map((l) => (
                    <LessonRow key={l.id} title={l.title} type={l.contentType} minutes={l.durationMinutes} locked={!enrolled && !owner} />
                  ))}
                  {!m.lessons.length ? (
                    <Txt variant="small" muted style={{ padding: spacing.md }}>
                      Lessons coming soon
                    </Txt>
                  ) : null}
                </View>
              </Card>
            ))
          ) : (
            <Txt muted>The instructor is still preparing the lessons.</Txt>
          )}

          <SectionHeader
            title="Reviews"
            action={enrolled && !owner ? (myReview.data ? 'Edit your review' : 'Write a review') : undefined}
            onAction={() => router.push(`/review/${id}`)}
          />
          <Row gap={spacing.sm}>
            <Ionicons name="star" size={22} color={colors.premium} />
            <Txt variant="title">{rating(reviews.data?.pages[0]?.averageRating ?? c.averageRating)}</Txt>
            <Txt muted>· {plural(reviewCount, 'review')}</Txt>
          </Row>
          {reviewList.map((r) => (
            <Card key={r.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt variant="bodyStrong">{r.userName ?? 'Student'}</Txt>
                <Stars value={r.rating} size={14} />
              </Row>
              {r.comment ? <Txt style={{ marginTop: spacing.xs }}>{r.comment}</Txt> : null}
              <Txt variant="small" muted style={{ marginTop: spacing.xs }}>
                {date(r.updatedAt)}
              </Txt>
            </Card>
          ))}
          {reviews.data && !reviewList.length ? <Txt muted>No reviews yet.</Txt> : null}
          {reviews.hasNextPage ? (
            <Button title="More reviews" variant="outline" size="sm" loading={reviews.isFetchingNextPage} onPress={() => reviews.fetchNextPage()} />
          ) : null}
        </View>
      </Screen>
    </>
  );
}
