import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { Banner, Button, Card, column, Divider, ErrorState, Loading, Screen, SwitchRow, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useToast } from '@/lib/feedback';
import { type PushState, pushState, registerPush } from '@/lib/push';
import { keys, useNotificationPreferences } from '@/lib/queries';
import type { NotificationPreferences } from '@/lib/types';
import { spacing } from '@/theme';

export default function NotificationSettingsScreen() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const preferences = useNotificationPreferences();
  const [phone, setPhone] = useState<PushState | null>(null);
  useEffect(() => {
    pushState()
      .then(setPhone)
      .catch(() => setPhone('unsupported'));
  }, []);

  const save = useMutation({
    mutationFn: (next: NotificationPreferences) => api.put<NotificationPreferences>('/api/notifications/preferences', next),
    onMutate: (next) => queryClient.setQueryData(keys.notificationPreferences, next),
    onError: (error) => {
      toast.error(error);
      queryClient.invalidateQueries({ queryKey: keys.notificationPreferences });
    },
  });

  const allow = async () => {
    try {
      setPhone(await registerPush(true));
    } catch (error) {
      toast.error(error);
    }
  };

  if (preferences.isLoading) return <Loading />;
  if (!preferences.data) return <ErrorState error={preferences.error} onRetry={() => preferences.refetch()} />;
  const p = preferences.data;
  return (
    <Screen contentStyle={column(560)}>
      <Txt muted>Everything always appears under Notifications in the app. Choose what else you want.</Txt>
      <Card style={{ gap: spacing.md }}>
        <SwitchRow
          label="Notifications on my phone"
          description="Messages, grades, live sessions and payments"
          value={p.push}
          onValueChange={(push) => save.mutate({ ...p, push })}
        />
        <Divider />
        <SwitchRow
          label="Emails"
          description="For the important ones. Password codes always come by email."
          value={p.email}
          onValueChange={(email) => save.mutate({ ...p, email })}
        />
      </Card>
      {p.push && phone === 'off' ? (
        <Banner tone="info" icon="notifications-outline" title="This phone isn’t set up yet">
          <Button title="Allow notifications" size="sm" onPress={allow} />
        </Banner>
      ) : null}
      {p.push && phone === 'blocked' ? (
        <Banner tone="warning" icon="notifications-off-outline" title="Notifications are blocked in the phone’s settings">
          <Button title="Open settings" size="sm" variant="outline" onPress={() => Linking.openSettings()} />
        </Banner>
      ) : null}
      {phone === 'unsupported' ? (
        <Txt variant="small" muted>
          Phone notifications work in the installed Android and iPhone apps.
        </Txt>
      ) : null}
    </Screen>
  );
}
