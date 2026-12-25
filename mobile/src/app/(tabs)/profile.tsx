import Constants from 'expo-constants';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar, Badge, Button, Card, Divider, ListRow, Row, Screen, Txt } from '@/components/ui';
import { API_URL } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { confirm } from '@/lib/feedback';
import { date } from '@/lib/format';
import { spacing, useTheme } from '@/theme';

export default function ProfileScreen() {
  const user = useUser();
  const { role, signOut } = useAuth();
  const { colors } = useTheme();
  const sub = user.subscription;

  const doSignOut = async () => {
    if (await confirm('Sign out?', 'You can sign in again any time.', 'Sign out', true)) {
      await signOut();
    }
  };

  return (
    <Screen contentStyle={{ maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <Card>
        <Row gap={spacing.lg}>
          <Avatar name={user.fullName} uri={user.avatarUrl} size={64} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="h2" numberOfLines={1}>
              {user.fullName}
            </Txt>
            <Txt variant="small" muted numberOfLines={1}>
              {user.email}
            </Txt>
            <Row gap={6} wrap>
              {user.roles.map((r) => (
                <Badge key={r} label={r === 'teacher' ? 'instructor' : r} tone={r === 'admin' ? 'danger' : r === 'teacher' ? 'info' : 'success'} />
              ))}
            </Row>
          </View>
        </Row>
        {user.college || user.experienceLevel || user.interests.length ? (
          <View style={{ marginTop: spacing.md, gap: 4 }}>
            {user.college ? <Txt variant="small">🎓 {user.college}</Txt> : null}
            {user.experienceLevel ? <Txt variant="small">Level: {user.experienceLevel}</Txt> : null}
            {user.interests.length ? <Txt variant="small" muted>Interests: {user.interests.join(', ')}</Txt> : null}
          </View>
        ) : null}
      </Card>

      {role === 'student' ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="caption" muted>
                Plan
              </Txt>
              <Txt variant="h3">{sub.active ? sub.tier : 'Free'}</Txt>
              <Txt variant="small" muted>
                {sub.active ? `Premium courses included until ${date(sub.expiresAt)}` : 'Free courses, or buy premium courses one by one'}
              </Txt>
            </View>
            <Button size="sm" variant={sub.active ? 'outline' : 'primary'} title={sub.active ? 'Plans' : 'Upgrade'} onPress={() => router.push('/plans')} />
          </Row>
        </Card>
      ) : null}

      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <ListRow icon="person-outline" title="Edit profile" onPress={() => router.push('/edit-profile')} />
        <Divider />
        <ListRow icon="key-outline" title="Change password" onPress={() => router.push('/change-password')} />
        <Divider />
        <ListRow icon="notifications-outline" title="Notification settings" onPress={() => router.push('/notification-settings')} />
        {role === 'student' ? (
          <>
            <Divider />
            <ListRow icon="ribbon-outline" tone="premium" title="Certificates" onPress={() => router.push('/certificates')} />
            <Divider />
            <ListRow icon="receipt-outline" tone="info" title="Payment history" onPress={() => router.push('/payments')} />
          </>
        ) : null}
        {role === 'admin' ? (
          <>
            <Divider />
            <ListRow icon="receipt-outline" tone="info" title="All payments" onPress={() => router.push('/admin/payments')} />
          </>
        ) : null}
      </Card>

      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <ListRow icon="help-buoy-outline" tone="info" title="Contact us" onPress={() => router.push('/contact')} />
        <Divider />
        <ListRow icon="person-remove-outline" tone="danger" title="Delete my account" onPress={() => router.push('/delete-account')} />
      </Card>

      <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={doSignOut} />

      <View style={{ alignItems: 'center', gap: 2 }}>
        <Txt variant="small" muted>
          Learnify {Constants.expoConfig?.version ?? ''}
        </Txt>
        <Txt variant="small" color={colors.textMuted} selectable>
          {API_URL}
        </Txt>
      </View>
    </Screen>
  );
}
