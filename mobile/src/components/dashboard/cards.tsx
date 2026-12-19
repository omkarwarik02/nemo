import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { EstimateTag, Icon, Surface, Text, type IconName } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { colors, radius, space, themed } from '@/theme';
import { shortDate } from '@/services/statements';
import type { Dashboard, Insight } from '@/services/dashboard';

/* ---------- Balance + savings ---------- */

export function Tiles({ balance, savings }: { balance: Dashboard['balance']; savings: Dashboard['savings'] }) {
  if (!balance && savings.current === null) return null;
  return (
    <View style={styles.tiles}>
      {balance && (
        <Surface style={styles.tile}>
          <View style={styles.tileHead}>
            <Text variant="label" color="textMuted">
              Bank balance
            </Text>
          </View>
          <Text variant="moneyLarge" color={balance.amount < 0 ? 'negative' : 'text'} style={styles.tileValue}>
            {formatMoney(balance.amount, { decimals: false })}
          </Text>
          <Text variant="caption" color="textFaint">
            As of {shortDate(balance.asOf)}, from your statement
          </Text>
        </Surface>
      )}
      {savings.current !== null && (
        <Surface style={styles.tile}>
          <View style={styles.tileHead}>
            <Text variant="label" color="textMuted">
              Savings
            </Text>
          </View>
          <Text variant="moneyLarge" style={styles.tileValue}>
            {formatMoney(savings.current, { decimals: false })}
          </Text>
          <Text variant="caption" color="textFaint">
            What you told me
          </Text>
        </Surface>
      )}
    </View>
  );
}

/* ---------- Insights ---------- */

const TONE = (): Record<Insight['tone'], { icon: IconName; color: 'positive' | 'estimate' | 'nemoDeep'; bg: string }> => ({
  positive: { icon: 'check', color: 'positive', bg: colors.positiveSoft },
  warning: { icon: 'warning', color: 'estimate', bg: colors.estimateSoft },
  neutral: { icon: 'arrow', color: 'nemoDeep', bg: colors.nemoSoft },
});

export function InsightList({ insights }: { insights: Insight[] }) {
  if (!insights.length) return null;
  return (
    <View style={styles.insights}>
      {insights.map((it, i) => {
        const t = TONE()[it.tone];
        return (
          <Animated.View key={it.id} entering={FadeInDown.delay(i * 60).duration(300)} style={styles.insight}>
            <View style={[styles.insightIcon, { backgroundColor: t.bg }]}>
              <Icon name={t.icon} size={16} color={t.color} strokeWidth={2.4} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{it.title}</Text>
              <Text variant="caption" color="textMuted" style={styles.insightBody}>
                {it.body}
              </Text>
              {it.basis === 'estimate' && (
                <View style={styles.insightTag}>
                  <EstimateTag />
                </View>
              )}
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

/* ---------- Goals ---------- */

export function GoalsCard({ goals }: { goals: Dashboard['goals'] }) {
  if (!goals.items.length && !goals.purchase) return null;
  const p = goals.purchase;
  return (
    <Surface style={styles.goals}>
      <View style={styles.chips}>
        {goals.items.map((g) => (
          <View key={g.id} style={styles.chip}>
            <Text variant="caption" style={styles.chipText}>
              {g.label}
            </Text>
          </View>
        ))}
      </View>
      {p && (
        <View style={styles.purchase}>
          <View style={styles.purchaseHead}>
            <Text variant="subheading" style={styles.flex}>
              {p.what}
            </Text>
            {p.target !== null && <Text variant="money">{formatMoney(p.target, { decimals: false })}</Text>}
          </View>
          {p.months !== null && p.monthlyCapacity !== null ? (
            <>
              <MonthsDots months={p.months} />
              <Text variant="caption" color="textMuted">
                About {p.months} {p.months === 1 ? 'month' : 'months'} if you put aside the {formatMoney(p.monthlyCapacity, { decimals: false })} that’s usually left over each month (
                {p.basis === 'actual' ? 'from your statements' : 'from your answers'}).
              </Text>
              <View style={styles.insightTag}>
                <EstimateTag />
              </View>
            </>
          ) : (
            <Text variant="caption" color="textMuted">
              {p.target === null
                ? 'Add a target amount and I’ll work out how long it could take.'
                : 'Right now nothing is usually left over each month, so let’s free some room first.'}
            </Text>
          )}
        </View>
      )}
    </Surface>
  );
}

/** A small visual timeline: one dot per month to the goal (capped), the last one is the goal. */
function MonthsDots({ months }: { months: number }) {
  const n = Math.min(months, 12);
  return (
    <View style={styles.timeline} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={[styles.tDot, i === n - 1 && styles.tGoal]} />
      ))}
      {months > 12 && (
        <Text variant="caption" color="textFaint">
          +{months - 12}
        </Text>
      )}
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  tiles: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, gap: 2 },
  tileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileValue: { marginTop: space.xs },
  insights: { gap: space.lg },
  insight: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  insightIcon: { width: 32, height: 32, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  insightBody: { marginTop: 2 },
  insightTag: { marginTop: space.xs, alignSelf: 'flex-start' },
  goals: { gap: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.md, paddingVertical: space.xs + 2, borderRadius: radius.pill, backgroundColor: colors.nemoSoft },
  chipText: { fontWeight: '600', color: colors.nemoDeep },
  purchase: { gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: colors.border },
  purchaseHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  timeline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: space.xs },
  tDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.surfaceSunken, borderWidth: 1.5, borderColor: colors.border },
  tGoal: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.accent, borderColor: colors.accent },
}));
