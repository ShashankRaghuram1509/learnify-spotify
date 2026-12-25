import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { worldFor } from '@/components/art';
import { Chapter, LessonRow, lessonIcon } from '@/components/course';
import { Markdown } from '@/components/Markdown';
import { CourseFinished, Stamp } from '@/components/moments';
import { LessonRuler, LightStatusBar, stageHeader } from '@/components/stage';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  ListRow,
  Loading,
  ProgressBar,
  Row,
  SectionHeader,
  Txt,
} from '@/components/ui';
import { VideoPlayer } from '@/components/VideoPlayer';
import { api, ApiError } from '@/lib/api';
import { hasMentoring, useAuth, useUser } from '@/lib/auth';
import { useToast } from '@/lib/feedback';
import { openUrl } from '@/lib/files';
import { dueLabel, duration } from '@/lib/format';
import { useContentWidth } from '@/lib/layout';
import { keys, useAssistantStatus, useCourseAssignments, useCourseContent, useEnrollment } from '@/lib/queries';
import type { EnrollmentDetail, LessonContent } from '@/lib/types';
import { fonts, radius, spacing, useTheme } from '@/theme';

export default function LearnScreen() {
  const { id, lesson: lessonParam } = useLocalSearchParams<{ id: string; lesson?: string }>();
  const { role } = useAuth();
  const user = useUser();
  const assistant = useAssistantStatus();
  const { colors } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const wide = useContentWidth() >= 860;
  const student = role === 'student';

  const content = useCourseContent(id);
  const enrollment = useEnrollment(id, student);
  const assignments = useCourseAssignments(id, !student || !!enrollment.data);
  const [selected, setSelected] = useState<string | null>(lessonParam ?? null);
  const [certificate, setCertificate] = useState<string | null>(null);
  // The lesson that was finished a moment ago: its stamp comes down before the next lesson opens.
  const [stamped, setStamped] = useState<string | null>(null);
  const turn = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(turn.current), []);
  const open = (lessonId: string) => {
    clearTimeout(turn.current);
    setStamped(null);
    setSelected(lessonId);
  };

  const lessons = useMemo(() => content.data?.modules.flatMap((m) => m.lessons) ?? [], [content.data]);
  const done = useMemo(() => new Set(enrollment.data?.completedLessonIds ?? []), [enrollment.data]);
  const current: LessonContent | undefined =
    lessons.find((l) => l.id === selected) ?? lessons.find((l) => !done.has(l.id)) ?? lessons[0];
  const index = current ? lessons.findIndex((l) => l.id === current.id) : -1;
  const next = index >= 0 ? lessons[index + 1] : undefined;
  const e = enrollment.data?.enrollment;

  const toggle = useMutation({
    mutationFn: (lesson: LessonContent) =>
      done.has(lesson.id)
        ? api.delete<EnrollmentDetail>(`/api/enrollments/me/courses/${id}/lessons/${lesson.id}/complete`)
        : api.post<EnrollmentDetail>(`/api/enrollments/me/courses/${id}/lessons/${lesson.id}/complete`),
    onSuccess: (detail, lesson) => {
      const hadCertificate = !!enrollment.data?.enrollment.certificateId;
      queryClient.setQueryData(keys.enrollment(id), detail);
      queryClient.invalidateQueries({ queryKey: keys.enrollments });
      if (!detail.completedLessonIds.includes(lesson.id)) return;
      // Stay on this lesson, even where the first open one is shown.
      setSelected(lesson.id);
      setStamped(lesson.id);
      if (!hadCertificate && detail.enrollment.certificateId) {
        queryClient.invalidateQueries({ queryKey: keys.certificates });
        turn.current = setTimeout(() => setCertificate(detail.enrollment.certificateNumber), 900);
      } else if (next) {
        turn.current = setTimeout(() => open(next.id), 1300);
      }
    },
    onError: toast.error,
  });

  const reportMinute = useCallback(() => {
    if (student && current) {
      api.post(`/api/enrollments/me/courses/${id}/watch`, { lessonId: current.id, minutes: 1 }).catch(() => undefined);
    }
  }, [student, current, id]);

  if (content.isLoading || (student && enrollment.isLoading)) return <Loading />;
  if (!content.data) {
    if (content.error instanceof ApiError && (content.error.status === 403 || content.error.status === 402)) {
      return (
        <EmptyState
          icon="lock-closed-outline"
          title="Enroll to start learning"
          message={content.error.message}
          action="See the course"
          onAction={() => router.replace(`/course/${id}`)}
        />
      );
    }
    return <ErrorState error={content.error} onRetry={() => content.refetch()} />;
  }
  const data = content.data;
  const world = worldFor(id);
  const isDone = !!current && done.has(current.id);
  const module = current ? data.modules.find((m) => m.lessons.some((l) => l.id === current.id)) : undefined;
  const side = wide ? spacing.xxl : spacing.lg;

  const band = current ? (
    <View style={{ backgroundColor: world.base }}>
      <View style={{ paddingHorizontal: side, paddingTop: wide ? 4 : 0, paddingBottom: wide ? 26 : 18, gap: 6, maxWidth: 1280 + 2 * spacing.xl, width: '100%', alignSelf: 'center' }}>
        <Txt variant="smallStrong" color={world.pale} numberOfLines={1}>
          {data.title}
        </Txt>
        <Txt color="#FFFFFF" accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: wide ? 44 : 30, lineHeight: wide ? 45 : 32, letterSpacing: wide ? -1.1 : -0.6 }}>
          {current.title}
        </Txt>
        <Txt variant="small" color={world.pale}>
          Lesson {index + 1} of {lessons.length}
          {module ? ` · ${module.title}` : ''}
          {current.durationMinutes ? ` · ${duration(current.durationMinutes)}` : ''}
        </Txt>
      </View>
      <LessonRuler done={lessons.map((l) => done.has(l.id))} at={index} label={student ? undefined : `Lesson ${index + 1} of ${lessons.length}`} />
    </View>
  ) : null;

  const viewer = current ? (
    <View style={{ gap: spacing.lg }}>
      <LessonViewer lesson={current} wide={wide} onWatchedMinute={reportMinute} onExpired={() => content.refetch()} />
      <View style={{ paddingHorizontal: wide ? 0 : spacing.lg, gap: spacing.md }}>
        {student || assistant.data?.available ? (
          <Row gap={spacing.sm} wrap>
            {assistant.data?.available ? (
              <Button
                title="Ask about this lesson"
                icon="sparkles-outline"
                variant="outline"
                size="sm"
                onPress={() =>
                  router.push({ pathname: '/assistant/[id]', params: { id: 'new', courseId: id, lessonId: current.id, lesson: current.title } })
                }
              />
            ) : null}
            {student && data.teacherId ? (
              <Button
                title="Ask the instructor"
                icon="chatbubble-outline"
                variant="outline"
                size="sm"
                onPress={() =>
                  hasMentoring(user) ? router.push({ pathname: '/chat/new', params: { userId: data.teacherId } }) : router.push('/plans')
                }
              />
            ) : null}
          </Row>
        ) : null}
        {student ? (
          <Row gap={spacing.lg} wrap style={{ minHeight: 64 }}>
            {isDone ? (
              <>
                <View accessible accessibilityLabel="This lesson is done" accessibilityLiveRegion="polite">
                  <Stamp key={current.id} label="Done" fresh={stamped === current.id} />
                </View>
                {next ? <Button title="Next lesson" icon="arrow-forward" size="lg" onPress={() => open(next.id)} /> : null}
                <Button title="Not done yet" variant="ghost" loading={toggle.isPending} onPress={() => { clearTimeout(turn.current); toggle.mutate(current); }} />
              </>
            ) : (
              <>
                <Button
                  title="Mark as done"
                  icon="checkmark-circle-outline"
                  loading={toggle.isPending}
                  onPress={() => toggle.mutate(current)}
                  size="lg"
                  style={{ flexGrow: wide ? 0 : 1, paddingHorizontal: 30 }}
                />
                {next ? <Button title="Next" icon="arrow-forward" variant="outline" size="lg" onPress={() => open(next.id)} /> : null}
              </>
            )}
          </Row>
        ) : (
          <Txt variant="small" muted>
            This is a preview. Progress is counted for students only.
          </Txt>
        )}
      </View>
    </View>
  ) : (
    <EmptyState icon="construct-outline" title="No lessons yet" message="The instructor hasn't added lessons to this course." />
  );

  const sidebar = (
    <View style={{ gap: spacing.lg, paddingHorizontal: wide ? 0 : spacing.lg }}>
      {e ? (
        <Card>
          <Row style={{ justifyContent: 'space-between', marginBottom: spacing.sm }}>
            <Txt variant="h3">Your progress</Txt>
            <Txt variant="h2" style={{ fontVariant: ['tabular-nums'] }}>
              {Math.round(e.combinedProgress)}%
            </Txt>
          </Row>
          <ProgressBar value={e.combinedProgress} height={14} />
          <Txt variant="small" muted style={{ marginTop: spacing.sm }}>
            {done.size} of {lessons.length} lessons
            {e.testProgressBonus ? ` · +${e.testProgressBonus}% from tests` : ''}
            {e.certificateNumber ? ` · Certificate ${e.certificateNumber}` : ''}
          </Txt>
        </Card>
      ) : null}

      <View style={{ gap: spacing.md }}>
        {data.modules.map((m, n) => (
          <Chapter key={m.id} number={n + 1} title={m.title} world={world}>
            {m.lessons.map((l) => (
              <LessonRow
                key={l.id}
                title={l.title}
                type={l.contentType}
                minutes={l.durationMinutes}
                done={done.has(l.id)}
                active={current?.id === l.id}
                onPress={() => open(l.id)}
              />
            ))}
          </Chapter>
        ))}
      </View>

      {data.resources.length ? (
        <>
          <SectionHeader title="Files and links" />
          <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
            {data.resources.map((r) => (
              <ListRow
                key={r.id}
                icon={r.resourceType === 'link' ? 'link-outline' : 'download-outline'}
                tone="info"
                title={r.title}
                subtitle={r.description}
                onPress={r.url ? () => openUrl(r.url!) : undefined}
              />
            ))}
          </Card>
        </>
      ) : null}

      {assignments.data?.length ? (
        <>
          <SectionHeader title="Assignments and tests" />
          <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
            {assignments.data.map((a) => (
              <ListRow
                key={a.id}
                icon={a.type === 'test' ? 'timer-outline' : 'create-outline'}
                title={a.title}
                subtitle={dueLabel(a.dueDate)?.text ?? (a.type === 'test' ? (a.durationMinutes ? `${a.durationMinutes} minutes` : 'No time limit') : 'No deadline')}
                onPress={() => router.push(a.type === 'test' ? `/test/${a.id}` : `/assignment/${a.id}`)}
              />
            ))}
          </Card>
        </>
      ) : null}

      {student && e ? (
        <Button title="Rate this course" variant="outline" icon="star-outline" onPress={() => router.push(`/review/${id}`)} />
      ) : null}
    </View>
  );

  return (
    <>
      <Stack.Screen options={stageHeader(world)} />
      <LightStatusBar />
      {certificate ? (
        <CourseFinished
          world={world}
          title={data.title}
          certificate={certificate}
          onClose={() => setCertificate(null)}
          onOpen={() => {
            setCertificate(null);
            router.push('/certificates');
          }}
        />
      ) : null}
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
        {band}
        {wide ? (
          <View style={{ flexDirection: 'row', gap: spacing.xl, padding: spacing.xxl, maxWidth: 1280 + 2 * spacing.xl, width: '100%', alignSelf: 'center' }}>
            <View style={{ flex: 2 }}>{viewer}</View>
            <View style={{ flex: 1, minWidth: 320 }}>{sidebar}</View>
          </View>
        ) : (
          <View style={{ gap: spacing.xl }}>
            {viewer}
            {sidebar}
          </View>
        )}
      </ScrollView>
    </>
  );
}

