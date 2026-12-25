import { useState } from 'react';

import { Button, column, EmptyState, Field, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { type Errors, isEmail, useSubmit } from '@/lib/forms';
import { goBack } from '@/lib/navigation';

export default function ContactScreen() {
  const { user } = useAuth();
  const { errors, busy, submit } = useSubmit();
  const [form, setForm] = useState({ name: user?.fullName ?? '', email: user?.email ?? '', subject: '', message: '' });
  const [sent, setSent] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const send = () =>
    submit(
      () => {
        const e: Errors = {};
        if (!form.name.trim()) e.name = 'Enter your name';
        if (!isEmail(form.email)) e.email = 'Enter an email we can answer to';
        if (!form.subject.trim()) e.subject = 'What is it about?';
        if (!form.message.trim()) e.message = 'Write your message';
        return e;
      },
      async () => {
        await api.post('/api/contact', {
          name: form.name.trim(),
          email: form.email.trim(),
          subject: form.subject.trim(),
          message: form.message.trim(),
        });
        setSent(true);
      },
    );

  if (sent) {
    return (
      <Screen contentStyle={column(480)}>
        <EmptyState
          icon="checkmark-circle-outline"
          title="Message sent"
          message={`We’ll answer by email to ${form.email.trim()}.`}
          action="Done"
          onAction={() => goBack('/')}
        />
      </Screen>
    );
  }
  return (
    <Screen contentStyle={column(560)} footer={<Button title="Send" icon="send" size="lg" loading={busy} onPress={send} />}>
      <Txt muted>Questions about courses, payments or your account? Write to the Learnify team.</Txt>
      <Field label="Name" value={form.name} onChangeText={set('name')} error={errors.name} autoComplete="name" maxLength={200} />
      <Field
        label="Email"
        value={form.email}
        onChangeText={set('email')}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <Field label="Subject" value={form.subject} onChangeText={set('subject')} error={errors.subject} maxLength={200} />
      <Field label="Message" value={form.message} onChangeText={set('message')} error={errors.message} multiline maxLength={5000} style={{ minHeight: 140 }} />
    </Screen>
  );
}
