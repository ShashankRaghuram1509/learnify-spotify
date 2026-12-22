import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, EmptyState, ErrorState, Loading, Row, Screen, Txt } from '@/components/ui';
import { useToast } from '@/lib/feedback';
import { downloadApiFile } from '@/lib/files';
import { date } from '@/lib/format';
import { useCertificates } from '@/lib/queries';
import type { Certificate } from '@/lib/types';
import { radius, spacing } from '@/theme';

export default function CertificatesScreen() {
  const certificates = useCertificates();
  if (certificates.isLoading) return <Loading />;
  if (certificates.isError) return <ErrorState error={certificates.error} onRetry={() => certificates.refetch()} />;
  return (
    <Screen
      refreshing={certificates.isRefetching}
      onRefresh={() => certificates.refetch()}
      contentStyle={{ maxWidth: 720, width: '100%', alignSelf: 'center' }}
    >
      {certificates.data?.length ? (
        certificates.data.map((c) => <CertificateCard key={c.id} certificate={c} />)
      ) : (
        <EmptyState
          icon="ribbon-outline"
          title="No certificates yet"
          message="Complete every lesson of a course (tests above 75% add a bonus) to earn its certificate."
          action="Go to my courses"
          onAction={() => router.push('/learning')}
        />
      )}
    </Screen>
  );
}

function CertificateCard({ certificate: c }: { certificate: Certificate }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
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
    <View style={{ borderRadius: radius.lg, overflow: 'hidden' }}>
      <LinearGradient colors={['#0F3D24', '#1B6B3A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: spacing.xl, gap: spacing.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="caption" color="#E9C25A">
            Certificate of completion
          </Txt>
          <Ionicons name="ribbon" size={26} color="#E9C25A" />
        </Row>
        <Txt variant="title" color="#FFFFFF">
          {c.courseTitle}
        </Txt>
        <Txt color="rgba(255,255,255,0.85)">
          Awarded to {c.studentName}
          {c.teacherName ? ` · Instructor ${c.teacherName}` : ''}
        </Txt>
        <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
          <View>
            <Txt variant="small" color="rgba(255,255,255,0.7)">
              {date(c.issuedAt)}
            </Txt>
            <Txt variant="smallStrong" color="#FFFFFF" selectable>
              {c.certificateNumber}
            </Txt>
          </View>
          <Button title="PDF" icon="download-outline" size="sm" variant="secondary" loading={busy} onPress={download} />
        </Row>
      </LinearGradient>
    </View>
  );
}
