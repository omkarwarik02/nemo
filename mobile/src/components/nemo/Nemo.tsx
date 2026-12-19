import { useEffect, useRef } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { colors, springs, themed } from '@/theme';
import { haptics } from '@/lib/haptics';
import { DROP_PATH, FEET_Y, NEMO, placePose, poseFor, poses, SPARKLE_PATH, type NemoExpression, type NemoPose } from './art';

export type NemoProps = {
  expression?: NemoExpression;
  /** Nemo is laid out in a size × size box, feet near the bottom. */
  size?: number;
  /** Turn off idle motion (e.g. in lists or reduced motion). */
  still?: boolean;
  /** Tapping Nemo makes him react. */
  interactive?: boolean;
  onPress?: () => void;
};

/**
 * Per-expression motion: float height (grid units), float period (ms),
 * resting tilt (deg), rocking amplitude (deg) and sag (squash when worried).
 */
const motion: Record<NemoExpression, { amp: number; period: number; tilt: number; rock: number; sag: number }> = {
  idle: { amp: 5, period: 2600, tilt: 0, rock: 1.2, sag: 0 },
  happy: { amp: 7, period: 1700, tilt: 0, rock: 4, sag: 0 },
  thinking: { amp: 3, period: 3200, tilt: 6, rock: 0.8, sag: 0 },
  celebrating: { amp: 0, period: 1800, tilt: 0, rock: 2.5, sag: 0 },
  concerned: { amp: 2.5, period: 3400, tilt: -4, rock: 0.6, sag: 0.04 },
};

const POSES: NemoPose[] = ['wave', 'jar'];

/**
 * Nemo, the companion, drawn from the official art. Always alive: he floats,
 * breathes (squash and stretch from the feet), rocks, and blinks. Changing
 * `expression` crossfades the pose and triggers a little "pop" reaction.
 */
