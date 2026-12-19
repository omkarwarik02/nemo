import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { flow } from '@/lib/flow';
import { useNotificationSync } from '@/hooks/useNotificationSync';
import { colors } from '@/theme';

/** Everything behind sign-in. Signing out (or an expired session) lands on sign in. */
export default function AppLayout() {
  const { status, user } = useAuth();
  useNotificationSync(status === 'signedIn' ? user : null);
  if (status === 'loading') return null;
  if (status === 'signedOut') return <Redirect href={flow.signIn} />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" />
      {/* Quick forms slide up over the tabs. */}
      <Stack.Screen name="transaction" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="budget" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="goals/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="goals/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="chat/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="settings/notifications" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="settings/appearance" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="settings/privacy" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
