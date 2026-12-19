import { useState } from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { flow } from '@/lib/flow';
import { colors } from '@/theme';

/**
 * Sign up / sign in. If you're already signed in when this opens (e.g. a deep
 * link), go home. We check only once, on mount: after a successful sign-in the
 * screen itself navigates, so Nemo gets his moment to celebrate first.
 */
export default function AuthLayout() {
  const { status, user } = useAuth();
  const [signedInOnOpen] = useState(() => status === 'signedIn');
  if (signedInOnOpen) return <Redirect href={flow.homeFor(user)} />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }} />;
}
