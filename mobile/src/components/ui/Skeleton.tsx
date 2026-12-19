import { useEffect } from 'react';
import { View, type DimensionValue, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, easing, radius, space, themed } from '@/theme';

type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  rounded?: keyof typeof radius;
  style?: ViewStyle;
};

/** A soft "breathing" placeholder, calmer than a shimmer sweep. */
export function Skeleton({ width = '100%', height = 16, rounded = 'sm', style }: SkeletonProps) {
  const t = useSharedValue(0);

  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 900, easing: easing.inOut }), -1, true);
    return () => cancelAnimation(t);
  }, [t]);

  const animated = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [0, 1], [0.55, 1]) }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: radius[rounded], backgroundColor: colors.surfaceSunken }, animated, style]}
    />
  );
}

/** Ready-made skeleton for a transaction-style list row. */
export function SkeletonRow() {
  return (
    <View style={styles.row}>
      <Skeleton width={40} height={40} rounded="md" />
      <View style={styles.lines}>
        <Skeleton width="60%" height={14} />
        <Skeleton width="35%" height={12} />
      </View>
      <Skeleton width={64} height={16} />
    </View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  lines: { flex: 1, gap: space.xs + 2 },
}));
