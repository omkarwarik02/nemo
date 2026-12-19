import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInLeft,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Surface, Text } from '@/components/ui';
import { categoryColors, colors, radius, space, springs, themed } from '@/theme';

const ROWS = [0.72, 0.5, 0.64, 0.42, 0.58, 0.46];
const ROW_H = 22;
const CATEGORIES = [
  { label: 'Groceries', color: categoryColors[1] },
  { label: 'Rent', color: categoryColors[3] },
  { label: 'Transport', color: categoryColors[2] },
  { label: 'Eating out', color: categoryColors[0] },
];

/**
 * Slide 1: a statement being read line by line, with categories
 * "flying out" of it. Lines are abstract on purpose: no fake amounts.
 */
export function SortArt({ active }: { active: boolean }) {
  const scan = useSharedValue(0);
  useEffect(() => {
    if (!active) {
      cancelAnimation(scan);
      return;
    }
    scan.value = 0;
    scan.value = withRepeat(withTiming(ROWS.length - 1, { duration: 2400, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(scan);
  }, [active, scan]);

  const scanStyle = useAnimatedStyle(() => ({ transform: [{ translateY: scan.value * ROW_H }] }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Surface style={styles.sheet}>
        <View style={styles.sheetHead}>
          <View style={styles.fileBadge}>
            <Text variant="label" color="textOnAccent" style={styles.fileBadgeText}>
              PDF
            </Text>
          </View>
          <Text variant="caption" color="textMuted">
            statement.pdf
          </Text>
        </View>
        <View>
          <Animated.View style={[styles.scan, scanStyle]} />
          {ROWS.map((w, i) => (
            <View key={i} style={styles.row}>
              <View style={[styles.line, { width: `${w * 100}%` }]} />
              <View style={[styles.line, styles.lineShort]} />
            </View>
          ))}
        </View>
      </Surface>

      {/* Keyed on `active` so the pills remount and their entrance replays on every visit. */}
      <View style={styles.pills} key={active ? 'on' : 'off'}>
        {CATEGORIES.map((c, i) => (
          <Animated.View
            key={c.label}
            entering={active ? FadeInLeft.delay(250 + i * 260).springify().damping(springs.bouncy.damping + 4) : undefined}
            style={styles.pill}
          >
            <View style={[styles.pillDot, { backgroundColor: c.color }]} />
            <Text variant="caption" color="text">
              {c.label}
            </Text>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  sheet: {
    position: 'absolute',
    left: 0,
    top: '4%',
    width: '56%',
    padding: space.lg,
    borderRadius: radius.md,
    transform: [{ rotate: '-4deg' }],
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md },
  fileBadge: { backgroundColor: colors.accent, borderRadius: radius.xs, paddingHorizontal: 5, paddingVertical: 2 },
  fileBadgeText: { fontSize: 9 },
  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  line: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceSunken },
  lineShort: { width: '18%' },
  scan: {
    position: 'absolute',
    left: -space.sm,
    right: -space.sm,
    top: 0,
    height: ROW_H,
    borderRadius: radius.xs,
    backgroundColor: colors.nemoSoft,
  },
  pills: { position: 'absolute', right: 0, top: '2%', alignItems: 'flex-end', gap: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillDot: { width: 8, height: 8, borderRadius: 4 },
}));
