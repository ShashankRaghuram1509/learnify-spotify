import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Badge, Button, Card, column, EmptyState, ErrorState, Field, Loading, Row, Screen, Segmented, type Tone, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { confirm, useToast } from '@/lib/feedback';
import { openUrl } from '@/lib/files';
import { useLiveSessions, useRefreshOnFocus } from '@/lib/queries';
import type { LiveSession, LiveSessionStatus } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

const STATUS: Record<LiveSessionStatus, { label: string; tone: Tone }> = {
  requested: { label: 'Waiting for the instructor', tone: 'warning' },
  scheduled: { label: 'Confirmed', tone: 'success' },
  completed: { label: 'Over', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

/** The day as a leaf of a calendar. */
function Leaf({ at, faded }: { at: string; faded: boolean }) {
  const { colors } = useTheme();
  const d = new Date(at);
  return (
    <View
      accessible
      accessibilityLabel={d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
      style={{ width: 58, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surfaceMuted, alignItems: 'center', opacity: faded ? 0.7 : 1 }}
    >
      <View style={{ alignSelf: 'stretch', alignItems: 'center', backgroundColor: faded ? colors.textMuted : colors.primary, paddingVertical: 2 }}>
        <Txt variant="caption" color={faded ? colors.surface : colors.onPrimary}>
          {d.toLocaleDateString('en-IN', { month: 'short' })}
        </Txt>
      </View>
      <Txt variant="title" style={{ marginTop: 3 }}>
        {d.getDate()}
      </Txt>
      <Txt variant="caption" muted style={{ marginBottom: 5 }}>
        {d.toLocaleDateString('en-IN', { weekday: 'short' })}
      </Txt>
    </View>
  );
}

export default function SessionsScreen() {
  const { role } = useAuth();
  const [past, setPast] = useState(false);
  const sessions = useLiveSessions(past);
  useRefreshOnFocus(sessions.refetch);
  return (
    <Screen contentStyle={column(820)} refreshing={sessions.isRefetching} onRefresh={() => sessions.refetch()}>
      <Button
        title={role === 'student' ? 'Ask for a live session' : 'Schedule a live session'}
        icon="videocam-outline"
        onPress={() => router.push('/sessions/form')}
      />
      <Segmented
        value={past ? 'past' : 'open'}
        onChange={(v) => setPast(v === 'past')}
        options={[
          { value: 'open', label: 'Upcoming' },
          { value: 'past', label: 'Past' },
        ]}
      />
      {sessions.isLoading ? (
        <Loading />
      ) : !sessions.data ? (
        <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} />
      ) : sessions.data.length ? (
        sessions.data.map((s) => <SessionCard key={s.id} session={s} />)
      ) : (
        <EmptyState
          icon="videocam-outline"
          title={past ? 'No past sessions' : 'Nothing planned'}
          message={
            past
              ? undefined
              : role === 'student'
                ? 'Ask an instructor of your courses for a one-to-one video call.'
                : 'Offer a student a one-to-one video call.'
          }
        />
      )}
    </Screen>
  );
}

function SessionCard({ session: s }: { session: LiveSession }) {
  const user = useUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const teacher = s.teacherId === user.id;
  const open = s.status === 'requested' || s.status === 'scheduled';
  const other = (teacher ? s.studentName : s.teacherName) ?? 'Former user';

  const cancel = useMutation({
    mutationFn: () => api.post(`/api/live-sessions/${s.id}/cancel`, { reason: reason.trim() || null }),
    onSuccess: () => {
      toast.success(`${other} has been told`);
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: toast.error,
  });
  const askCancel = async () => {
    if (await confirm('Cancel this session?', `${other} gets a notification${reason.trim() ? ' with your reason' : ''}.`, 'Cancel session', true)) {
      cancel.mutate();
    }
  };

  return (
    <Card style={{ gap: spacing.md }}>
      <Row gap={spacing.lg} style={{ alignItems: 'flex-start' }}>
        <Leaf at={s.startsAt} faded={!open} />
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="h3">{s.topic}</Txt>
          <Txt>
            {new Date(s.startsAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}, {s.durationMinutes} minutes
          </Txt>
          <Txt variant="small" muted>
            with {other}
            {s.courseTitle ? `, ${s.courseTitle}` : ''}
          </Txt>
          <View style={{ marginTop: 4 }}>
            <Badge label={s.status === 'requested' && teacher ? 'New request' : STATUS[s.status].label} tone={STATUS[s.status].tone} />
          </View>
        </View>
      </Row>
      {s.cancelReason ? <Txt variant="small" muted>Reason: {s.cancelReason}</Txt> : null}
      {open ? (
        <Row gap={spacing.sm} wrap>
          {s.status === 'scheduled' && s.meetingUrl ? (
            <Button title="Join" icon="videocam" size="sm" onPress={() => openUrl(s.meetingUrl!).catch(toast.error)} />
          ) : null}
          {teacher ? (
            <Button
              title={s.status === 'requested' ? 'Confirm' : 'Change time'}
              size="sm"
              variant={s.status === 'requested' ? 'primary' : 'outline'}
              onPress={() => router.push({ pathname: '/sessions/form', params: { id: s.id } })}
            />
          ) : null}
          {!cancelling ? (
            <Button title={teacher && s.status === 'requested' ? 'Decline' : 'Cancel'} size="sm" variant="ghost" onPress={() => setCancelling(true)} />
          ) : null}
        </Row>
      ) : null}
      {open && cancelling ? (
        <View style={{ gap: spacing.sm }}>
          <Field label="Reason (optional)" value={reason} onChangeText={setReason} maxLength={500} placeholder="e.g. Can we do it on Friday?" />
          <Row gap={spacing.sm}>
            <Button title="Cancel session" size="sm" variant="danger" loading={cancel.isPending} onPress={askCancel} />
            <Button title="Keep it" size="sm" variant="ghost" onPress={() => setCancelling(false)} />
          </Row>
        </View>
      ) : null}
    </Card>
  );
}
