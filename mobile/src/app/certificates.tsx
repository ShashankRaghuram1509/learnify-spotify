import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Seal } from '@/components/brand';
import { Button, column, EmptyState, ErrorState, Loading, Row, Screen, Txt } from '@/components/ui';
import { useToast } from '@/lib/feedback';
import { downloadApiFile } from '@/lib/files';
import { date } from '@/lib/format';
import { useCertificates } from '@/lib/queries';
import type { Certificate } from '@/lib/types';
import { palettes, spacing } from '@/theme';

export default function CertificatesScreen() {
  const certificates = useCertificates();
  if (certificates.isLoading) return <Loading />;
  if (!certificates.data) return <ErrorState error={certificates.error} onRetry={() => certificates.refetch()} />;
  return (
    <Screen refreshing={certificates.isRefetching} onRefresh={() => certificates.refetch()} contentStyle={[column(720), { gap: spacing.xxl }]}>
      {certificates.data.length ? (
        certificates.data.map((c) => <CertificateCard key={c.id} certificate={c} />)
      ) : (
        <EmptyState
          icon="ribbon-outline"
          title="No certificates yet"
          message="Finish every lesson of a course to earn its certificate. Tests with more than 75% get you there sooner."
          action="Go to my courses"
          onAction={() => router.push('/learning')}
        />
      )}
    </Screen>
  );
}

/** The certificate as the sheet of paper it is; it stays white in the dark theme. */
function CertificateCard({ certificate: c }: { certificate: Certificate }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const ink = palettes.light;
  const download = async () => {
    setBusy(true);
    try {
      await downloadApiFile(`/api/certificates/${c.id}/pdf`, `Learnify-${c.certificateNumber}.pdf`, 'application/pdf');
    } catch (error) {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ backgroundColor: ink.surface, borderRadius: 4, padding: 10 }}>
        <View style={{ borderWidth: 2, borderColor: ink.primary, padding: 3 }}>
          <View style={{ borderWidth: 1, borderColor: ink.rule, paddingHorizontal: spacing.xl, paddingVertical: 28 }}>
            <Txt variant="h3" color={ink.primary}>
              Certificate of completion
            </Txt>
            <Txt variant="display" color={ink.text} style={{ marginTop: 22 }}>
              {c.studentName}
            </Txt>
            <Txt color={ink.textMuted} style={{ marginTop: 4 }}>
              finished the course
            </Txt>
            <Txt variant="title" color={ink.text} style={{ marginTop: 4 }}>
              {c.courseTitle}
            </Txt>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 26 }} gap={spacing.lg}>
              <View style={{ flex: 1, gap: 1 }}>
                {c.teacherName ? (
                  <Txt variant="small" color={ink.textMuted}>
                    Taught by {c.teacherName}
                  </Txt>
                ) : null}
                <Txt variant="small" color={ink.textMuted}>
                  {date(c.issuedAt)}
                </Txt>
                <Txt variant="smallStrong" color={ink.text} selectable>
                  {c.certificateNumber}
                </Txt>
              </View>
              <Seal size={82} />
            </Row>
          </View>
        </View>
      </View>
      <Button title="Download as PDF" icon="download-outline" variant="secondary" loading={busy} onPress={download} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}
