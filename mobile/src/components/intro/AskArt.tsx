import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { colors, radius, space, springs, themed } from '@/theme';

/**
 * Slide 3: a short chat playing out. The user asks, Nemo types, Nemo answers.
 * The answer shows *how* Nemo works (from your own data) instead of a made-up figure.
 */
export function AskArt({ active }: { active: boolean }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!active) return;
    const timers = [setTimeout(() => setStep(1), 250), setTimeout(() => setStep(2), 1050), setTimeout(() => setStep(3), 2300)];
    return () => {
      timers.forEach(clearTimeout);
      setStep(0);
    };
  }, [active]);

  const enter = FadeInDown.springify().damping(springs.gentle.damping);

  return (
    <View style={styles.root}>
      {step >= 1 && (
        <Animated.View entering={enter} style={[styles.bubble, styles.user]}>
          <Text variant="body" color="textOnInk">
            Can I afford a weekend trip this month?
          </Text>
        </Animated.View>
      )}
      {step === 2 && (
        <Animated.View entering={enter} exiting={FadeOut.duration(120)} style={[styles.bubble, styles.nemo, styles.typing]}>
          <Dot delay={0} />
          <Dot delay={140} />
          <Dot delay={280} />
        </Animated.View>
      )}
      {step >= 3 && (
        <Animated.View entering={enter} style={[styles.bubble, styles.nemo]}>
          <Text variant="body" color="text">
            Let me check what’s left after your bills and your savings goal…
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

function Dot({ delay }: { delay: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(delay, withRepeat(withSequence(withTiming(-4, { duration: 240 }), withTiming(0, { duration: 240 }), withTiming(0, { duration: 260 })), -1));
  }, [y, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = themed(() => ({
  root: { ...StyleSheet.absoluteFill, justifyContent: 'flex-start', gap: space.md, paddingTop: '4%' },
  bubble: { maxWidth: '78%', paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.lg },
  user: { alignSelf: 'flex-end', backgroundColor: colors.ink, borderBottomRightRadius: radius.xs },
  // Nemo's bubbles sit to the right of Nemo, who stands bottom-left on this slide.
  nemo: {
    alignSelf: 'flex-end',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: radius.xs,
    marginRight: '8%',
  },
  typing: { flexDirection: 'row', gap: 6, paddingVertical: space.md + 4 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.textMuted },
}));