export function Nemo({ expression = 'idle', size = 160, still = false, interactive = false, onPress }: NemoProps) {
  const m = motion[expression];
  const pose = poseFor[expression];
  const u = size / 200; // 1 unit on a 200-grid, in pixels

  const float = useSharedValue(0);
  const breath = useSharedValue(0);
  const rock = useSharedValue(0);
  const tilt = useSharedValue(0);
  const sag = useSharedValue(0);
  const pop = useSharedValue(1);
  const jump = useSharedValue(0);
  const blink = useSharedValue(1);
  const poseT = useSharedValue(pose === 'jar' ? 1 : 0);

  // Continuous idle loops (restart when the expression changes speed).
  useEffect(() => {
    if (still) return;
    float.set(0);
    float.set(withRepeat(withTiming(1, { duration: m.period / 2, easing: Easing.inOut(Easing.sin) }), -1, true));
    breath.set(withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }), -1, true));
    rock.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: m.period / 2, easing: Easing.inOut(Easing.sin) }),
          withTiming(-1, { duration: m.period / 2, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    return () => {
      cancelAnimation(float);
      cancelAnimation(breath);
      cancelAnimation(rock);
    };
  }, [still, m.period, float, breath, rock]);

  // Pose + reaction on expression change.
  const first = useRef(true);
  useEffect(() => {
    tilt.set(withSpring(m.tilt, springs.gentle));
    sag.set(withSpring(m.sag, springs.gentle));
    poseT.set(withTiming(pose === 'jar' ? 1 : 0, { duration: 160 }));
    if (!first.current) {
      pop.set(withSequence(withTiming(1.08, { duration: 110 }), withSpring(1, springs.bouncy)));
    }
    first.current = false;

    if (expression === 'celebrating' && !still) {
      jump.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 280, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) }),
            withTiming(0, { duration: 260 }),
          ),
          -1,
        ),
      );
    } else {
      cancelAnimation(jump);
      jump.set(withTiming(0, { duration: 200 }));
    }
  }, [expression, pose, still, m.tilt, m.sag, tilt, sag, pop, jump, poseT]);

  // Blinking at natural, irregular intervals; sometimes a double blink.
  useEffect(() => {
    if (still || expression === 'celebrating') {
      blink.set(1);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const close = () => withSequence(withTiming(0, { duration: 60 }), withDelay(70, withTiming(1, { duration: 60 })));
    const schedule = () => {
      timer = setTimeout(() => {
        blink.set(Math.random() < 0.2 ? withSequence(close(), withDelay(90, close())) : close());
        schedule();
      }, 2200 + Math.random() * 2800);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [still, expression, blink]);

  const characterStyle = useAnimatedStyle(() => {
    const y = -m.amp * float.get() * u - jump.get() * 26 * u;
    // Squash a bit right before take-off / on landing when jumping.
    const squash = expression === 'celebrating' ? interpolate(jump.get(), [0, 0.15, 1], [0.94, 1.02, 1]) : 1;
    const b = interpolate(breath.get(), [0, 1], [0, 0.02]);
    const sagNow = sag.get();
    return {
      transform: [
        { translateY: y },
        { rotate: `${tilt.get() + rock.get() * m.rock}deg` },
        { scale: pop.get() },
        { scaleX: 1 + b * 0.6 + (1 - squash) * 0.6 + sagNow * 0.5 },
        { scaleY: (1 + b) * squash * (1 - sagNow) },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    const lift = float.get() * (m.amp / 7) + jump.get();
    return {
      opacity: interpolate(lift, [0, 1], [0.16, 0.07]),
      transform: [{ scaleX: interpolate(lift, [0, 1], [1, 0.72]) }],
    };
  });

  const handlePress = () => {
    haptics.tap();
    pop.set(withSequence(withTiming(0.9, { duration: 90 }), withSpring(1, springs.bouncy)));
    tilt.set(withSequence(withTiming(m.tilt - 8, { duration: 90 }), withSpring(m.tilt, springs.bouncy)));
    // A tap is also a little "hello": he blinks at you.
    blink.set(withSequence(withTiming(0, { duration: 60 }), withDelay(90, withTiming(1, { duration: 80 }))));
    onPress?.();
  };

  const content = (
    <View style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel={`Nemo, ${expression}`}>
      {/* Ground shadow */}
      <Animated.View
        style={[
          styles.shadow,
          { width: size * 0.6, height: size * 0.07, left: size * 0.2, top: size * FEET_Y - size * 0.03, borderRadius: size },
          shadowStyle,
        ]}
      />

      {/* Squash/stretch and tilt pivot from the feet, like a real soft body. */}
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `50% ${FEET_Y * 100}%` }, characterStyle]}>
        {POSES.map((p) => (
          <PoseLayer key={p} pose={p} index={p === 'jar' ? 1 : 0} poseT={poseT} blink={blink} size={size} />
        ))}

        {!still && expression === 'celebrating' && <Sparkles u={u} />}
        {!still && expression === 'thinking' && <ThoughtDots u={u} />}
        {!still && expression === 'concerned' && <SweatDrop u={u} />}
      </Animated.View>
    </View>
  );

  if (!interactive && !onPress) return content;
  return (
    <Pressable onPress={handlePress} hitSlop={8} accessibilityRole="button" accessibilityLabel="Nemo">
      {content}
    </Pressable>
  );
}

/* ---------- One pose image + its blink lids ---------- */

function PoseLayer({
  pose,
  index,
  poseT,
  blink,
  size,
}: {
  pose: NemoPose;
  index: number;
  poseT: SharedValue<number>;
  blink: SharedValue<number>;
  size: number;
}) {
  const art = poses[pose];
  const box = placePose(art, size);

  // Both poses stay mounted (no decode flash on switch); we crossfade between them.
  const layerStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(Math.abs(poseT.get() - index), 1) }));
  // Lids show only while the eyes are (nearly) shut.
  const lidStyle = useAnimatedStyle(() => ({ opacity: interpolate(blink.get(), [0.25, 0.6], [1, 0], 'clamp') }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height }, layerStyle]}
    >
      <Image source={art.source} style={{ width: box.width, height: box.height }} fadeDuration={0} />
      <Animated.View style={[StyleSheet.absoluteFill, lidStyle]}>
        <Svg width={box.width} height={box.height} viewBox={`0 0 ${art.width} ${art.height}`}>
          {/* Lids: solid over the eye, feathered at the edge so they melt into the skin. */}
          <Defs>
            {art.eyes.map((e, i) => (
              <RadialGradient key={i} id={`lid-${pose}-${i}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={e.lid} stopOpacity={1} />
                <Stop offset="0.74" stopColor={e.lid} stopOpacity={1} />
                <Stop offset="1" stopColor={e.lid} stopOpacity={0} />
              </RadialGradient>
            ))}
          </Defs>
          {art.eyes.map((e, i) => (
            <Ellipse key={`lid${i}`} cx={e.cx} cy={e.cy} rx={e.rx + 12} ry={e.ry + 12} fill={`url(#lid-${pose}-${i})`} />
          ))}
          {art.eyes.map((e, i) => (
            <Path
              key={`lash${i}`}
              d={`M${e.cx - e.rx * 0.85} ${e.cy + 2} Q${e.cx} ${e.cy + e.ry * 0.7} ${e.cx + e.rx * 0.85} ${e.cy + 2}`}
              stroke={NEMO.ink}
              strokeWidth={6}
              strokeLinecap="round"
              fill="none"
            />
          ))}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/* ---------- Expression extras ---------- */

function useLoop(delay: number, duration: number) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.quad) }), -1, false)));
    return () => cancelAnimation(t);
  }, [t, delay, duration]);
  return t;
}

