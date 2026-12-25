import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Book, LessonRow } from '@/components/course';
import { Markdown } from '@/components/Markdown';
import { Badge, Button, Card, ErrorState, Loading, ProgressBar, Row, Screen, SectionHeader, Stars, Txt } from '@/components/ui';
import { VideoPlayer } from '@/components/VideoPlayer';
import { api, ApiError } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { checkout } from '@/lib/checkout';
import { useToast } from '@/lib/feedback';
import { date, duration, isPaid, money, plural, priceLabel, rating } from '@/lib/format';
import { useContentWidth } from '@/lib/layout';
import { keys, useCourse, useEnrollment, useMyReview, usePurchase, useReviews } from '@/lib/queries';
import type { Enrollment } from '@/lib/types';
import { spacing } from '@/theme';

export default function CourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useUser();
  const { role } = useAuth();
  const wide = useContentWidth() >= 820;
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
  const average = reviews.data?.pages[0]?.averageRating ?? c.averageRating;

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
        title={enrollment.data!.enrollment.completedAt ? 'Open the lessons again' : enrollment.data!.enrollment.combinedProgress > 0 ? 'Continue' : 'Start the first lesson'}
        icon="play"
        size="lg"
        onPress={() => router.push(`/learn/${id}`)}
      />
    );
  } else if (hasAccess) {
    footer = (
      <Button
        title={paid && !purchase.data?.purchased ? 'Enroll with your plan' : paid ? 'Enroll' : 'Enroll for free'}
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
        <Button title="Or get every course with a plan" variant="ghost" size="sm" onPress={() => router.push('/plans')} />
      </View>
    );
  }

  const facts = [plural(c.lessonCount, 'lesson'), c.totalMinutes ? duration(c.totalMinutes) : null].filter(Boolean).join(' · ');
  const progress = enrolled ? (
    <View style={{ gap: 6 }}>
      <ProgressBar value={enrollment.data!.enrollment.combinedProgress} />
      <Txt variant="small" muted>
        {enrollment.data!.enrollment.completedAt
          ? `Finished on ${date(enrollment.data!.enrollment.completedAt)}`
          : `${Math.round(enrollment.data!.enrollment.combinedProgress)}% done, enrolled since ${date(enrollment.data!.enrollment.enrolledAt)}`}
      </Txt>
    </View>
  ) : null;

  const intro = (
    <View style={{ gap: spacing.md, flex: 1 }}>
      <Txt variant={wide ? 'display' : 'title'} accessibilityRole="header">
        {c.title}
      </Txt>
      {c.teacherName ? <Txt muted>by {c.teacherName}</Txt> : null}
      <Row gap={spacing.sm} wrap>
        {c.averageRating != null ? <Stars value={c.averageRating} size={16} /> : null}
        <Txt variant="small" muted>
          {c.averageRating != null ? `${rating(c.averageRating)} from ${plural(reviewCount, 'review')}` : 'No reviews yet'}
        </Txt>
      </Row>
      {!c.published ? <Badge label="Not published yet" tone="warning" /> : null}
    </View>
  );

  const body = (
    <>
      {showIntro && c.videoUrl ? <VideoPlayer uri={c.videoUrl} /> : null}
      {c.videoUrl && !showIntro ? (
        <Button title="Watch the introduction" variant="secondary" icon="play-circle-outline" onPress={() => setShowIntro(true)} style={{ alignSelf: wide ? 'flex-start' : 'stretch' }} />
      ) : null}
      {c.description ? <Markdown text={c.description} /> : null}
      {c.categories.length || c.tags.length ? (
        <Row gap={6} wrap>
          {c.categories.map((cat) => (
            <Badge key={cat.id} label={cat.name} tone="primary" />
          ))}
          {c.tags.map((tag) => (
            <Badge key={tag} label={tag} />
          ))}
        </Row>
      ) : null}

      <SectionHeader title="What's inside" />
      {c.modules.length ? (
        <Card padded={false} style={{ paddingVertical: spacing.sm }}>
          {c.modules.map((m) => (
            <View key={m.id} style={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.md }}>
              <Txt variant="h3" style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: 4 }}>
                {m.title}
              </Txt>
              {m.lessons.map((l) => (
                <LessonRow key={l.id} title={l.title} type={l.contentType} minutes={l.durationMinutes} locked={!enrolled && !owner} />
              ))}
              {!m.lessons.length ? (
                <Txt variant="small" muted style={{ padding: spacing.md }}>
                  Lessons are on their way
                </Txt>
              ) : null}
            </View>
          ))}
        </Card>
      ) : (
        <Txt muted>The instructor is still preparing the lessons.</Txt>
      )}

      <SectionHeader
        title="Reviews"
        action={enrolled && !owner ? (myReview.data ? 'Edit your review' : 'Write a review') : undefined}
        onAction={() => router.push(`/review/${id}`)}
      />
      {reviewList.length ? (
        <Card style={{ gap: spacing.lg }}>
          <Row gap={spacing.md}>
            <Txt variant="display">{rating(average)}</Txt>
            <View style={{ gap: 2 }}>
              <Stars value={average ?? 0} size={18} />
              <Txt variant="small" muted>
                {plural(reviewCount, 'review')}
              </Txt>
            </View>
          </Row>
          {reviewList.map((r) => (
            <View key={r.id} style={{ gap: 3 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt variant="bodyStrong" style={{ flex: 1 }}>
                  {r.userName ?? 'Student'}
                </Txt>
                <Stars value={r.rating} size={14} />
              </Row>
              {r.comment ? <Txt>{r.comment}</Txt> : null}
              <Txt variant="small" muted>
                {date(r.updatedAt)}
              </Txt>
            </View>
          ))}
        </Card>
      ) : reviews.data ? (
        <Txt muted>{enrolled && !owner ? 'No reviews yet. Yours would be the first.' : 'No reviews yet.'}</Txt>
      ) : null}
      {reviews.hasNextPage ? (
        <Button title="More reviews" variant="outline" size="sm" loading={reviews.isFetchingNextPage} onPress={() => reviews.fetchNextPage()} />
      ) : null}
    </>
  );

  // On a wide window the book stays on the left with its price and button; on a phone the button is pinned below.
  return (
    <>
      <Stack.Screen options={{ title: wide ? '' : 'Course' }} />
      <Screen footer={wide ? undefined : footer} onRefresh={() => course.refetch()} refreshing={course.isRefetching}>
        {wide ? (
          <View style={{ flexDirection: 'row', gap: 44, alignItems: 'flex-start', maxWidth: 1080, width: '100%', alignSelf: 'center', paddingBottom: spacing.xxl }}>
            <View style={{ width: 268, gap: spacing.lg }}>
              <Book id={c.id} title={c.title} width={268} author={c.teacherName} thumbnailUrl={c.thumbnailUrl} />
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt variant="title">{priceLabel(c)}</Txt>
                <Txt variant="small" muted style={{ textAlign: 'right', flexShrink: 1 }}>
                  {facts}
                </Txt>
              </Row>
              {progress}
              {footer}
            </View>
            <View style={{ flex: 1, gap: spacing.lg, minWidth: 0 }}>
              {intro}
              {body}
            </View>
          </View>
        ) : (
          <View style={{ gap: spacing.lg, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
            <Row gap={20} style={{ alignItems: 'flex-start' }}>
              <Book id={c.id} title={c.title} thumbnailUrl={c.thumbnailUrl} label={false} width={104} />
              {intro}
            </Row>
            <Row gap={spacing.md} style={{ justifyContent: 'space-between' }}>
              <Txt variant="h2">{priceLabel(c)}</Txt>
              <Txt variant="small" muted style={{ textAlign: 'right', flexShrink: 1 }}>
                {facts}
              </Txt>
            </Row>
            {progress}
            {body}
          </View>
        )}
      </Screen>
    </>
  );
}
