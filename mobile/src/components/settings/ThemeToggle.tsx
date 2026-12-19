/**
 * One-tap light / dark switch. Shows where you can go: a moon in light mode,
 * a sun in dark mode. A theme change remounts the screens, so the new icon
 * spins in once right after a tap (not on every mount).
 */
import { Pressable } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Icon } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';
import { haptics } from '@/lib/haptics';
import { colors, radius, themed } from '@/theme';

let justToggled = false;

export function ThemeToggle() {
  const { scheme, setPreference } = useTheme();
  const dark = scheme === 'dark';
  const animate = justToggled;
  justToggled = false;

  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        justToggled = true;
        setPreference(dark ? 'light' : 'dark');
      }}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: dark }}
      accessibilityLabel="Dark mode"
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Animated.View entering={animate ? ZoomIn.springify().damping(12) : undefined}>
        <Icon name={dark ? 'sun' : 'moon'} size={20} />
      </Animated.View>
    </Pressable>
  );
}

const styles = themed(() => ({
  button: { width: 42, height: 42, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: colors.surfaceSunken },
}));
