import { Stack } from 'expo-router';
import { colors } from '@/theme';

/** Statement upload → review. */
export default function StatementsLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }} />;
}
