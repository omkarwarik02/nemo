import { Stack } from 'expo-router';
import { OnboardingProvider } from '@/providers/OnboardingProvider';
import { colors } from '@/theme';

/** Hub, question flow and summary share one onboarding state. */
export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="questions" options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
      </Stack>
    </OnboardingProvider>
  );
}
