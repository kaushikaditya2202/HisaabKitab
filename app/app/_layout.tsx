import { useEffect } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { useFonts, BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import {
  Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold,
  Manrope_700Bold, Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { AuthProvider, useAuth } from '../src/auth';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Colors } from '../src/theme';

// Shows the real error on screen (instead of a blank screen) if a screen crashes.
export { ErrorBoundary } from 'expo-router';

function Guard() {
  const { token, loading } = useAuth();
  const segments            = useSegments();
  const router              = useRouter();
  const navState            = useRootNavigationState();

  useEffect(() => {
    // Do not navigate until the navigator is mounted, or the app ends on a blank screen.
    if (!navState?.key || loading) return;
    const inAuth = segments[0] === 'login';
    if (!token && !inAuth) router.replace('/login');
    if (token && inAuth)   router.replace('/');
  }, [token, loading, segments, navState?.key]);

  if (loading) {
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }]}
      >
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }
  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_700Bold,
    Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold,
    Manrope_700Bold, Manrope_800ExtraBold,
  });

  // If fonts fail to load, continue with system fonts instead of staying blank forever.
  if (!fontsLoaded && !fontError) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background }} />
    );
  }

  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="index" />
        <Stack.Screen name="add-lender" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="lender/[id]" />
        <Stack.Screen name="lender/[id]/add-entry" />
      </Stack>
      <Guard />
    </AuthProvider>
  );
}
