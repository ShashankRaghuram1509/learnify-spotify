import { useState } from 'react';

import { Avatar, Button, Field, Row, Screen } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { useToast } from '@/lib/feedback';
import { pickAndUpload } from '@/lib/files';
import { goBack } from '@/lib/navigation';
import type { PresignedUpload, User } from '@/lib/types';
import { spacing } from '@/theme';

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
  const [photoBusy, setPhotoBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const changePhoto = async () => {
    setPhotoBusy(true);
    try {
      const photo = await pickAndUpload((f) => api.post<PresignedUpload>('/api/users/me/avatar-upload', f), [
        'image/png',
        'image/jpeg',
        'image/webp',
      ]);
      if (photo) setUser(await api.put<User>('/api/users/me', { avatarUrl: photo.fileUrl }));
    } catch (error) {
      toast.error(error);
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    try {
      setUser(await api.put<User>('/api/users/me', { avatarUrl: '' }));
    } catch (error) {
      toast.error(error);
    } finally {
      setPhotoBusy(false);
    }
  };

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
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      contentStyle={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}
      footer={<Button title="Save" onPress={save} loading={busy} size="lg" />}
    >
      <Row gap={spacing.lg}>
        <Avatar name={user.fullName} uri={user.avatarUrl} size={72} />
        <Row gap={spacing.sm} wrap style={{ flex: 1 }}>
          <Button title={user.avatarUrl ? 'Change photo' : 'Add a photo'} icon="camera-outline" variant="outline" size="sm" loading={photoBusy} onPress={changePhoto} />
          {user.avatarUrl ? <Button title="Remove" variant="ghost" size="sm" disabled={photoBusy} onPress={removePhoto} /> : null}
        </Row>
      </Row>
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
  );
}
