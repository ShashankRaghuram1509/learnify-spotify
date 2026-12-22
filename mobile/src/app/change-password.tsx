import { useState } from 'react';

import { Button, Field, Screen, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { useToast } from '@/lib/feedback';
import { goBack } from '@/lib/navigation';

export default function ChangePasswordScreen() {
  const toast = useToast();
  const user = useUser();
  const { signIn } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const local: Record<string, string> = {};
    if (!current) local.currentPassword = 'Enter your current password';
    if (next.length < 8) local.newPassword = 'Use at least 8 characters';
    if (next !== repeat) local.repeat = "The passwords don't match";
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      await api.post('/api/users/me/password', { currentPassword: current, newPassword: next });
      // Changing the password ends every session, this one included; start a fresh one.
      await signIn(user.email, next);
      toast.success('Password changed');
      goBack('/profile');
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      else if (error instanceof ApiError && error.status === 400) setErrors({ currentPassword: error.message });
      else toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen contentStyle={{ maxWidth: 480, width: '100%', alignSelf: 'center' }} footer={<Button title="Change password" onPress={save} loading={busy} size="lg" />}>
      <Txt muted>Changing your password signs you out on your other devices.</Txt>
      <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" error={errors.currentPassword} />
      <Field label="New password" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" error={errors.newPassword} hint="At least 8 characters" />
      <Field label="Repeat new password" value={repeat} onChangeText={setRepeat} secureTextEntry autoComplete="new-password" error={errors.repeat} />
    </Screen>
  );
}
