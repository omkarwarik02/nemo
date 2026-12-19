import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, Easing } from 'react-native-reanimated';
import { Icon, Text } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { colors, radius, space, themed } from '@/theme';
import { monthName, monthShort, type MonthSummary } from '@/services/dashboard';
import type { Category } from '@/services/statements';

/* ---------- Spending by month: columns, the selected month emphasised ---------- */

const CHART_H = 120;

type MonthBarsProps = { months: MonthSummary[]; selected: string; onSelect: (key: string) => void };

/** Doubles as the month picker: tap a column to see that month everywhere. */
export function MonthBars({ months, selected, onSelect }: MonthBarsProps) {
  const max = Math.max(1, ...months.map((m) => m.spent));
  return (
    <View>
      <View style={styles.columns}>
        {months.map((m, i) => (
          <Column
            key={m.key}
            month={m}
            fraction={m.spent / max}
            selected={m.key === selected}
            delay={i * 60}
            onPress={() => {
              if (m.key === selected) return;
              haptics.select();
              onSelect(m.key);
            }}
          />
        ))}
      </View>
      <View style={styles.baseline} />
      <View style={styles.monthLabels}>
        {months.map((m) => (
          <Text key={m.key} variant="caption" color={m.key === selected ? 'text' : 'textFaint'} align="center" style={[styles.monthLabel, m.key === selected && styles.monthLabelOn]}>
            {monthShort(m.key)}
          </Text>
        ))}
      </View>
    </View>
  );
}

function Column({ month, fraction, selected, delay, onPress }: { month: MonthSummary; fraction: number; selected: boolean; delay: number; onPress: () => void }) {
  const h = useSharedValue(0);
  useEffect(() => {
    h.set(withDelay(delay, withTiming(fraction, { duration: 520, easing: Easing.out(Easing.cubic) })));
  }, [fraction, delay, h]);
  const barStyle = useAnimatedStyle(() => ({ height: Math.max(3, h.get() * (CHART_H - 26)) }));

  return (
    <Pressable
      onPress={onPress}
      style={styles.column}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${monthName(month.key)}${month.partial ? ', partial month' : ''}: spent ${formatMoney(month.spent)}`}
    >
      {selected && (
        <Text variant="moneySmall" style={styles.colValue} numberOfLines={1}>
          {formatMoney(month.spent, { compact: true })}
        </Text>
      )}
      <Animated.View style={[styles.bar, { backgroundColor: selected ? colors.text : colors.barRest }, month.partial && !selected && styles.partial, barStyle]} />
    </Pressable>
  );
}

/* ---------- Where it went: ranked bars, one hue; the swatch carries identity ---------- */

type CategoryBarsProps = { rows: { category: string; total: number }[]; categories: Map<string, Category>; limit?: number };

export function CategoryBars({ rows, categories, limit = 5 }: CategoryBarsProps) {
  const top = rows.slice(0, limit);
  const rest = rows.slice(limit).reduce((s, r) => s + r.total, 0);
  const list = rest > 0 ? [...top, { category: '__rest', total: rest }] : top;
  const max = Math.max(1, ...list.map((r) => r.total));
  const total = rows.reduce((s, r) => s + r.total, 0);

  return (
    <View style={styles.rankList}>
      {list.map((r, i) => {
        const cat = categories.get(r.category);
        const name = r.category === '__rest' ? 'Everything else' : (cat?.label ?? r.category);
        return (
          <View key={r.category} style={styles.rankRow} accessible accessibilityLabel={`${name}: ${formatMoney(r.total)}, ${Math.round((r.total / total) * 100)} percent`}>
            <View style={styles.rankHead}>
              <View style={[styles.swatch, { backgroundColor: r.category === '__rest' ? colors.textFaint : (cat?.color ?? colors.textFaint) }]} />
              <Text variant="body" style={styles.flex} numberOfLines={1}>
                {name}
              </Text>
              <Text variant="caption" color="textFaint" style={styles.share}>
                {Math.round((r.total / total) * 100)}%
              </Text>
              <Text variant="money">{formatMoney(r.total, { decimals: false })}</Text>
            </View>
            <Track fraction={r.total / max} delay={i * 50} />
          </View>
        );
      })}
    </View>
  );
}

function Track({ fraction, delay }: { fraction: number; delay: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withDelay(delay, withTiming(fraction, { duration: 560, easing: Easing.out(Easing.cubic) })));
  }, [fraction, delay, w]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(1.5, w.get() * 100)}%` }));
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, fill]} />
    </View>
  );
}

/* ---------- Pace: this month vs a usual month ---------- */

type PaceProps = { spent: number; usual: number; partial: boolean ; /** e.g. "Typical by the 19th" when comparing part of a month. */ usualLabel?: string };

/** A meter with a marker at "usual". Status is said in words and an icon, not colour alone. */
export function PaceMeter({ spent, usual, partial, usualLabel = 'Usual' }: PaceProps) {
  const ratio = usual > 0 ? spent / usual : 0;
  const diff = ratio - 1;
  const status = diff > 0.05 ? 'over' : diff < -0.05 ? 'under' : 'even';
  const scale = Math.max(spent, usual) * 1.15;

  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withTiming(spent / scale, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [spent, scale, w]);
  const fill = useAnimatedStyle(() => ({ width: `${w.get() * 100}%` }));

  const words =
    status === 'over' ? `${Math.round(diff * 100)}% more than usual` : status === 'under' ? `${Math.round(-diff * 100)}% less than usual` : 'About your usual';
  return (
    <View style={styles.pace}>
      <View style={styles.paceHead}>
        <Icon name={status === 'over' ? 'warning' : 'check'} size={16} color={status === 'over' ? 'estimate' : 'positive'} />
        <Text variant="bodyStrong" color={status === 'over' ? 'estimate' : status === 'under' ? 'positive' : 'text'}>
          {words}
          {partial ? ' so far' : ''}
        </Text>
      </View>
      <View style={styles.paceTrack}>
        <Animated.View style={[styles.paceFill, { backgroundColor: status === 'over' ? colors.estimate : colors.text }, fill]} />
        <View style={[styles.marker, { left: `${(usual / scale) * 100}%` }]} />
      </View>
      <View style={styles.paceLegend}>
        <Text variant="caption" color="textMuted">
          Spent {formatMoney(spent, { decimals: false })}
        </Text>
        <Text variant="caption" color="textMuted">
          {usualLabel} {formatMoney(usual, { decimals: false })}
        </Text>
      </View>
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-end', height: CHART_H, gap: space.md },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  colValue: { marginBottom: space.xs },
  bar: { width: '100%', maxWidth: 44, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  partial: { opacity: 0.55 },
  baseline: { height: 1, backgroundColor: colors.border },
  monthLabels: { flexDirection: 'row', gap: space.md, marginTop: space.xs },
  monthLabel: { flex: 1 },
  monthLabelOn: { fontWeight: '700' },
  rankList: { gap: space.md },
  rankRow: { gap: 6 },
  rankHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  share: { width: 36, textAlign: 'right' },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.text },
  pace: { gap: space.sm },
  paceHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  paceTrack: { height: 10, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'visible', justifyContent: 'center' },
  paceFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.pill },
  marker: { position: 'absolute', width: 2, height: 18, marginLeft: -1, borderRadius: 1, backgroundColor: colors.text },
  paceLegend: { flexDirection: 'row', justifyContent: 'space-between' },
}));
