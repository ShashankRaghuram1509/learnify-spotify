import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateTimeField } from '@/components/DateTimeField';
import { employmentLabels, levelLabels } from '@/components/placements';
import { Button, Card, Chip, column, EmptyState, ErrorState, Field, Loading, Row, Screen, SwitchRow, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/feedback';
import { type Errors, orNull, useSubmit } from '@/lib/forms';
import { goBack } from '@/lib/navigation';
import { useAdminCompanies, useJob } from '@/lib/queries';
import type { Company, EmploymentType, ExperienceLevel, Job } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

export default function JobFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const companies = useAdminCompanies();
  const job = useJob(id ?? '');
  if (companies.isLoading || (id && job.isLoading)) return <Loading />;
  if (!companies.data) return <ErrorState error={companies.error} onRetry={() => companies.refetch()} />;
  if (id && !job.data) return <ErrorState error={job.error} onRetry={() => job.refetch()} />;
  if (!companies.data.length) {
    return (
      <EmptyState
        icon="business-outline"
        title="Add a company first"
        message="Every opening belongs to a company."
        action="Add a company"
        onAction={() => router.replace('/admin/company-form')}
      />
    );
  }
  return <JobForm companies={companies.data} job={job.data} />;
}

/** "4,00,000" as a number; null when empty, NaN when it isn't one. */
const amount = (text: string) => (text.trim() ? Number(text.replace(/[,\s]/g, '')) : null);
const amountText = (value: number | null | undefined) => (value == null ? '' : String(Number(value)));

function JobForm({ companies, job }: { companies: Company[]; job?: Job }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { errors, busy, submit, toast } = useSubmit();
  const [companyId, setCompanyId] = useState(job?.companyId ?? (companies.length === 1 ? companies[0].id : ''));
  const [type, setType] = useState<EmploymentType>(job?.employmentType ?? 'full_time');
  const [level, setLevel] = useState<ExperienceLevel>(job?.experienceLevel ?? 'entry');
  const [applyBy, setApplyBy] = useState<string | null>(job?.applyBy ?? null);
  const [active, setActive] = useState(job ? job.status === 'active' : true);
  const [form, setForm] = useState(() => ({
    title: job?.title ?? '',
    location: job?.location ?? '',
    description: job?.description ?? '',
    skills: job?.skills.join(', ') ?? '',
    salaryMin: amountText(job?.salaryMin),
    salaryMax: amountText(job?.salaryMax),
  }));
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const done = (message: string) => {
    queryClient.invalidateQueries({ queryKey: ['placements'] });
    toast.success(message);
    goBack('/admin/placements');
  };

  const save = () =>
    submit(
      () => {
        const e: Errors = {};
        const min = amount(form.salaryMin);
        const max = amount(form.salaryMax);
        if (!companyId) e.companyId = 'Choose the company';
        if (!form.title.trim()) e.title = 'Enter the job title';
        if (Number.isNaN(min)) e.salaryMin = 'Numbers only';
        if (Number.isNaN(max)) e.salaryMax = 'Numbers only';
        if (min != null && max != null && max < min) e.salaryMax = 'Lower than the other one';
        return e;
      },
      async () => {
        const body = {
          companyId,
          title: form.title.trim(),
          location: orNull(form.location),
          description: orNull(form.description),
          employmentType: type,
          experienceLevel: level,
          salaryMin: amount(form.salaryMin),
          salaryMax: amount(form.salaryMax),
          skills: form.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 30),
          applyBy,
          status: active ? 'active' : 'closed',
        };
        if (job) await api.put(`/api/admin/placements/jobs/${job.id}`, body);
        else await api.post('/api/admin/placements/jobs', body);
        done(job ? 'Opening saved' : 'Opening added');
      },
    );

  const remove = async () => {
    if (!job || !(await confirm('Delete this opening?', 'Openings with applications can only be closed.', 'Delete', true))) return;
    try {
      await api.delete(`/api/admin/placements/jobs/${job.id}`);
      done('Opening deleted');
    } catch (error) {
      toast.error(error);
    }
  };

  return (
    <Screen contentStyle={column(640)} footer={<Button title={job ? 'Save opening' : 'Add opening'} size="lg" loading={busy} onPress={save} />}>
      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Company</Txt>
        <Row gap={spacing.sm} wrap>
          {companies.map((c) => (
            <Chip key={c.id} label={c.name} selected={companyId === c.id} onPress={() => setCompanyId(c.id)} />
          ))}
        </Row>
        {errors.companyId && !companyId ? <Txt variant="small" color={colors.danger}>{errors.companyId}</Txt> : null}
      </View>
      <Field label="Job title" value={form.title} onChangeText={set('title')} error={errors.title} maxLength={200} />
      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Type</Txt>
        <Row gap={spacing.sm} wrap>
          {(Object.keys(employmentLabels) as EmploymentType[]).map((v) => (
            <Chip key={v} label={employmentLabels[v]} selected={type === v} onPress={() => setType(v)} />
          ))}
        </Row>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Txt variant="smallStrong">Level</Txt>
        <Row gap={spacing.sm} wrap>
          {(Object.keys(levelLabels) as ExperienceLevel[]).map((v) => (
            <Chip key={v} label={levelLabels[v]} selected={level === v} onPress={() => setLevel(v)} />
          ))}
        </Row>
      </View>
      <Field label="Location" value={form.location} onChangeText={set('location')} error={errors.location} maxLength={200} placeholder="e.g. Pune, or Remote" />
      <Field label="Description" value={form.description} onChangeText={set('description')} error={errors.description} multiline maxLength={10000} style={{ minHeight: 140 }} hint="Markdown works." />
      <Field label="Skills" value={form.skills} onChangeText={set('skills')} error={errors.skills} autoCapitalize="none" placeholder="java, spring boot, sql" hint="Separate with commas" />
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        <Field label="Salary from (₹ a year)" value={form.salaryMin} onChangeText={set('salaryMin')} error={errors.salaryMin} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
        <Field label="to" value={form.salaryMax} onChangeText={set('salaryMax')} error={errors.salaryMax} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
      </Row>
      <DateTimeField mode="date" label="Apply by (optional)" value={applyBy} onChange={setApplyBy} optional error={errors.applyBy} />
      <Card>
        <SwitchRow label="Open for applications" description={active ? 'Students can apply' : 'Closed: students can no longer apply'} value={active} onValueChange={setActive} />
      </Card>
      {job ? <Button title="Delete opening" icon="trash-outline" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
