import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { router, Stack, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { AttachmentButton, GradeCard } from '@/components/assessment';
import { Markdown } from '@/components/Markdown';
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Field, ListRow, Loading, Row, Screen, SectionHeader, Txt } from '@/components/ui';
import { api, ApiError, errorMessage, serverNow } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { loadDraft, removeDraft, saveDraft } from '@/lib/drafts';
import { confirm, useToast } from '@/lib/feedback';
import { clock, date, dateTime, plural } from '@/lib/format';
import { enterFullscreen, exitFullscreen, useProctoring } from '@/lib/proctoring';
import { keys, useAssignment, useMyAssignments, useMySubmissions } from '@/lib/queries';
import type { Submission } from '@/lib/types';
import { radius, spacing, useTheme } from '@/theme';

const FAIL_THRESHOLD = 10;
/** How long after the time limit the server still accepts the answers. */
const GRACE_MS = 2 * 60_000;

interface Answers {
  content: string;
  linkUrl: string;
}

const isLink = (text: string) => /^https?:\/\/\S+$/i.test(text.trim());

/** Android blocks screenshots and recordings while mounted; iOS hides the screen from recordings. */
function PreventCapture() {
  usePreventScreenCapture('learnify-test');
  return null;
}

export default function TestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const { colors } = useTheme();
  const toast = useToast();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const student = role === 'student';

  const assignment = useAssignment(id);
  const attempts = useMySubmissions(id);
  const overview = useMyAssignments(student);
  const blockedUntil = overview.data?.find((x) => x.assignment.id === id)?.blockedUntil ?? null;

  const [attempt, setAttempt] = useState<Submission | null>(null);
  const [result, setResult] = useState<Submission | null>(null);
  const [answer, setAnswer] = useState('');
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [unsent, setUnsent] = useState<string | null>(null);
  const [now, setNow] = useState(serverNow);
  const [leaving, setLeaving] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null);
  const autoSubmitted = useRef(false);
  // What the server has; the timer below sends the rest.
  const saved = useRef('');

  const running = !!attempt && !result;
  const proctored = running && !!assignment.data?.proctoringEnabled;
  const { violations, lastEvent } = useProctoring(attempt?.id ?? null, proctored, attempt?.violationCount ?? 0);

  const refreshLists = () => {
    queryClient.invalidateQueries({ queryKey: keys.mySubmissions(id) });
    queryClient.invalidateQueries({ queryKey: keys.myAssignments });
  };

  const start = useMutation({
    mutationFn: () => api.post<Submission>(`/api/assignments/${id}/attempts`),
    onSuccess: async (s) => {
      autoSubmitted.current = false;
      const onServer: Answers = { content: s.content ?? '', linkUrl: s.linkUrl ?? '' };
      // The copy on this device is newer when the app closed before the last save went through.
      const answers = (await loadDraft<Answers>(`attempt.${s.id}`)) ?? onServer;
      saved.current = JSON.stringify(onServer);
      setNow(serverNow());
      setAnswer(answers.content);
      setLink(answers.linkUrl);
      setUnsent(null);
      setLeaving(null);
      setAttempt(s);
      // The questions are sent only once an attempt is running.
      queryClient.invalidateQueries({ queryKey: keys.assignment(id) });
    },
    onError: (error) => {
      exitFullscreen();
      toast.error(error);
      refreshLists();
    },
  });

  const submit = useMutation({
    mutationFn: async (s: Submission) => {
      try {
        return await api.post<Submission>(`/api/submissions/${s.id}/submit`, {
          content: answer,
          // Never let a half-typed link stop the answers from being handed in.
          linkUrl: isLink(link) ? link.trim() : '',
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          // Already closed: the server handed in what it had saved. Show that, not what is on screen.
          const mine = await api.get<Submission[]>(`/api/assignments/${id}/submissions/me`);
          const closed = mine.find((x) => x.id === s.id);
          if (closed) {
            const same = (closed.content ?? '').trim() === answer.trim();
            setUnsent(same || !answer.trim() ? null : answer);
            return closed;
          }
        }
        throw error;
      }
    },
    onSuccess: (s) => {
      removeDraft(`attempt.${s.id}`);
      setResult(s);
      exitFullscreen();
      refreshLists();
    },
    onError: (error) => {
      if (!autoSubmitted.current) toast.error(error);
    },
  });

  // Tick once a second while the test runs; the countdown is measured against the server's clock.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  const deadline = attempt?.deadlineAt ? new Date(attempt.deadlineAt).getTime() : null;
  const remaining = running && deadline !== null ? Math.max(0, Math.round((deadline - now) / 1000)) : null;

  // Keep every answer on this device at once, and on the server every few seconds.
  const attemptId = running ? attempt.id : null;
  useEffect(() => {
    if (!attemptId) return;
    const answers: Answers = { content: answer, linkUrl: link };
    saveDraft(`attempt.${attemptId}`, answers);
    const text = JSON.stringify(answers);
    if (text === saved.current) return;
    const timer = setTimeout(() => {
      api
        .put(`/api/submissions/${attemptId}/draft`, { content: answer, linkUrl: isLink(link) ? link.trim() : '' })
        .then(() => {
          saved.current = text;
        })
        .catch(() => undefined); // still on this device; the next change or the submit sends it
    }, 3000);
    return () => clearTimeout(timer);
  }, [attemptId, answer, link]);

  // Hand in automatically when time is up, again and again while the network is down and the server still accepts it.
  const { mutate: submitAttempt, isPending: submitting, failureCount, error: submitError } = submit;
  const timeUp = remaining === 0;
  const tooLate = deadline !== null && now > deadline + GRACE_MS;
  useEffect(() => {
    if (!timeUp || !attempt || submitting) return;
    if (!autoSubmitted.current) {
      autoSubmitted.current = true;
      toast.show('Time’s up — submitting your answers');
      submitAttempt(attempt);
      return;
    }
    const timer = setTimeout(() => submitAttempt(attempt), tooLate ? 20_000 : 3_000);
    return () => clearTimeout(timer);
  }, [timeUp, tooLate, attempt, submitting, failureCount, submitError, toast, submitAttempt]);

  usePreventRemove(running && !leaving, ({ data }) => {
    confirm('Leave the test?', 'The timer keeps running, and your answers are submitted when time runs out.', 'Leave', true).then(
      (leave) => leave && setLeaving(data.action),
    );
  });
  useEffect(() => {
    // Only now has the guard above been lifted.
    if (leaving) navigation.dispatch(leaving);
  }, [leaving, navigation]);

  if (assignment.isLoading || attempts.isLoading) return <Loading />;
  if (!assignment.data) return <ErrorState error={assignment.error} onRetry={() => assignment.refetch()} />;
  const a = assignment.data;
  const past = attempts.data ?? [];
  const inProgress = past.find((s) => s.status === 'in_progress');
  const used = past.length;
  const attemptsLeft = a.maxAttempts == null ? null : Math.max(0, a.maxAttempts - used);
  const blocked = !!blockedUntil && new Date(blockedUntil).getTime() > now;

  const begin = () => {
    if (a.proctoringEnabled) enterFullscreen(); // needs the tap that starts the test
    start.mutate();
  };

  const handIn = async () => {
    if (!attempt) return;
    if (link.trim() && !isLink(link)) {
      setLinkError('Links must start with https://');
      return;
    }
    setLinkError(null);
    const message = answer.trim() || link.trim() ? "You can't change them after submitting." : "You haven't written an answer yet.";
    if (await confirm('Submit your answers?', message, 'Submit')) {
      submit.mutate(attempt);
    }
  };

  // ---------- Finished ----------
  if (result) {
    const failed = a.proctoringEnabled && Math.max(violations, result.violationCount) >= FAIL_THRESHOLD;
    return (
      <Screen contentStyle={{ maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Stack.Screen options={{ title: a.title, gestureEnabled: true }} />
        <EmptyState
          icon={failed ? 'alert-circle-outline' : 'checkmark-done-circle-outline'}
          title={failed ? 'Submitted — attempt failed' : 'Test submitted'}
          message={
            failed
              ? `This attempt had ${Math.max(violations, result.violationCount)} proctoring warnings, so it counts as a failed attempt. Three failed attempts block the test for 10 days.`
              : 'Your instructor will grade it. You will see your marks under Tasks.'
          }
        />
        {result.late ? <Banner tone="warning" icon="time-outline" title="Submitted after the time limit" /> : null}
        {unsent ? (
          <Banner
            tone="warning"
            icon="cloud-offline-outline"
            title="Your last changes didn’t arrive in time"
            message="The attempt closed with the answers saved before that. Here is what you had written, in case your instructor asks for it:"
          >
            <Txt selectable>{unsent}</Txt>
          </Banner>
        ) : null}
        <Button title="Back to tasks" onPress={() => router.replace('/tasks')} />
      </Screen>
    );
  }

  // ---------- In progress ----------
  if (running && attempt) {
    const low = remaining !== null && remaining <= 60;
    return (
      <View style={{ flex: 1 }}>
        <Stack.Screen options={{ title: a.title, gestureEnabled: false }} />
        {proctored && Platform.OS !== 'web' ? <PreventCapture /> : null}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            backgroundColor: low ? colors.dangerSoft : colors.surface,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <Row gap={spacing.sm}>
            <Ionicons name="timer-outline" size={22} color={low ? colors.danger : colors.text} />
            <Txt variant="title" color={low ? colors.danger : colors.text} style={{ fontVariant: ['tabular-nums'] }}>
              {remaining === null ? '—' : clock(remaining)}
            </Txt>
          </Row>
          {a.proctoringEnabled ? (
            <Badge
              label={`Warnings ${violations}/${FAIL_THRESHOLD}`}
              tone={violations >= FAIL_THRESHOLD ? 'danger' : violations >= 5 ? 'warning' : 'neutral'}
              icon="eye-outline"
            />
          ) : null}
        </View>
        <Screen
          contentStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center' }}
          footer={<Button title="Submit answers" icon="send" size="lg" loading={submit.isPending} onPress={handIn} />}
        >
          {timeUp && submitError ? (
            <Banner
              tone="danger"
              icon="cloud-offline-outline"
              title="Your answers haven’t been handed in yet"
              message={`${errorMessage(submitError)} Keep this screen open: Learnify keeps trying, and your answers are saved on this device.`}
            />
          ) : null}
          {a.proctoringEnabled && lastEvent ? (
            <Banner
              tone={violations >= FAIL_THRESHOLD ? 'danger' : 'warning'}
              icon="warning-outline"
              title={violations >= FAIL_THRESHOLD ? 'This attempt will count as failed' : 'Stay on this screen'}
              message={`Recorded: ${lastEvent.replaceAll('_', ' ')}. At ${FAIL_THRESHOLD} warnings the attempt fails.`}
            />
          ) : null}
          {a.description ? (
            <Card>
              <Markdown text={a.description} />
            </Card>
          ) : null}
          <AttachmentButton assignment={a} />
          <Field
            label="Your answer"
            value={answer}
            onChangeText={setAnswer}
            multiline
            editable={!timeUp}
            placeholder={a.attachmentLink ? 'Optional notes, e.g. your form confirmation' : 'Write your answers here'}
            style={{ minHeight: 220 }}
            contextMenuHidden={a.proctoringEnabled}
          />
          <Field
            label="Link (optional)"
            value={link}
            onChangeText={setLink}
            autoCapitalize="none"
            keyboardType="url"
            placeholder="https://…"
            error={linkError}
          />
          <Txt variant="small" muted>
            Started {dateTime(attempt.startedAt)} · attempt {attempt.attemptNumber}
          </Txt>
        </Screen>
      </View>
    );
  }

  // ---------- Before starting ----------
  const canStart = student && !blocked && (attemptsLeft === null || attemptsLeft > 0 || !!inProgress);
  return (
    <Screen
      contentStyle={{ maxWidth: 720, width: '100%', alignSelf: 'center' }}
      refreshing={attempts.isRefetching}
      onRefresh={() => {
        attempts.refetch();
        overview.refetch();
      }}
      footer={
        student ? (
          <Button
            title={inProgress ? 'Resume attempt' : 'Start test'}
            icon="play"
            size="lg"
            disabled={!canStart}
            loading={start.isPending}
            onPress={begin}
          />
        ) : (
          <Button title="View submissions" icon="people-outline" onPress={() => router.push(`/teach/submissions/${a.id}`)} />
        )
      }
    >
      <Stack.Screen options={{ title: a.title, gestureEnabled: true }} />
      <View style={{ gap: spacing.sm }}>
        <Row gap={spacing.sm} wrap>
          <Badge label="Timed test" tone="info" icon="timer-outline" />
          {a.durationMinutes ? <Badge label={`${a.durationMinutes} minutes`} /> : null}
          <Badge label={`${a.totalMarks} marks`} />
          {a.proctoringEnabled ? <Badge label="Proctored" tone="warning" icon="eye-outline" /> : null}
        </Row>
        <Txt variant="title">{a.title}</Txt>
        <Txt variant="small" muted>
          {a.courseTitle}
          {a.dueDate ? ` · available until ${dateTime(a.dueDate)}` : ''}
        </Txt>
      </View>

      {blocked ? (
        <Banner
          tone="danger"
          icon="lock-closed-outline"
          title={`Blocked until ${date(blockedUntil)}`}
          message="Three attempts ended with too many proctoring warnings."
        />
      ) : null}
      {attemptsLeft === 0 && !inProgress ? <Banner tone="warning" icon="alert-circle-outline" title="You have used all your attempts" /> : null}

      <Card style={{ gap: spacing.md }}>
        <Txt variant="h3">Before you start</Txt>
        <Rule icon="timer-outline" text={a.durationMinutes ? `You get ${a.durationMinutes} minutes. The timer starts when you tap Start and keeps running if you leave.` : 'There is no time limit.'} />
        <Rule icon="cloud-upload-outline" text="Your answers are saved while you write and handed in automatically when time runs out." />
        {a.maxAttempts ? <Rule icon="repeat-outline" text={`${attemptsLeft} of ${plural(a.maxAttempts, 'attempt')} left.`} /> : <Rule icon="repeat-outline" text="You can retake this test." />}
        {a.proctoringEnabled ? (
          <Rule
            icon="eye-outline"
            text={
              Platform.OS === 'web'
                ? 'This test is proctored: it opens full screen, and switching tabs or windows, copying, pasting or leaving full screen each count as a warning.'
                : 'This test is proctored: leaving the app or taking a screenshot counts as a warning, and screen capture is blocked.'
            }
          />
        ) : null}
        {a.proctoringEnabled ? (
          <Rule icon="warning-outline" text="10 warnings fail the attempt. After 3 failed attempts the test is locked for 10 days." danger />
        ) : null}
      </Card>

      {past.length ? (
        <>
          <SectionHeader title="Your attempts" />
          {past.map((s) => (
            <View key={s.id} style={{ gap: spacing.sm }}>
              <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
                <ListRow
                  icon={s.status === 'graded' ? 'school-outline' : s.status === 'in_progress' ? 'hourglass-outline' : 'checkmark-outline'}
                  tone={s.status === 'graded' ? 'success' : s.status === 'in_progress' ? 'info' : 'neutral'}
                  title={`Attempt ${s.attemptNumber}`}
                  subtitle={[
                    s.status === 'in_progress' ? 'In progress' : `Submitted ${dateTime(s.submittedAt)}`,
                    a.proctoringEnabled ? plural(s.violationCount, 'warning') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  right={s.status === 'graded' ? <Badge label={`${s.marksObtained}/${a.totalMarks}`} tone="success" /> : null}
                />
              </Card>
              <GradeCard submission={s} />
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function Rule({ icon, text, danger }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string; danger?: boolean }) {
  const { colors } = useTheme();
  return (
    <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
      <View style={{ width: 28, height: 28, borderRadius: radius.sm, backgroundColor: danger ? colors.dangerSoft : colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={16} color={danger ? colors.danger : colors.textMuted} />
      </View>
      <Txt style={{ flex: 1 }}>{text}</Txt>
    </Row>
  );
}
