import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name:        'HisaabKitab',
  slug:        'hisaabkitab',
  version:     '1.0.0',
  orientation: 'portrait',
  scheme:      'hisaabkitab',
  android: {
    package:       'com.aditya.hisaabkitab',
    versionCode:   1,
    adaptiveIcon: {
      foregroundImage: './assets/icon.png',
      backgroundColor: '#0E3B2E',
    },
  },
  plugins: ['expo-router', 'expo-secure-store', 'expo-font'],
  extra: {
    // Set EXPO_PUBLIC_API_URL in your .env file.
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  },
});
