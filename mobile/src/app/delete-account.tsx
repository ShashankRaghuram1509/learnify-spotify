import { useState } from 'react';

import { Banner, Button, column, Field, Screen, Txt } from '@/components/ui';
import { useAuth, useUser } from '@/lib/auth';
import { confirm } from '@/lib/feedback';
import { useSubmit } from '@/lib/forms';

export default function DeleteAccountScreen() {
  const user = useUser();
  const { deleteAccount } = useAuth();
  const { errors, busy, submit } = useSubmit();
  const [password, setPassword] = useState('');

  const remove = () =>
    submit(
      () => (password ? {} : { password: 'Enter your password' }),
      async () => {
        if (await confirm('Delete your account?', 'This can’t be undone.', 'Delete', true)) await deleteAccount(password);
      },
    );

  return (
    <Screen contentStyle={column(560)} footer={<Button title="Delete my account" variant="danger" size="lg" loading={busy} onPress={remove} />}>
      <Banner tone="danger" icon="warning-outline" title={`This deletes ${user.email}`}>
        <Txt variant="small">
          Your profile, messages, uploaded answers and résumés are deleted, and you lose access to your courses and plan. Payments are not
          refunded.
        </Txt>
        <Txt variant="small">
          Learnify keeps payment records, which the law requires, and your course results without your name.
        </Txt>
      </Banner>
      <Field
        label="Your password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        error={errors.password}
      />
    </Screen>
  );
}
