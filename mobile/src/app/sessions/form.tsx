import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateTimeField } from '@/components/DateTimeField';
import { Banner, Button, Chip, column, EmptyState, ErrorState, Field, Loading, Row, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { hasMentoring, useAuth, useUser } from '@/lib/auth';
import { type Errors, orNull, useSubmit } from '@/lib/forms';
import { goBack } from '@/lib/navigation';
import { useContacts, useLiveSession, useTeachingStudents } from '@/lib/queries';
import type { LiveSession } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

const LENGTHS = [15, 30, 45, 60, 90];

/** A student asks for a session; a teacher offers one, or confirms and moves one (with `id`). */
export default function SessionFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { role } = useAuth();
  const user = useUser();
  const session = useLiveSession(id ?? '');
  if (id) {
    if (session.isLoading) return <Loading />;
    if (!session.data) return <ErrorState error={session.error} onRetry={() => session.refetch()} />;
    return <TeacherForm session={session.data} />;
  }
  if (role !== 'student') return <TeacherForm />;
  if (!hasMentoring(user)) {
    return (
      <EmptyState
        icon="diamond-outline"
        title="Live sessions are part of the Premium plans"
        message="Talk to your instructors one to one by video."
        action="See plans"
        onAction={() => router.replace('/plans')}
      />
    );
  }
  return <StudentForm />;
}

function useSaved() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['sessions'] });
    goBack('/sessions');
  };
}

const inFuture = (value: string | null) => !!value && new Date(value).getTime() > Date.now();

function StudentForm() {
  const contacts = useContacts();
  const { errors, busy, submit, toast } = useSubmit();
  const done = useSaved();
  const { colors } = useTheme();
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  const [startsAt, setStartsAt] = useState<string | null>(null);

  if (contacts.isLoading) return <Loading />;
  if (!contacts.data) return <ErrorState error={contacts.error} onRetry={() => contacts.refetch()} />;
  if (!contacts.data.length) return <EmptyState icon="people-outline" title="No instructors yet" message="Enroll in a course first." />;
  const chosen = teacherId ?? (contacts.data.length === 1 ? contacts.data[0].userId : null);

  const send = () =>
    submit(
      () => {
        const e: Errors = {};
        if (!chosen) e.teacherId = 'Choose an instructor';
        if (!topic.trim()) e.topic = 'What would you like to talk about?';
        if (!inFuture(startsAt)) e.startsAt = 'Choose a time in the future';
        return e;
      },
      async () => {
        await api.post('/api/live-sessions/requests', { teacherId: chosen, topic: topic.trim(), startsAt });
        toast.success('Request sent');
        done();
      },
    );

  return (
    <Screen contentStyle={column(560)} footer={<Button title="Send request" size="lg" loading={busy} onPress={send} />}>
      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Instructor</Txt>
        <Row gap={spacing.sm} wrap>
          {contacts.data.map((c) => (
            <Chip key={c.userId} label={c.name ?? 'Instructor'} selected={chosen === c.userId} onPress={() => setTeacherId(c.userId)} />
          ))}
        </Row>
        {errors.teacherId ? <Txt variant="small" color={colors.danger}>{errors.teacherId}</Txt> : null}
      </View>
      <Field label="What about?" value={topic} onChangeText={setTopic} error={errors.topic} maxLength={200} placeholder="e.g. My project for module 3" />
      <DateTimeField label="When suits you?" value={startsAt} onChange={setStartsAt} error={errors.startsAt} hint="The instructor confirms or proposes another time." />
    </Screen>
  );
}

function TeacherForm({ session }: { session?: LiveSession }) {
  const students = useTeachingStudents(!session);
  const { errors, busy, submit, toast } = useSubmit();
  const done = useSaved();
  const { colors } = useTheme();
  const [studentId, setStudentId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState(session?.topic ?? '');
  const [startsAt, setStartsAt] = useState<string | null>(session?.startsAt ?? null);
  const [minutes, setMinutes] = useState(session?.durationMinutes ?? 30);
  const [link, setLink] = useState('');

  if (!session && students.isLoading) return <Loading />;
  if (!session && !students.data) return <ErrorState error={students.error} onRetry={() => students.refetch()} />;
  if (!session && !students.data?.length) {
    return <EmptyState icon="people-outline" title="No students yet" message="Students of your courses appear here." />;
  }
  const needle = q.trim().toLowerCase();
  const list = (students.data ?? []).filter((s) => !needle || (s.studentName ?? '').toLowerCase().includes(needle));

  const save = () =>
    submit(
      () => {
        const e: Errors = {};
        if (!session && !studentId) e.studentId = 'Choose a student';
        if (!session && !topic.trim()) e.topic = 'Give it a topic';
        if (!inFuture(startsAt)) e.startsAt = 'Choose a time in the future';
        if (link.trim() && !/^https:\/\/\S+$/i.test(link.trim())) e.meetingUrl = 'The link must start with https://';
        return e;
      },
      async () => {
        const time = { startsAt, durationMinutes: minutes, meetingUrl: orNull(link) };
        if (session) await api.put(`/api/live-sessions/${session.id}`, time);
        else await api.post('/api/live-sessions', { studentId, topic: topic.trim(), ...time });
        toast.success(session?.status === 'scheduled' ? 'Session updated' : 'Session confirmed');
        done();
      },
    );

  return (
    <Screen
      contentStyle={column(560)}
      footer={<Button title={session?.status === 'requested' ? 'Confirm session' : session ? 'Save' : 'Schedule'} size="lg" loading={busy} onPress={save} />}
    >
      {session ? (
        <Banner tone="info" icon="person-outline" title={session.studentName ?? 'Student'} message={session.topic} />
      ) : (
        <>
          <View style={{ gap: spacing.sm }}>
            <Txt variant="smallStrong">Student</Txt>
            {(students.data?.length ?? 0) > 12 ? <Field value={q} onChangeText={setQ} placeholder="Search students" autoCapitalize="none" /> : null}
            <Row gap={spacing.sm} wrap>
              {list.slice(0, 24).map((s) => (
                <Chip key={s.studentId} label={s.studentName ?? 'Student'} selected={studentId === s.studentId} onPress={() => setStudentId(s.studentId)} />
              ))}
            </Row>
            {list.length > 24 ? <Txt variant="small" muted>{list.length - 24} more. Search to find them.</Txt> : null}
            {errors.studentId ? <Txt variant="small" color={colors.danger}>{errors.studentId}</Txt> : null}
          </View>
          <Field label="Topic" value={topic} onChangeText={setTopic} error={errors.topic} maxLength={200} />
        </>
      )}
      <DateTimeField label="Starts" value={startsAt} onChange={setStartsAt} error={errors.startsAt} />
      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Length</Txt>
        <Row gap={spacing.sm} wrap>
          {[...new Set([...LENGTHS, minutes])].sort((a, b) => a - b).map((m) => (
            <Chip key={m} label={`${m} min`} selected={minutes === m} onPress={() => setMinutes(m)} />
          ))}
        </Row>
      </View>
      <Field
        label="Your own meeting link (optional)"
        value={link}
        onChangeText={setLink}
        autoCapitalize="none"
        keyboardType="url"
        placeholder="https://meet.google.com/…"
        error={errors.meetingUrl}
        hint={session?.meetingUrl ? 'Leave empty to keep the current link.' : 'Leave empty and Learnify creates a video room.'}
      />
    </Screen>
  );
}
