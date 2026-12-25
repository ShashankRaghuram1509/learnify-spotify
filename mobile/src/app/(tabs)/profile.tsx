import Constants from 'expo-constants';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar, Badge, Button, Card, column, Icon, ListRow, Row, Screen, Segmented, Txt } from '@/components/ui';
import { API_URL } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { confirm } from '@/lib/feedback';
import { date, roleLabels } from '@/lib/format';
import { setThemeChoice, spacing, type ThemeChoice, useTheme, useThemeChoice } from '@/theme';

const APPEARANCE: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Automatic' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function ProfileScreen() {
  const user = useUser();
  const { role, signOut } = useAuth();
  const { colors } = useTheme();
  const appearance = useThemeChoice();
  const sub = user.subscription;

  const doSignOut = async () => {
    if (await confirm('Sign out?', 'You can sign in again any time.', 'Sign out', true)) {
      await signOut();
    }
  };

  return (
    <Screen contentStyle={column(720)}>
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
                <Badge key={r} label={roleLabels[r]} tone="primary" />
              ))}
            </Row>
          </View>
        </Row>
        {user.college || user.experienceLevel || user.interests.length ? (
          <View style={{ marginTop: spacing.md, gap: 4 }}>
            {user.college ? (
              <Row gap={6}>
                <Icon name="school-outline" size={17} color={colors.textMuted} />
                <Txt variant="small" style={{ flex: 1 }}>
                  {user.college}
                </Txt>
              </Row>
            ) : null}
            {user.experienceLevel ? <Txt variant="small">Level: {user.experienceLevel}</Txt> : null}
            {user.interests.length ? <Txt variant="small" muted>Interests: {user.interests.join(', ')}</Txt> : null}
          </View>
        ) : null}
      </Card>

      {role === 'student' ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="h3">{sub.active ? `${sub.tier} plan` : 'No plan'}</Txt>
              <Txt variant="small" muted>
                {sub.active ? `Premium courses included until ${date(sub.expiresAt)}` : 'Free courses are open to you. Premium courses can be bought one by one.'}
              </Txt>
            </View>
            <Button size="sm" variant={sub.active ? 'outline' : 'primary'} title="See plans" onPress={() => router.push('/plans')} />
          </Row>
        </Card>
      ) : null}

      <Card style={{ gap: spacing.md }}>
        <Txt variant="h3">Appearance</Txt>
        <Segmented value={appearance} onChange={setThemeChoice} options={APPEARANCE} />
      </Card>

      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <ListRow icon="person-outline" title="Edit profile" onPress={() => router.push('/edit-profile')} />
        <ListRow icon="key-outline" title="Change password" onPress={() => router.push('/change-password')} />
        <ListRow icon="notifications-outline" title="Notification settings" onPress={() => router.push('/notification-settings')} />
        {role === 'student' ? (
          <>
            <ListRow icon="ribbon-outline" title="Certificates" onPress={() => router.push('/certificates')} />
            <ListRow icon="receipt-outline" title="Payment history" onPress={() => router.push('/payments')} />
          </>
        ) : null}
        {role === 'admin' ? (
          <>
            <ListRow icon="receipt-outline" title="All payments" onPress={() => router.push('/admin/payments')} />
          </>
        ) : null}
      </Card>

      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <ListRow icon="help-buoy-outline" title="Contact us" onPress={() => router.push('/contact')} />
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
