import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { colors, radius, space, springs, themed } from '@/theme';
import { haptics } from '@/lib/haptics';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'ink';
type Size = 'md' | 'lg';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  /** Stronger haptic for committing actions (save, submit). */
  commit?: boolean;
  style?: ViewStyle;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const look = (): Record<Variant, { bg: string; bgPressed: string; fg: 'textOnAccent' | 'text' | 'accent' | 'textOnInk'; border?: string }> => ({
  primary: { bg: colors.accent, bgPressed: colors.accentPressed, fg: 'textOnAccent' },
  ink: { bg: colors.ink, bgPressed: '#000', fg: 'textOnInk' },
  secondary: { bg: colors.surface, bgPressed: colors.surfaceSunken, fg: 'text', border: colors.border },
  ghost: { bg: 'transparent', bgPressed: colors.surfaceSunken, fg: 'accent' },
});

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  loading = false,
  disabled = false,
  icon,
  fullWidth = true,
  commit = false,
  style,
}: ButtonProps) {
  const scale = useSharedValue(1);
  const inactive = disabled || loading;
  const v = look()[variant];

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPressIn={() => {
        scale.set(withSpring(0.96, springs.press));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, springs.press));
      }}
      onPress={() => {
        if (commit) haptics.press();
        else haptics.tap();
        onPress?.();
      }}
      style={[fullWidth && styles.full, animated, style]}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.base,
            size === 'lg' ? styles.lg : styles.md,
            { backgroundColor: pressed ? v.bgPressed : v.bg },
            v.border && { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: v.border },
            inactive && styles.inactive,
          ]}
        >
          {loading ? (
            <ActivityIndicator color={colors[v.fg]} />
          ) : (
            <>
              {icon}
              <Text variant="button" color={v.fg}>
                {label}
              </Text>
            </>
          )}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = themed(() => ({
  full: { alignSelf: 'stretch' },
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    borderRadius: radius.pill,
  },
  lg: { minHeight: 56, paddingHorizontal: space.xl },
  md: { minHeight: 44, paddingHorizontal: space.lg },
  inactive: { opacity: 0.45 },
}));
