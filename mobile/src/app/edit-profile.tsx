import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { Button, Field, Screen } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { useToast } from '@/lib/feedback';
import { goBack } from '@/lib/navigation';
import type { User } from '@/lib/types';

export default function EditProfileScreen() {
  const user = useUser();
  const { setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    fullName: user.fullName,
    phone: user.phone ?? '',
    college: user.college ?? '',
    experienceLevel: user.experienceLevel ?? '',
    interests: user.interests.join(', '),
    linkedinUrl: user.linkedinUrl ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    if (!form.fullName.trim()) {
      setErrors({ fullName: 'Enter your name' });
      return;
    }
    setBusy(true);
    try {
      const updated = await api.put<User>('/api/users/me', {
        ...form,
        fullName: form.fullName.trim(),
        interests: form.interests
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20),
      });
      setUser(updated);
      toast.success('Profile saved');
      goBack('/profile');
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      else toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        contentStyle={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}
        footer={<Button title="Save" onPress={save} loading={busy} size="lg" />}
      >
        <Field label="Full name" value={form.fullName} onChangeText={set('fullName')} error={errors.fullName} autoComplete="name" />
        <Field label="Phone" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" error={errors.phone} />
        <Field label="College or company" value={form.college} onChangeText={set('college')} error={errors.college} />
        <Field
          label="Experience level"
          value={form.experienceLevel}
          onChangeText={set('experienceLevel')}
          placeholder="Beginner, intermediate or advanced"
          error={errors.experienceLevel}
        />
        <Field
          label="Interests"
          value={form.interests}
          onChangeText={set('interests')}
          placeholder="Python, design, cloud"
          hint="Separate with commas"
          error={errors.interests}
        />
        <Field
          label="LinkedIn"
          value={form.linkedinUrl}
          onChangeText={set('linkedinUrl')}
          autoCapitalize="none"
          keyboardType="url"
          placeholder="https://www.linkedin.com/in/…"
          error={errors.linkedinUrl}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
