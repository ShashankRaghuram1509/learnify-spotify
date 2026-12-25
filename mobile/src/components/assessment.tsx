import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { openFetchedUrl, openUrl } from '@/lib/files';
import type { Assignment, Submission } from '@/lib/types';

import { Mark } from './brand';
import { Button, Card, Row, Txt } from './ui';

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

/** The mark and the teacher's words, as on a paper that was handed back. */
export function GradeCard({ submission }: { submission: Submission }) {
  if (submission.status !== 'graded') return null;
  const pct = submission.totalMarks ? Math.round(((submission.marksObtained ?? 0) * 100) / submission.totalMarks) : 0;
  return (
    <Card>
      <Row gap={20} style={{ alignItems: 'flex-start' }}>
        <Mark marks={submission.marksObtained} total={submission.totalMarks} size={30} circled />
        <View style={{ flex: 1, gap: 4, paddingTop: 6 }}>
          <Txt variant="h3">{pct}% of the marks</Txt>
          {submission.feedback ? <Txt>{submission.feedback}</Txt> : <Txt muted>Your instructor left no comment.</Txt>}
        </View>
      </Row>
    </Card>
  );
}
