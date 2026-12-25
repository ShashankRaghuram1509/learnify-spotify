import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { api } from './api';

/**
 * Push notifications through Expo. They need a real phone, a build made with EAS (which sets the project id) and, on
 * Android, Firebase credentials; everywhere else the app falls back to its own notification list and email.
 */
const TOKEN_KEY = 'learnify.pushToken';

function projectId(): string | undefined {
  return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

export function pushSupported(): boolean {
  return (
    Platform.OS !== 'web' &&
    Device.isDevice &&
    // Expo Go cannot receive remote notifications, and only loading the module there logs an error.
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
    !!projectId()
  );
}

export type PushState = 'unsupported' | 'on' | 'off' | 'blocked';

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const Notifications = await import('expo-notifications');
  const permission = await Notifications.getPermissionsAsync();
  if (permission.granted) return 'on';
  return permission.canAskAgain ? 'off' : 'blocked';
}

/** Registers this phone. Asks for permission only when `ask` is set, so the question always follows a tap. */
export async function registerPush(ask = false): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const Notifications = await import('expo-notifications');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Learnify',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && ask && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return permission.canAskAgain ? 'off' : 'blocked';
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
  await api.post('/api/notifications/devices', { token, platform: Platform.OS });
  await AsyncStorage.setItem(TOKEN_KEY, token);
  return 'on';
}

/** Before signing out: this phone must not show the next person this person's notifications. */
export async function unregisterPush(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) {
      await AsyncStorage.removeItem(TOKEN_KEY);
      await api.post('/api/notifications/devices/remove', { token, platform: Platform.OS });
    }
  } catch {
    // Offline: the server drops the token when the next account on this phone registers it.
  }
}

/** Shows notifications while the app is open and reports the ones the user taps. Returns a stop function. */
export async function listenToPush(onOpen: (link: string) => void): Promise<() => void> {
  if (!pushSupported()) return () => undefined;
  const Notifications = await import('expo-notifications');
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  const open = (data: Record<string, unknown> | undefined) => {
    if (typeof data?.link === 'string') onOpen(data.link);
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    Notifications.clearLastNotificationResponse();
    open(last.notification.request.content.data);
  }
  const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
    open(response.notification.request.content.data),
  );
  return () => subscription.remove();
}