/** The title of the lesson stands above it already, so a first line that only repeats it is left out. */
function withoutTitle(text: string | null, title: string): string {
  const [first = '', ...rest] = (text ?? '').trimStart().split(/\r?\n/);
  return /^#+\s/.test(first) && first.replace(/^#+\s*/, '').trim() === title.trim() ? rest.join('\n').trimStart() : (text ?? '');
}

function LessonViewer({
  lesson,
  wide,
  onWatchedMinute,
  onExpired,
}: {
  lesson: LessonContent;
  /** Beside the list of lessons: the page around it has its own margins. */
  wide: boolean;
  onWatchedMinute: () => void;
  onExpired: () => Promise<unknown>;
}) {
  const { colors } = useTheme();
  const margins = { paddingHorizontal: wide ? 0 : spacing.lg, paddingTop: wide ? 0 : spacing.sm };
  if (lesson.contentType === 'video' && lesson.contentUrl) {
    return (
      <View style={wide ? { borderRadius: radius.lg, overflow: 'hidden' } : null}>
        <VideoPlayer key={lesson.id} uri={lesson.contentUrl} onWatchedMinute={onWatchedMinute} onExpired={onExpired} />
      </View>
    );
  }
  if (lesson.contentType === 'text') {
    return (
      <View style={margins}>
        <Card style={{ padding: wide ? spacing.xxl : 20 }}>
          <Markdown text={withoutTitle(lesson.contentText, lesson.title) || 'This lesson is empty.'} />
        </Card>
      </View>
    );
  }
  const url = lesson.contentUrl;
  return (
    <View style={margins}>
      <Card style={{ alignItems: 'center', gap: spacing.md, paddingVertical: 48 }}>
        <Ionicons name={lessonIcon[lesson.contentType]} size={44} color={colors.primary} />
        <Txt variant="h2" center>
          {lesson.contentType === 'pdf' ? 'This lesson is a PDF' : lesson.contentType === 'video' ? 'This lesson is a video' : 'This lesson is on another website'}
        </Txt>
        {url ? (
          <Button
            title={lesson.contentType === 'pdf' ? 'Open the PDF' : 'Open the link'}
            icon="open-outline"
            onPress={() => openUrl(url)}
          />
        ) : (
          <Txt muted>The instructor hasn’t added it yet.</Txt>
        )}
      </Card>
    </View>
  );
}
