import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Surface, Text } from '@/components/ui';
import { TxRow } from '@/components/statements/TxRow';
import { Segment } from '@/components/money/inputs';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { colors, radius, space, themed } from '@/theme';
import { monthName } from '@/services/dashboard';
import { currentMonth, dayLabel, todayIso, type MonthTransactions, type MoneyTransaction } from '@/services/money';
import type { Category } from '@/services/statements';

type Filter = 'all' | 'debit' | 'credit';
const inr = (n: number) => formatMoney(n, { decimals: false });

/** A month of transactions: by day or by category, filterable. */
export function ActivityView({ data, categories }: { data: MonthTransactions | null; categories: Map<string, Category> }) {
  const [view, setView] = useState<'day' | 'category'>('day');
  const [filter, setFilter] = useState<Filter>('all');
  const [catFilter, setCatFilter] = useState<string | null>(null);

  const list = useMemo(() => {
    const txs = data?.transactions ?? [];
    return txs.filter((t) => (filter === 'all' || t.type === filter) && (!catFilter || t.category === catFilter));
  }, [data, filter, catFilter]);

  const days = useMemo(() => {
    const map = new Map<string, MoneyTransaction[]>();
    for (const t of list) map.set(t.date, [...(map.get(t.date) ?? []), t]);
    return [...map.entries()];
  }, [list]);

  if (!data) return <ActivitySkeleton />;

  const s = data.summary;
  const isCurrent = data.month === currentMonth();
  const spending = s.byCategory.filter((c) => categories.get(c.category)?.kind !== 'income');
  const maxCat = spending[0]?.total ?? 1;

  if (!data.transactions.length) {
    return (
      <Animated.View entering={FadeInDown.duration(320)} style={styles.empty}>
        <NemoSays
          expression="idle"
          size={84}
          tone="tip"
          message={isCurrent ? 'Nothing here for this month yet. Add what you spend and I’ll keep count.' : `I don’t have anything for ${monthName(data.month)}. Import a statement for that month, or add things by hand.`}
        />
        <View style={styles.emptyActions}>
          <Button label="Add an expense" commit onPress={() => router.push(flow.addTransaction({ type: 'debit', date: isCurrent ? undefined : `${data.month}-01` }))} />
          <Button label="Add income" variant="secondary" onPress={() => router.push(flow.addTransaction({ type: 'credit', date: isCurrent ? undefined : `${data.month}-01` }))} />
          {!isCurrent && <Button label="Import a statement" variant="ghost" onPress={() => router.push(flow.statements)} />}
        </View>
      </Animated.View>
    );
  }

  return (
    <View>
      <Surface tone="ink" style={styles.summary}>
        <View style={styles.sumHead}>
          <Text variant="label" color="textOnInk" style={styles.dim}>
            {monthName(data.month)}
            {isCurrent ? ' so far' : ''}
          </Text>
          <View style={styles.actualTag}>
            <Text variant="label" color="positive" style={styles.tagText}>
              Actual
            </Text>
          </View>
        </View>
        <View style={styles.sumRow}>
          <Stat label="In" value={`+${inr(s.moneyIn)}`} color={colors.mint} />
          <Stat label="Spent" value={inr(s.moneyOut)} color={colors.textOnInk} />
          <Stat label="Saved" value={inr(s.saved)} color={colors.textOnInk} />
        </View>
      </Surface>

      <View style={styles.controls}>
        <Segment
          options={[
            { id: 'day', label: 'By day' },
            { id: 'category', label: 'By category' },
          ]}
          value={view}
          onChange={(v) => {
            setView(v);
            if (v === 'category') setCatFilter(null);
          }}
        />
      </View>

      {view === 'category' ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.cats}>
          {spending.length === 0 && (
            <Text variant="body" color="textMuted">
              No spending this month.
            </Text>
          )}
          {spending.map((c) => {
            const cat = categories.get(c.category);
            return (
              <Pressable
                key={c.category}
                onPress={() => {
                  haptics.tap();
                  setCatFilter(c.category);
                  setFilter('all');
                  setView('day');
                }}
                accessibilityRole="button"
                accessibilityLabel={`${cat?.label ?? c.category}, ${inr(c.total)}, ${c.count} transactions. Show them`}
                style={({ pressed }) => [styles.catRow, pressed && styles.pressed]}
              >
                <View style={styles.catHead}>
                  <View style={[styles.swatch, { backgroundColor: cat?.color ?? colors.textFaint }]} />
                  <Text variant="body" style={styles.flex} numberOfLines={1}>
                    {cat?.label ?? c.category}
                  </Text>
                  <Text variant="caption" color="textFaint">
                    {c.count}×
                  </Text>
                  <Text variant="money">{inr(c.total)}</Text>
                  <Icon name="chevronRight" size={16} color="textFaint" />
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${(c.total / maxCat) * 100}%` }]} />
                </View>
              </Pressable>
            );
          })}
        </Animated.View>
      ) : (
        <Animated.View entering={FadeIn.duration(200)}>
          <View style={styles.filters}>
            {catFilter ? (
              <Pressable
                onPress={() => {
                  haptics.tap();
                  setCatFilter(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Showing ${categories.get(catFilter)?.label ?? catFilter} only. Clear`}
                style={[styles.filter, styles.filterOn]}
              >
                <Text variant="caption" color="textOnSelected" style={styles.filterText}>
                  {categories.get(catFilter)?.label ?? catFilter}
                </Text>
                <Icon name="close" size={14} color="textOnSelected" />
              </Pressable>
            ) : (
              (['all', 'debit', 'credit'] as const).map((f) => (
                <Pressable
                  key={f}
                  onPress={() => {
                    haptics.select();
                    setFilter(f);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: filter === f }}
                  style={[styles.filter, filter === f && styles.filterOn]}
                >
                  <Text variant="caption" color={filter === f ? 'textOnSelected' : 'text'} style={styles.filterText}>
                    {f === 'all' ? 'Everything' : f === 'debit' ? 'Money out' : 'Money in'}
                  </Text>
                </Pressable>
              ))
            )}
          </View>

          {days.length === 0 && (
            <Text variant="body" color="textMuted" style={styles.none}>
              Nothing matches this filter.
            </Text>
          )}
          {days.map(([day, txs]) => {
            const out = txs.filter((t) => t.type === 'debit').reduce((a, t) => a + t.amount, 0);
            return (
              <Animated.View key={day} layout={LinearTransition.duration(200)} style={styles.day}>
                <View style={styles.dayHead}>
                  <Text variant="label" color="textMuted" style={styles.flex}>
                    {dayLabel(day)}
                  </Text>
                  {out > 0 && (
                    <Text variant="moneySmall" color="textMuted">
                      −{formatMoney(out, { decimals: !Number.isInteger(out) })}
                    </Text>
                  )}
                </View>
                {txs.map((t) => (
                  <View key={t.id}>
                    <TxRow tx={t} category={categories.get(t.category)} onPress={(tx) => router.push(flow.editTransaction(tx.id))} />
                    {t.recurrence !== 'once' && (
                      <View style={styles.recurring}>
                        <Icon name="repeat" size={12} color="textFaint" />
                        <Text variant="caption" color="textFaint" style={styles.small}>
                          Repeats {t.recurrence}
                        </Text>
                      </View>
                    )}
                  </View>
                ))}
              </Animated.View>
            );
          })}
          {isCurrent && (
            <Text variant="caption" color="textFaint" style={styles.foot}>
              Showing everything up to {dayLabel(todayIso()).toLowerCase()}. Manual entries and imported statements together.
            </Text>
          )}
        </Animated.View>
      )}
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" color="textOnInk" style={styles.dim}>
        {label}
      </Text>
      <Text variant="money" style={{ color }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function ActivitySkeleton() {
  return (
    <View style={styles.skel}>
      <Skeleton height={110} rounded="lg" />
      <Skeleton height={44} rounded="pill" />
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={styles.skelRow}>
          <Skeleton width={40} height={40} rounded="pill" />
          <View style={styles.flex}>
            <Skeleton height={14} width="60%" />
            <Skeleton height={11} width="35%" style={styles.skelGap} />
          </View>
          <Skeleton width={70} height={14} />
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  dim: { opacity: 0.7 },
  empty: { marginTop: space.xl, gap: space.xxl },
  emptyActions: { gap: space.sm },
  summary: { gap: space.lg },
  sumHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actualTag: { backgroundColor: 'rgba(141, 235, 211, 0.14)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.xs },
  tagText: { color: colors.mint },
  sumRow: { flexDirection: 'row', gap: space.lg },
  stat: { flex: 1, gap: 2 },
  controls: { marginTop: space.xl, marginBottom: space.lg },
  cats: { gap: space.lg },
  catRow: { gap: space.sm },
  catHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.text },
  filters: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  filterOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  filterText: { fontFamily: 'Manrope_600SemiBold' },
  none: { marginTop: space.lg },
  day: { marginTop: space.lg },
  dayHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs, marginBottom: space.xs },
  recurring: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 56, marginTop: -8, marginBottom: space.xs },
  small: { fontSize: 11 },
  foot: { marginTop: space.xl, textAlign: 'center' },
  skel: { gap: space.lg },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  skelGap: { marginTop: 6 },
}));
