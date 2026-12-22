import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button, Field, Screen, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { goBack } from '@/lib/navigation';
import type { User } from '@/lib/types';

export default function NewInstructorScreen() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const create = async () => {
    const local: Record<string, string> = {};
    if (!fullName.trim()) local.fullName = 'Enter their name';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) local.email = 'Enter a valid email';
    if (password.length < 8) local.password = 'At least 8 characters';
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const user = await api.post<User>('/api/admin/users/instructors', {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast.success(`${user.fullName} can now sign in as an instructor`);
      goBack('/users');
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      else if (error instanceof ApiError && error.status === 409) setErrors({ email: error.message });
      else toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen contentStyle={{ maxWidth: 480, width: '100%', alignSelf: 'center' }} footer={<Button title="Create instructor" size="lg" loading={busy} onPress={create} />}>
      <Txt muted>Instructors can create and sell courses, set assignments and tests, and grade students. Share the password with them privately.</Txt>
      <Field label="Full name" value={fullName} onChangeText={setFullName} error={errors.fullName} autoComplete="off" />
      <Field label="Email" value={email} onChangeText={setEmail} error={errors.email} autoCapitalize="none" keyboardType="email-address" autoComplete="off" />
      <Field label="Temporary password" value={password} onChangeText={setPassword} error={errors.password} secureTextEntry autoComplete="new-password" hint="They can change it from their profile" />
    </Screen>
  );
}
