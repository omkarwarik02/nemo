import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Surface, Text } from '@/components/ui';
import { BudgetMeter } from '@/components/money/meters';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { colors, radius, space, themed } from '@/theme';
import { monthName } from '@/services/dashboard';
import type { BudgetStatus } from '@/services/money';
import type { Category } from '@/services/statements';

const inr = (n: number) => formatMoney(n, { decimals: false });

export function BudgetView({ data, categories }: { data: BudgetStatus | null; categories: Map<string, Category> }) {
  if (!data) return <BudgetSkeleton />;
  const hasBudget = data.monthly !== null || data.categories.length > 0;
  const sugg = data.suggestions;

  if (!hasBudget) {
    return (
      <Animated.View entering={FadeInDown.duration(320)} style={styles.empty}>
        <NemoSays
          expression="thinking"
          size={84}
          tone="tip"
          message={
            sugg
              ? `You usually spend about ${inr(sugg.monthly)} a month${sugg.source === 'statements' ? ` (your last ${sugg.months === 1 ? 'month' : `${sugg.months} months`})` : ' (from your answers)'}. Want a budget to keep that in check?`
              : 'A budget helps me tell you early when a month is running hot. Set one for the month, or just for the categories you care about.'
          }
        />
        <Button label="Set up my budget" commit onPress={() => router.push(flow.budget)} />
      </Animated.View>
    );
  }

  const month = monthName(data.month);
  const over = data.monthly !== null && data.spent > data.monthly;
  const pct = data.monthly ? Math.round((data.spent / data.monthly) * 100) : null;

  return (
    <View style={styles.wrap}>
      {data.monthly !== null && (
        <Surface tone="ink" style={styles.hero}>
          <View style={styles.heroHead}>
            <Text variant="label" color="textOnInk" style={styles.dim}>
              {data.isCurrent ? `Left in ${month}` : `${month} budget`}
            </Text>
            {pct !== null && (
              <Text variant="caption" color="textOnInk" style={styles.dim}>
                {pct}% used
              </Text>
            )}
          </View>
          <Text variant="moneyHero" style={{ color: over ? '#F3A6B3' : colors.textOnInk }} numberOfLines={1} adjustsFontSizeToFit>
            {over ? '−' : ''}
            {inr(Math.abs(data.remaining ?? 0))}
          </Text>
          <Text variant="caption" color="textOnInk" style={styles.dim}>
            {over ? 'over budget · ' : ''}
            {inr(data.spent)} spent of {inr(data.monthly)}
          </Text>
          <HeroBar ratio={data.spent / data.monthly} over={over} />
          {data.isCurrent && data.perDay !== null && (
            <View style={styles.perDay}>
              <Icon name="calendar" size={16} color="nemo" />
              <Text variant="bodyStrong" color="textOnInk">
                {inr(data.perDay)} a day for the next {data.daysLeft} {data.daysLeft === 1 ? 'day' : 'days'}
              </Text>
            </View>
          )}
        </Surface>
      )}

      {data.categories.length > 0 && (
        <Animated.View entering={FadeInDown.delay(60).duration(320)} style={styles.section}>
          <Text variant="subheading" style={styles.sectionTitle}>
            Category budgets
          </Text>
          <View style={styles.meters}>
            {data.categories.map((c) => {
              const cat = categories.get(c.category);
              return <BudgetMeter key={c.category} label={cat?.label ?? c.category} swatch={cat?.color} spent={c.spent} limit={c.limit} />;
            })}
          </View>
        </Animated.View>
      )}

      {data.unbudgeted.length > 0 && (
        <Animated.View entering={FadeInDown.delay(120).duration(320)} style={styles.section}>
          <Text variant="subheading" style={styles.sectionTitle}>
            No limit set
          </Text>
          <Surface tone="flat" style={styles.unbudgeted}>
            {data.unbudgeted.slice(0, 6).map((u) => {
              const cat = categories.get(u.category);
              return (
                <View key={u.category} style={styles.uRow}>
                  <View style={[styles.swatch, { backgroundColor: cat?.color ?? colors.textFaint }]} />
                  <Text variant="body" style={styles.flex}>
                    {cat?.label ?? u.category}
                  </Text>
                  <Text variant="money">{inr(u.spent)}</Text>
                </View>
              );
            })}
          </Surface>
        </Animated.View>
      )}

      <Pressable
        onPress={() => {
          haptics.tap();
          router.push(flow.budget);
        }}
        accessibilityRole="button"
        style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
      >
        <Icon name="edit" size={18} color="accent" />
        <Text variant="bodyStrong" color="accent">
          Edit budget
        </Text>
      </Pressable>
      <Text variant="caption" color="textFaint" style={styles.note}>
        Your budget repeats every month. Spending counts expenses only, not savings or transfers between your own accounts.
      </Text>
    </View>
  );
}

function HeroBar({ ratio, over }: { ratio: number; over: boolean }) {
  return (
    <View style={styles.heroTrack}>
      <View style={[styles.heroFill, { width: `${Math.min(1, ratio) * 100}%`, backgroundColor: over ? '#F3A6B3' : ratio >= 0.85 ? '#E9C46A' : colors.nemo }]} />
    </View>
  );
}

function BudgetSkeleton() {
  return (
    <View style={styles.wrap}>
      <Skeleton height={190} rounded="lg" />
      <Skeleton height={18} width="40%" />
      <Skeleton height={50} />
      <Skeleton height={50} />
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  dim: { opacity: 0.7 },
  pressed: { opacity: 0.6 },
  empty: { marginTop: space.xl, gap: space.xxl },
  wrap: { gap: space.lg },
  hero: { gap: space.sm },
  heroHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroTrack: { height: 10, borderRadius: radius.pill, backgroundColor: 'rgba(245, 239, 230, 0.14)', overflow: 'hidden', marginTop: space.sm },
  heroFill: { height: '100%', borderRadius: radius.pill },
  perDay: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  section: { marginTop: space.lg },
  sectionTitle: { marginBottom: space.lg },
  meters: { gap: space.xl },
  unbudgeted: { gap: space.md },
  uRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  edit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, marginTop: space.lg, paddingVertical: space.md, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border },
  note: { textAlign: 'center' },
}));
