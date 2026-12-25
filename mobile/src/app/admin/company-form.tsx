import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DateTimeField } from '@/components/DateTimeField';
import { Avatar, Button, column, ErrorState, Field, Loading, Row, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/feedback';
import { pickAndUpload } from '@/lib/files';
import { type Errors, isEmail, isWebLink, orNull, useSubmit } from '@/lib/forms';
import { goBack } from '@/lib/navigation';
import { useAdminCompanies } from '@/lib/queries';
import type { Company, PresignedUpload } from '@/lib/types';
import { spacing } from '@/theme';

export default function CompanyFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const companies = useAdminCompanies();
  if (!id) return <CompanyForm />;
  if (companies.isLoading) return <Loading />;
  const company = companies.data?.find((c) => c.id === id);
  if (!company) return <ErrorState error={companies.error ?? new Error('This company was deleted.')} onRetry={() => companies.refetch()} />;
  return <CompanyForm company={company} />;
}

function CompanyForm({ company }: { company?: Company }) {
  const queryClient = useQueryClient();
  const { errors, busy, submit, toast } = useSubmit();
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState(() => ({
    name: company?.name ?? '',
    industry: company?.industry ?? '',
    location: company?.location ?? '',
    description: company?.description ?? '',
    website: company?.website ?? '',
    logoUrl: company?.logoUrl ?? '',
    contactEmail: company?.contactEmail ?? '',
  }));
  const [mou, setMou] = useState<string | null>(company?.mouSignedOn ?? null);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const done = (message: string) => {
    queryClient.invalidateQueries({ queryKey: ['placements'] });
    toast.success(message);
    goBack('/admin/placements');
  };

  const uploadLogo = async () => {
    setUploading(true);
    try {
      const file = await pickAndUpload((f) => api.post<PresignedUpload>('/api/admin/placements/logo-upload', f), ['image/png', 'image/jpeg', 'image/webp']);
      if (file?.fileUrl) set('logoUrl')(file.fileUrl);
    } catch (error) {
      toast.error(error);
    } finally {
      setUploading(false);
    }
  };

  const save = () =>
    submit(
      () => {
        const e: Errors = {};
        if (!form.name.trim()) e.name = 'Enter the name';
        if (form.website.trim() && !isWebLink(form.website)) e.website = 'Links must start with https://';
        if (form.contactEmail.trim() && !isEmail(form.contactEmail)) e.contactEmail = 'Enter a valid email';
        return e;
      },
      async () => {
        const body = {
          name: form.name.trim(),
          industry: orNull(form.industry),
          location: orNull(form.location),
          description: orNull(form.description),
          website: orNull(form.website),
          logoUrl: orNull(form.logoUrl),
          contactEmail: orNull(form.contactEmail),
          mouSignedOn: mou,
        };
        if (company) await api.put(`/api/admin/placements/companies/${company.id}`, body);
        else await api.post('/api/admin/placements/companies', body);
        done(company ? 'Company saved' : 'Company added');
      },
    );

  const remove = async () => {
    if (!company || !(await confirm(`Delete ${company.name}?`, 'This can’t be undone.', 'Delete', true))) return;
    try {
      await api.delete(`/api/admin/placements/companies/${company.id}`);
      done('Company deleted');
    } catch (error) {
      toast.error(error);
    }
  };

  return (
    <Screen
      contentStyle={column(640)}
      footer={<Button title={company ? 'Save company' : 'Add company'} size="lg" loading={busy} disabled={uploading} onPress={save} />}
    >
      <Row gap={spacing.lg}>
        <Avatar name={form.name || 'Company'} uri={form.logoUrl || null} size={64} />
        <Button title="Upload logo" icon="image-outline" variant="outline" size="sm" loading={uploading} onPress={uploadLogo} />
        {form.logoUrl ? <Button title="Remove" variant="ghost" size="sm" onPress={() => set('logoUrl')('')} /> : null}
      </Row>
      <Field label="Name" value={form.name} onChangeText={set('name')} error={errors.name} maxLength={200} />
      <Field label="Industry" value={form.industry} onChangeText={set('industry')} error={errors.industry} maxLength={100} placeholder="e.g. Software" />
      <Field label="Location" value={form.location} onChangeText={set('location')} error={errors.location} maxLength={200} placeholder="e.g. Bengaluru" />
      <Field label="About" value={form.description} onChangeText={set('description')} error={errors.description} multiline maxLength={5000} />
      <Field label="Website" value={form.website} onChangeText={set('website')} error={errors.website} autoCapitalize="none" keyboardType="url" placeholder="https://…" />
      <Field
        label="Contact email"
        value={form.contactEmail}
        onChangeText={set('contactEmail')}
        error={errors.contactEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <DateTimeField mode="date" label="Partnership agreement (MOU) signed on" value={mou} onChange={setMou} optional error={errors.mouSignedOn} hint="Companies with a date are shown as partners." />
      {company ? <Button title="Delete company" icon="trash-outline" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
