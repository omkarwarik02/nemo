import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Surface, Text } from '@/components/ui';
import { colors, radius, space, themed } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Bar fills are only visual proportions: no amounts are shown. */
const BUDGETS = [
  { label: 'Groceries', fill: 0.58 },
  { label: 'Transport', fill: 0.34 },
  { label: 'Shopping', fill: 0.92, warn: true },
];

const RING = 96;
const STROKE = 10;
const R = (RING - STROKE) / 2;
const C = 2 * Math.PI * R;

/** Slide 2: budgets filling up (one nearing its limit) and a goal ring growing. */
export function PlanArt({ active }: { active: boolean }) {
  const t = useSharedValue(0);

  useEffect(() => {
    if (active) {
      t.value = 0;
      t.value = withDelay(200, withTiming(1, { duration: 1400, easing: Easing.out(Easing.cubic) }));
    } else {
      t.value = withTiming(0, { duration: 200 });
    }
  }, [active, t]);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - 0.68 * t.value) }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Surface style={styles.card}>
        <Text variant="label" color="textMuted" style={styles.cardTitle}>
          This month
        </Text>
        {BUDGETS.map((b, i) => (
          <BudgetRow key={b.label} {...b} t={t} index={i} />
        ))}
      </Surface>

      <View style={styles.goal}>
        <View style={{ width: RING, height: RING }}>
          <Svg width={RING} height={RING} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={RING / 2} cy={RING / 2} r={R} stroke={colors.surfaceSunken} strokeWidth={STROKE} fill="none" />
            <AnimatedCircle
              cx={RING / 2}
              cy={RING / 2}
              r={R}
              stroke={colors.positive}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${C} ${C}`}
              animatedProps={ringProps}
              fill="none"
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Flag />
          </View>
        </View>
        <Text variant="caption" color="textMuted" style={styles.goalLabel}>
          Trip fund
        </Text>
      </View>
    </View>
  );
}

function BudgetRow({ label, fill, warn, t, index }: { label: string; fill: number; warn?: boolean; t: SharedValue<number>; index: number }) {
  const good = colors.positive;
  const tight = colors.estimate;
  const barStyle = useAnimatedStyle(() => {
    // Rows start a little after each other.
    const p = Math.min(Math.max((t.value - index * 0.12) / 0.76, 0), 1);
    const w = fill * p;
    return {
      width: `${w * 100}%`,
      backgroundColor: warn ? interpolateColor(w, [0.6, 0.9], [good, tight]) : good,
    };
  });
  const tagStyle = useAnimatedStyle(() => ({ opacity: warn && t.value > 0.85 ? withTiming(1) : withTiming(0) }));

  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <Text variant="caption" color="text">
          {label}
        </Text>
        {warn && (
          <Animated.View style={[styles.warnTag, tagStyle]}>
            <Text variant="label" color="estimate" style={styles.warnText}>
              Near limit
            </Text>
          </Animated.View>
        )}
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.bar, barStyle]} />
      </View>
    </View>
  );
}

function Flag() {
  return (
    <View style={styles.flag}>
      <View style={styles.flagPole} />
      <View style={styles.flagCloth} />
    </View>
  );
}

const styles = themed(() => ({
  card: { position: 'absolute', left: 0, right: '18%', top: '2%', padding: space.lg, borderRadius: radius.md, gap: space.md },
  cardTitle: { marginBottom: space.xxs },
  row: { gap: space.xs + 2 },
  rowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill },
  warnTag: { backgroundColor: colors.estimateSoft, borderRadius: radius.xs, paddingHorizontal: space.xs + 2, paddingVertical: 2 },
  warnText: { fontSize: 9 },
  goal: { position: 'absolute', right: 0, bottom: '6%', alignItems: 'center' },
  goalLabel: { marginTop: space.xs },
  ringCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  flag: { width: 22, height: 26 },
  flagPole: { position: 'absolute', left: 3, top: 0, bottom: 0, width: 3, borderRadius: 2, backgroundColor: colors.text },
  flagCloth: {
    position: 'absolute',
    left: 6,
    top: 1,
    width: 15,
    height: 11,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.accent,
  },
}));
