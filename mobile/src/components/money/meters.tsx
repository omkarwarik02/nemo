import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Icon, Text } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { colors, radius, space, themed } from '@/theme';

const inr = (n: number) => formatMoney(n, { decimals: false });

/**
 * Spent against a limit. The fill is ink while there's room, ochre past 85%,
 * claret once over; the status is also written out (never colour alone).
 */
export function BudgetMeter({ spent, limit, label, swatch, daysLeft, compact = false }: { spent: number; limit: number; label?: string; swatch?: string; daysLeft?: number; compact?: boolean }) {
  const ratio = limit > 0 ? spent / limit : 0;
  const over = spent > limit;
  const near = !over && ratio >= 0.85;
  const fill = over ? colors.negative : near ? colors.estimate : colors.ink;
  const reduced = useReducedMotion();
  const w = useSharedValue(reduced ? Math.min(1, ratio) : 0);
  useEffect(() => {
    w.set(reduced ? Math.min(1, ratio) : withTiming(Math.min(1, ratio), { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [ratio, reduced, w]);
  const bar = useAnimatedStyle(() => ({ width: `${w.get() * 100}%` }));

  const status = over ? `${inr(spent - limit)} over` : `${inr(limit - spent)} left`;
  return (
    <View
      style={styles.meter}
      accessible
      accessibilityLabel={`${label ? `${label}: ` : ''}${inr(spent)} spent of ${inr(limit)}, ${status}`}
    >
      {label && (
        <View style={styles.meterHead}>
          {swatch && <View style={[styles.swatch, { backgroundColor: swatch }]} />}
          <Text variant={compact ? 'body' : 'bodyStrong'} numberOfLines={1} style={styles.flex}>
            {label}
          </Text>
          <Text variant="moneySmall" color="textMuted">
            <Text variant="moneySmall">{inr(spent)}</Text> / {inr(limit)}
          </Text>
        </View>
      )}
      <View style={[styles.track, compact && styles.trackThin]}>
        <Animated.View style={[styles.fill, { backgroundColor: fill }, bar]} />
      </View>
      <View style={styles.statusRow}>
        {(over || near) && <Icon name="warning" size={14} color={over ? 'negative' : 'estimate'} />}
        <Text variant="caption" color={over ? 'negative' : near ? 'estimate' : 'textMuted'}>
          {status}
          {!over && daysLeft ? ` · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to go` : ''}
        </Text>
      </View>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Progress ring for a savings goal. */
export function GoalRing({ progress, color, size = 64, stroke = 7, children }: { progress: number; color: string; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? progress : 0);
  useEffect(() => {
    p.set(reduced ? progress : withTiming(progress, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [progress, reduced, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - Math.min(1, Math.max(0, p.get()))) }));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceSunken} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          animatedProps={props}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.ringCenter]}>{children}</View>
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  meter: { gap: space.sm },
  meterHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden' },
  trackThin: { height: 6 },
  fill: { height: '100%', borderRadius: radius.pill },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  ringCenter: { alignItems: 'center', justifyContent: 'center' },
}));
