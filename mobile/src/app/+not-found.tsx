import { router, Stack } from 'expo-router';

import { EmptyState, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Page not found' }} />
      <Screen>
        <EmptyState
          icon="compass-outline"
          title="This page doesn’t exist"
          message="The link may be old or incomplete."
          action="Go to the start page"
          onAction={() => router.replace('/')}
        />
      </Screen>
    </>
  );
}
