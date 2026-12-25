import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Card, column, EmptyState, ErrorState, ListRow, Loading, Screen, SearchBox } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/feedback';
import { keys, useContacts } from '@/lib/queries';
import type { Conversation } from '@/lib/types';
import { spacing } from '@/theme';

/** Picks who to write to. With `userId` (a "message" button elsewhere) the conversation opens directly. */
export default function NewMessageScreen() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const { role } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const contacts = useContacts();
  const [q, setQ] = useState('');

  const { mutate: open, isPending } = useMutation({
    mutationFn: (id: string) => api.post<Conversation>('/api/chat/conversations', { userId: id }),
    onSuccess: (conversation) => {
      queryClient.setQueryData(keys.conversation(conversation.id), conversation);
      queryClient.invalidateQueries({ queryKey: keys.conversations });
      router.replace(`/chat/${conversation.id}`);
    },
    onError: toast.error,
  });
  const opened = useRef(false);
  useEffect(() => {
    if (userId && !opened.current) {
      opened.current = true;
      open(userId);
    }
  }, [userId, open]);

  if (isPending || contacts.isLoading) return <Loading />;
  if (!contacts.data) return <ErrorState error={contacts.error} onRetry={() => contacts.refetch()} />;
  const needle = q.trim().toLowerCase();
  const list = contacts.data.filter((c) => !needle || (c.name ?? '').toLowerCase().includes(needle));
  return (
    <Screen contentStyle={column(640)}>
      {contacts.data.length > 5 ? <SearchBox value={q} onChangeText={setQ} placeholder="Search by name" /> : null}
      {list.length ? (
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {list.map((c) => (
            <ListRow key={c.userId} icon="person-outline" title={c.name ?? 'Unknown'} subtitle={c.courses.join(', ')} onPress={() => open(c.userId)} />
          ))}
        </Card>
      ) : (
        <EmptyState
          icon="people-outline"
          title={needle ? 'No one matches' : 'No one to write to yet'}
          message={
            needle ? undefined : role === 'student' ? 'Enroll in a course to write to its instructor.' : 'Students of your courses appear here.'
          }
        />
      )}
    </Screen>
  );
}
