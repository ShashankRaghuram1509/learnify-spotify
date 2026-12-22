import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Extends app.json. A release build talks to the API set in EXPO_PUBLIC_API_URL at build time.
 * Plain-HTTP traffic is allowed only when that URL is http:// (a local or staging backend);
 * production builds should point at an https:// API.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? '';
  const allowHttp = apiUrl === '' || apiUrl.startsWith('http://');
  return {
    ...(config as ExpoConfig),
    ios: {
      ...config.ios,
      infoPlist: {
        ...config.ios?.infoPlist,
        ...(allowHttp ? { NSAppTransportSecurity: { NSAllowsArbitraryLoads: true } } : {}),
      },
    },
    plugins: [
      ...(config.plugins ?? []),
      ['expo-build-properties', { android: { usesCleartextTraffic: allowHttp } }],
    ],
  };
};
