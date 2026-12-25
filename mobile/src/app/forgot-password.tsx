import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Banner, Button, column, Field, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { isEmail, useSubmit } from '@/lib/forms';

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const { errors, busy, submit, toast } = useSubmit();
  const [email, setEmail] = useState(params.email ?? '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  const send = () =>
    submit(
      () => (isEmail(email) ? {} : { email: 'Enter the email of your account' }),
      async () => {
        await api.post('/api/auth/password/forgot', { email: email.trim() }, { auth: false });
        setSent(true);
      },
    );

  const reset = () =>
    submit(
      () => ({
        ...(/^\d{6}$/.test(code.trim()) ? {} : { code: 'Enter the 6 digits from the email' }),
        ...(password.length >= 8 ? {} : { newPassword: 'Use at least 8 characters' }),
      }),
      async () => {
        await api.post('/api/auth/password/reset', { email: email.trim(), code: code.trim(), newPassword: password }, { auth: false });
        toast.success('Password changed. Sign in with the new one.');
        router.dismissTo('/sign-in');
      },
    );

  return (
    <Screen contentStyle={column(480)}>
      {sent ? (
        <>
          <Banner
            tone="info"
            icon="mail-outline"
            title="Check your email"
            message={`If ${email.trim()} has an account, a 6-digit code is on its way. It works for a short time only.`}
          />
          <Field
            label="Code"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            error={errors.code}
          />
          <Field
            label="New password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            hint="At least 8 characters. You will be signed out on all other devices."
            error={errors.newPassword}
          />
          <Button title="Change password" size="lg" loading={busy} onPress={reset} />
          <Button title="Use another email or send a new code" variant="ghost" onPress={() => setSent(false)} />
        </>
      ) : (
        <>
          <Txt muted>Enter the email you signed up with. We’ll send you a code to choose a new password.</Txt>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="go"
            onSubmitEditing={send}
            error={errors.email}
          />
          <Button title="Send code" size="lg" loading={busy} onPress={send} />
          <Button title="Back to sign in" variant="ghost" onPress={() => router.dismissTo('/sign-in')} />
        </>
      )}
    </Screen>
  );
}
