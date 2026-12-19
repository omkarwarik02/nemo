import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, springs, themed } from '@/theme';

type WordmarkProps = {
  size?: number;
  /** Letters rise in one by one. Off = static logotype. */
  animate?: boolean;
  /** Delay before the first letter, ms. */
  delay?: number;
  color?: string;
};

const LETTERS = ['n', 'e', 'm', 'o'];

/**
 * The "nemo" logotype: Bricolage Grotesque ExtraBold, tight tracking,
 * with a mint dot standing in for a full stop: Nemo's colour.
 */
export function Wordmark({ size = 44, animate = false, delay = 0, color = colors.text }: WordmarkProps) {
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="Nemo">
      {LETTERS.map((l, i) => (
        <Letter key={i} char={l} index={i} size={size} animate={animate} delay={delay} color={color} />
      ))}
      <Dot size={size} animate={animate} delay={delay + LETTERS.length * 70 + 120} />
    </View>
  );
}

function useEntrance(animate: boolean, delay: number) {
  const t = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return;
    t.value = withDelay(delay, withSpring(1, springs.bouncy));
  }, [animate, delay, t]);
  return t;
}

function Letter({
  char,
  index,
  size,
  animate,
  delay,
  color,
}: {
  char: string;
  index: number;
  size: number;
  animate: boolean;
  delay: number;
  color: string;
}) {
  const t = useEntrance(animate, delay + index * 70);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.4], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(t.value, [0, 1], [size * 0.5, 0]) }, { rotate: `${interpolate(t.value, [0, 1], [index % 2 ? 8 : -8, 0])}deg` }],
  }));
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[
        { fontFamily: fonts.displayHeavy, fontSize: size, lineHeight: size * 1.1, letterSpacing: -size * 0.045, color },
        style,
      ]}
    >
      {char}
    </Animated.Text>
  );
}

function Dot({ size, animate, delay }: { size: number; animate: boolean; delay: number }) {
  const t = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return;
    // Drops in, squashes on landing, settles.
    t.value = withDelay(delay, withTiming(1, { duration: 520, easing: Easing.out(Easing.back(2.2)) }));
  }, [animate, delay, t]);
  const d = size * 0.2;
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.2], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(t.value, [0, 1], [-size * 0.8, 0]) }, { scale: interpolate(t.value, [0, 1], [0.4, 1]) }],
  }));
  return (
    <Animated.View
      style={[
        { width: d, height: d, borderRadius: d / 2, marginLeft: size * 0.04, marginBottom: size * 0.2, backgroundColor: colors.nemoDeep },
        style,
      ]}
    />
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
}));
