import { useState } from 'react';

import { api } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { openFetchedUrl, openUrl } from '@/lib/files';
import type { Assignment, Submission } from '@/lib/types';

import { Banner, Button, Txt } from './ui';

export function AttachmentButton({ assignment }: { assignment: Assignment }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!assignment.attachmentLink && !assignment.hasAttachmentFile) return null;
  const open = async () => {
    setBusy(true);
    try {
      if (assignment.attachmentLink) await openUrl(assignment.attachmentLink);
      else await openFetchedUrl(() => api.get<{ url: string }>(`/api/assignments/${assignment.id}/attachment`));
    } catch (error) {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      title={assignment.type === 'test' && assignment.attachmentLink ? 'Open the test form' : 'Open attachment'}
      icon="attach-outline"
      variant="outline"
      loading={busy}
      onPress={open}
    />
  );
}

export function GradeCard({ submission }: { submission: Submission }) {
  if (submission.status !== 'graded') return null;
  const pct = submission.totalMarks ? Math.round(((submission.marksObtained ?? 0) * 100) / submission.totalMarks) : 0;
  return (
    <Banner tone="success" icon="school" title={`Graded: ${submission.marksObtained}/${submission.totalMarks} (${pct}%)`}>
      {submission.feedback ? <Txt>{submission.feedback}</Txt> : <Txt variant="small">No written feedback.</Txt>}
    </Banner>
  );
}
