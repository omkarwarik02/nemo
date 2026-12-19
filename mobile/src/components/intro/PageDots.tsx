import { View } from 'react-native';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { colors, radius, space, themed } from '@/theme';

/** Page indicator that stretches with the swipe, driven by scroll progress (0..count-1). */
export function PageDots({ count, progress }: { count: number; progress: SharedValue<number> }) {
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: count }, (_, i) => (
        <Dot key={i} index={i} progress={progress} />
      ))}
    </View>
  );
}

function Dot({ index, progress }: { index: number; progress: SharedValue<number> }) {
  // Plain strings: worklets must not hold the live (swappable) colours object.
  const on = colors.text;
  const off = colors.line;
  const style = useAnimatedStyle(() => {
    const d = Math.min(Math.abs(progress.value - index), 1);
    return {
      width: interpolate(d, [0, 1], [26, 8]),
      backgroundColor: interpolateColor(d, [0, 1], [on, off]),
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = themed(() => ({
  row: { flexDirection: 'row', gap: space.xs + 2, alignItems: 'center' },
  dot: { height: 8, borderRadius: radius.pill },
}));
