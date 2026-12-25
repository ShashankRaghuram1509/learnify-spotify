import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { hash, sceneFor, worldFor } from '@/components/art';
import { Book, Chapter, LessonRow } from '@/components/course';
import { Markdown } from '@/components/Markdown';
import { LessonRuler, LightStatusBar, Stage, stageHeader, StageTitle } from '@/components/stage';
import { Badge, Button, Card, ErrorState, Loading, Row, Screen, SectionHeader, Stars, Txt } from '@/components/ui';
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

  const world = worldFor(c.id);
  const lessons = c.modules.flatMap((m) => m.lessons);
  const mine = enrollment.data?.enrollment;
  const finished = new Set(enrollment.data?.completedLessonIds ?? []);

  // The one next step, on the stage of a wide window or pinned below on a phone.
  const main = { size: 'lg', variant: wide ? 'highlight' : 'primary', style: wide ? { paddingHorizontal: 30 } : undefined } as const;
  let action: React.ReactNode = null;
  let aside: React.ReactNode = null;
  if (owner) {
    action = <Button {...main} title="Manage course" icon="construct-outline" onPress={() => router.push(`/teach/course/${id}`)} />;
    aside = <Button title="Preview" variant="onInk" size="lg" icon="eye-outline" onPress={() => router.push(`/learn/${id}`)} />;
  } else if (role !== 'student') {
    action = null;
  } else if (enrollment.isLoading || (paid && purchase.isLoading)) {
    action = <Button {...main} title="Loading…" loading />;
  } else if (enrolled) {
    action = (
      <Button
        {...main}
        title={mine!.completedAt ? 'Open the lessons again' : mine!.combinedProgress > 0 ? 'Continue' : 'Start the first lesson'}
        icon="play"
        onPress={() => router.push(`/learn/${id}`)}
      />
    );
  } else if (hasAccess) {
    action = (
      <Button
        {...main}
        title={paid && !purchase.data?.purchased ? 'Enroll with your plan' : paid ? 'Enroll' : 'Enroll for free'}
        icon="add-circle-outline"
        loading={enroll.isPending}
        disabled={enrollment.isLoading}
        onPress={() => enroll.mutate()}
      />
    );
  } else {
    action = <Button {...main} title={`Buy for ${money(c.price)}`} icon="cart-outline" loading={buying} onPress={buy} />;
    aside = <Button title="Or every course with a plan" variant="onInk" size="lg" onPress={() => router.push('/plans')} />;
  }
  const watch =
    c.videoUrl && !showIntro ? <Button title="Watch the introduction" variant="onInk" size="lg" icon="play-circle-outline" onPress={() => setShowIntro(true)} /> : null;

  const facts = [
    enrolled || owner ? null : priceLabel(c),
    plural(c.lessonCount, 'lesson'),
    c.totalMinutes ? duration(c.totalMinutes) : null,
    c.averageRating != null ? `${rating(c.averageRating)} stars from ${plural(reviewCount, 'review')}` : null,
  ].filter((fact) => fact !== null);
  const state = mine
    ? mine.completedAt
      ? `You finished it on ${date(mine.completedAt)}`
      : `${Math.round(mine.combinedProgress)}% done, enrolled since ${date(mine.enrolledAt)}`
    : null;

  const stage = (
    <Stage
      world={world}
      scene={sceneFor(c.title, ...c.categories.map((cat) => cat.name))}
      seed={hash(c.id)}
      height={400}
      picture={
        c.thumbnailUrl ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Book id={c.id} title={c.title} thumbnailUrl={c.thumbnailUrl} label={false} width={wide ? 250 : 156} />
          </View>
        ) : undefined
      }
      foot={
        lessons.length ? (
          <LessonRuler done={lessons.map((l) => finished.has(l.id))} label={enrolled ? undefined : `${plural(lessons.length, 'lesson')} in ${plural(c.modules.length, 'module')}`} />
        ) : null
      }
    >
      <StageTitle>{c.title}</StageTitle>
      <View style={{ gap: 4 }}>
        {c.teacherName ? (
          <Txt variant="bodyStrong" color="#FFFFFF">
            Taught by {c.teacherName}
          </Txt>
        ) : null}
        <Txt color={world.pale}>{facts.join(' · ')}</Txt>
        {state ? <Txt color={world.pale}>{state}</Txt> : null}
      </View>
      {!c.published ? <Badge label="Not published yet" tone="warning" /> : null}
      {(wide && action) || aside || watch ? (
        <Row gap={spacing.md} wrap style={{ marginTop: 4 }}>
          {wide ? action : null}
          {aside}
          {watch}
        </Row>
      ) : null}
    </Stage>
  );

  const about =
    c.description || c.categories.length || c.tags.length ? (
      <View style={{ gap: spacing.md }}>
        <SectionHeader title="About this course" />
        {c.description ? <Markdown text={c.description} /> : null}
        <Row gap={6} wrap>
          {c.categories.map((cat) => (
            <Badge key={cat.id} label={cat.name} tone="primary" />
          ))}
          {c.tags.map((tag) => (
            <Badge key={tag} label={tag} />
          ))}
        </Row>
      </View>
    ) : null;

  const contents = (
    <View style={{ gap: spacing.md }}>
      <SectionHeader title="What's inside" />
      {c.modules.length ? (
        c.modules.map((m, n) => (
          <Chapter key={m.id} number={n + 1} title={m.title} world={world}>
            {m.lessons.map((l) => (
              <LessonRow key={l.id} title={l.title} type={l.contentType} minutes={l.durationMinutes} done={finished.has(l.id)} locked={!enrolled && !owner} />
            ))}
            {!m.lessons.length ? (
              <Txt variant="small" muted style={{ padding: spacing.md }}>
                Lessons are on their way
              </Txt>
            ) : null}
          </Chapter>
        ))
      ) : (
        <Txt muted>The instructor is still preparing the lessons.</Txt>
      )}
    </View>
  );

  const opinions = (
    <View style={{ gap: spacing.md }}>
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
    </View>
  );

  return (
    <>
      <Stack.Screen options={stageHeader(world)} />
      <LightStatusBar />
      <Screen
        stage={stage}
        footer={wide ? undefined : action}
        onRefresh={() => course.refetch()}
        refreshing={course.isRefetching}
        contentStyle={{ maxWidth: 1180, width: '100%', alignSelf: 'center', gap: spacing.xl, paddingHorizontal: wide ? spacing.xxl : spacing.lg, paddingVertical: wide ? spacing.xxl : spacing.xl }}
      >
        {showIntro && c.videoUrl ? <VideoPlayer uri={c.videoUrl} /> : null}
        {wide ? (
          <View style={{ flexDirection: 'row', gap: 44, alignItems: 'flex-start' }}>
            <View style={{ flex: 1.5, minWidth: 0 }}>{contents}</View>
            <View style={{ flex: 1, minWidth: 0, gap: spacing.xl }}>
              {about}
              {opinions}
            </View>
          </View>
        ) : (
          <>
            {about}
            {contents}
            {opinions}
          </>
        )}
      </Screen>
    </>
  );
}
