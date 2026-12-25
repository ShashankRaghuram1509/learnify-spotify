import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { PagedList } from '@/components/PagedList';
import { Badge, Button, Card, EmptyState, Row, Segmented, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { dateTime } from '@/lib/format';
import { useContactMessages } from '@/lib/queries';
import type { ContactMessage } from '@/lib/types';
import { spacing } from '@/theme';

/** Messages from the contact form. Answers go out from the admin's own email app. */
export default function InboxScreen() {
  const [openOnly, setOpenOnly] = useState(true);
  const messages = useContactMessages(openOnly);
  return (
    <PagedList
      query={messages}
      itemsOf={(p) => p.content}
      keyOf={(m) => m.id}
      header={
        <Segmented
          value={openOnly ? 'open' : 'all'}
          onChange={(v) => setOpenOnly(v === 'open')}
          options={[
            { value: 'open', label: 'To answer' },
            { value: 'all', label: 'All' },
          ]}
        />
      }
      renderItem={(m) => <MessageCard message={m} />}
      empty={<EmptyState icon="mail-open-outline" title={openOnly ? 'Nothing to answer' : 'No messages yet'} />}
    />
  );
}

function MessageCard({ message: m }: { message: ContactMessage }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const mark = useMutation({
    mutationFn: () => api.put(`/api/admin/contact/${m.id}/handled`, { handled: !m.handled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'contact'] }),
    onError: toast.error,
  });
  const reply = () =>
    Linking.openURL(`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`).catch(() =>
      toast.show(`No email app here. Write to ${m.email}`),
    );
  return (
    <Card style={{ gap: spacing.sm }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong">{m.subject}</Txt>
          <Txt variant="small" muted selectable>
            {m.name} · {m.email}
          </Txt>
        </View>
        {m.handled ? <Badge label="Answered" tone="success" /> : null}
      </Row>
      <Txt selectable>{m.message}</Txt>
      <Txt variant="small" muted>
        {dateTime(m.createdAt)}
      </Txt>
      <Row gap={spacing.sm} wrap>
        <Button title="Reply by email" icon="mail-outline" size="sm" variant="outline" onPress={reply} />
        <Button title={m.handled ? 'Not answered' : 'Mark as answered'} size="sm" variant="ghost" loading={mark.isPending} onPress={() => mark.mutate()} />
      </Row>
    </Card>
  );
}