function Sparkle({ x, y, s, delay, color, u }: { x: number; y: number; s: number; delay: number; color: string; u: number }) {
  const t = useLoop(delay, 900);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.get(), [0, 0.3, 0.7, 1], [0, 1, 1, 0]),
    transform: [{ scale: interpolate(t.get(), [0, 0.4, 1], [0.3, 1.1, 0.6]) }, { rotate: `${t.get() * 90}deg` }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x * u, top: y * u, width: s * u, height: s * u }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 20 20">
        <Path d={SPARKLE_PATH} fill={color} />
      </Svg>
    </Animated.View>
  );
}

function Sparkles({ u }: { u: number }) {
  return (
    <>
      <Sparkle u={u} x={4} y={30} s={22} delay={0} color={NEMO.gold} />
      <Sparkle u={u} x={172} y={14} s={24} delay={250} color={NEMO.deep} />
      <Sparkle u={u} x={182} y={96} s={16} delay={500} color={NEMO.gold} />
      <Sparkle u={u} x={-4} y={118} s={14} delay={700} color={NEMO.blush} />
    </>
  );
}

function Dot({ x, y, r, t, start, u }: { x: number; y: number; r: number; t: SharedValue<number>; start: number; u: number }) {
  const style = useAnimatedStyle(() => {
    const p = interpolate(t.get(), [start, start + 0.25, 0.85, 1], [0, 1, 1, 0], 'clamp');
    return { opacity: p, transform: [{ scale: 0.6 + p * 0.4 }] };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: (x - r) * u, top: (y - r) * u, width: r * 2 * u, height: r * 2 * u, borderRadius: r * u },
        styles.dot,
        style,
      ]}
    />
  );
}

function ThoughtDots({ u }: { u: number }) {
  const t = useLoop(0, 1800);
  return (
    <>
      <Dot u={u} t={t} start={0} x={160} y={44} r={5} />
      <Dot u={u} t={t} start={0.15} x={174} y={26} r={7} />
      <Dot u={u} t={t} start={0.3} x={190} y={4} r={9.5} />
    </>
  );
}

function SweatDrop({ u }: { u: number }) {
  const t = useLoop(300, 1600);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.get(), [0, 0.2, 0.8, 1], [0, 1, 1, 0]),
    transform: [{ translateY: t.get() * 14 * u }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 150 * u, top: 58 * u, width: 15 * u, height: 22 * u }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 20 26">
        <Path d={DROP_PATH} fill="#8FC1D1" />
      </Svg>
    </Animated.View>
  );
}

const styles = themed(() => ({
  shadow: { position: 'absolute', backgroundColor: '#2C4A40' },
  dot: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
}));
