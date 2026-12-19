import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { colors, radius, space, springs, themed } from '@/theme';
import { Text } from '@/components/ui';
import { Nemo } from './Nemo';
import type { NemoExpression } from './art';

type NemoSaysProps = {
  message?: string;
  expression?: NemoExpression;
  size?: number;
  /** Show three bouncing dots instead of text (Nemo is "typing"). */
  typing?: boolean;
  /** Bubble style: light card or Nemo-tinted tip. */
  tone?: 'card' | 'tip';
};

/** Nemo + a speech bubble. Used for tips, empty states, errors and onboarding questions. */
export function NemoSays({ message, expression = 'idle', size = 72, typing = false, tone = 'card' }: NemoSaysProps) {
  return (
    <View style={styles.row}>
      <Nemo expression={typing ? 'thinking' : expression} size={size} interactive />
      <Animated.View
        key={message}
        entering={FadeInDown.springify().damping(springs.gentle.damping)}
        style={[styles.bubble, tone === 'tip' ? styles.tip : styles.card]}
      >
        {typing ? <TypingDots /> : <Text variant="bodyLarge">{message}</Text>}
      </Animated.View>
    </View>
  );
}

function TypingDot({ delay }: { delay: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(delay, withRepeat(withSequence(withTiming(-5, { duration: 260 }), withTiming(0, { duration: 260 }), withTiming(0, { duration: 300 })), -1));
  }, [y, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[styles.typingDot, style]} />;
}

function TypingDots() {
  return (
    <View style={styles.typing} accessibilityLabel="Nemo is typing">
      <TypingDot delay={0} />
      <TypingDot delay={140} />
      <TypingDot delay={280} />
    </View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  bubble: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingVertical: space.md + 2,
    borderRadius: radius.lg,
    borderBottomLeftRadius: radius.xs,
    marginBottom: space.lg,
  },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tip: { backgroundColor: colors.nemoSoft },
  typing: { flexDirection: 'row', gap: 6, paddingVertical: 8 },
  typingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.textMuted },
}));
