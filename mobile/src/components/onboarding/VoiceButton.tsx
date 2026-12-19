import { useEffect } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, Text } from '@/components/ui';
import { colors, radius, space, themed } from '@/theme';
import type { VoiceStatus } from '@/hooks/useVoiceAnswer';

type Props = { status: VoiceStatus; level: number; durationMs: number; onStart: () => void; onStop: () => void };

/**
 * Tap to talk, tap again to stop. While recording, a ring breathes with your
 * voice level and a soft halo pulses, so it's obvious Nemo is listening.
 */
export function VoiceButton({ status, level, durationMs, onStart, onStop }: Props) {
  const recording = status === 'recording';
  const processing = status === 'processing';

  const ring = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    ring.set(withSpring(level, { damping: 12, stiffness: 180 }));
  }, [level, ring]);

  useEffect(() => {
    if (recording) pulse.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false));
    else {
      cancelAnimation(pulse);
      pulse.set(0);
    }
  }, [recording, pulse]);

  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + ring.get() * 0.45 }], opacity: recording ? 0.35 : 0 }));
  const haloStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.get() * 0.9 }], opacity: recording ? 0.25 * (1 - pulse.get()) : 0 }));

  const seconds = Math.floor(durationMs / 1000);
  const label = processing ? 'Listening back…' : recording ? `Listening… 0:${String(seconds).padStart(2, '0')}  ·  tap to stop` : 'Tap to answer by voice';

  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        <Animated.View style={[styles.halo, haloStyle]} />
        <Animated.View style={[styles.ring, ringStyle]} />
        <Pressable
          onPress={recording ? onStop : onStart}
          disabled={processing}
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Stop recording' : 'Answer by voice'}
          accessibilityState={{ busy: processing }}
          style={({ pressed }) => [styles.button, recording && styles.buttonRec, pressed && styles.pressed]}
        >
          {processing ? (
            <ActivityIndicator color={colors.textOnAccent} />
          ) : recording ? (
            <Icon name="stop" size={26} color="textOnAccent" />
          ) : (
            <Icon name="mic" size={28} color="textOnAccent" />
          )}
        </Pressable>
      </View>
      <Text variant="caption" color="textMuted" align="center" accessibilityLiveRegion="polite">
        {label}
      </Text>
    </View>
  );
}

const SIZE = 68;
const styles = themed(() => ({
  wrap: { alignItems: 'center', gap: space.sm },
  stage: { width: SIZE * 1.9, height: SIZE * 1.5, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: radius.pill, backgroundColor: colors.accent },
  ring: { position: 'absolute', width: SIZE + 16, height: SIZE + 16, borderRadius: radius.pill, backgroundColor: colors.accentSoft, borderWidth: 2, borderColor: colors.accent },
  button: { width: SIZE, height: SIZE, borderRadius: radius.pill, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  buttonRec: { backgroundColor: colors.accent },
  pressed: { transform: [{ scale: 0.94 }] },
}));
