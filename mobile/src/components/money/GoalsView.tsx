import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Text } from '@/components/ui';
import { GoalRing } from '@/components/money/meters';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { colors, radius, space, themed } from '@/theme';
import type { Goal } from '@/services/money';

const inr = (n: number) => formatMoney(n, { decimals: false });
export const goalDateLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

export function GoalsView({ goals, suggestion }: { goals: Goal[] | null; suggestion?: { name: string; target: number | null } | null }) {
  if (!goals) {
    return (
      <View style={styles.list}>
        {[0, 1].map((i) => (
          <Skeleton key={i} height={104} rounded="lg" />
        ))}
      </View>
    );
  }

  if (!goals.length) {
    return (
      <Animated.View entering={FadeInDown.duration(320)} style={styles.empty}>
        <NemoSays
          expression="happy"
          size={84}
          tone="tip"
          message={
            suggestion
              ? `You told me you’re saving for ${suggestion.name.toLowerCase()}. Shall we make it a goal so I can track it with you?`
              : 'Saving for something? Give it a name and a number, and I’ll cheer you on every step.'
          }
        />
        <View style={styles.emptyActions}>
          {suggestion && (
            <Button
              label={`Start “${suggestion.name}”`}
              commit
              onPress={() => router.push(flow.newGoalFor(suggestion.name, suggestion.target))}
            />
          )}
          <Button label={suggestion ? 'A different goal' : 'Create a goal'} variant={suggestion ? 'secondary' : 'primary'} commit={!suggestion} onPress={() => router.push(flow.newGoal)} />
        </View>
      </Animated.View>
    );
  }

  return (
    <View style={styles.list}>
      {goals.map((g, i) => (
        <Animated.View key={g.id} entering={FadeInDown.delay(i * 50).duration(320)}>
          <GoalCard goal={g} />
        </Animated.View>
      ))}
      <Pressable
        onPress={() => {
          haptics.tap();
          router.push(flow.newGoal);
        }}
        accessibilityRole="button"
        style={({ pressed }) => [styles.add, pressed && styles.pressed]}
      >
        <Icon name="plus" size={18} color="accent" />
        <Text variant="bodyStrong" color="accent">
          New goal
        </Text>
      </Pressable>
    </View>
  );
}

export function GoalCard({ goal: g, compact = false }: { goal: Goal; compact?: boolean }) {
  const done = Boolean(g.completedAt);
  const pct = Math.floor(g.progress * 100);
  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        router.push(flow.goal(g.id));
      }}
      accessibilityRole="button"
      accessibilityLabel={`${g.name}: ${inr(g.saved)} of ${inr(g.target)} saved, ${pct}%${done ? ', reached' : ''}`}
      style={({ pressed }) => [styles.card, done && styles.cardDone, pressed && styles.pressed]}
    >
      <GoalRing progress={g.progress} color={done ? colors.positive : g.color} size={compact ? 52 : 60} stroke={compact ? 6 : 7}>
        {done ? <Icon name="check" size={20} color="positive" strokeWidth={3} /> : <Text variant="caption" style={styles.pct}>{pct}%</Text>}
      </GoalRing>
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {g.name}
        </Text>
        <Text variant="moneySmall" color="textMuted">
          <Text variant="moneySmall">{inr(g.saved)}</Text> of {inr(g.target)}
        </Text>
        <Text variant="caption" color={done ? 'positive' : 'textFaint'} numberOfLines={1}>
          {done
            ? 'Goal reached'
            : g.perMonthNeeded !== null && g.targetDate
              ? `${inr(g.perMonthNeeded)} a month to make ${goalDateLabel(g.targetDate)}`
              : g.targetDate && g.monthsLeft === 0
                ? `Target date passed · ${inr(g.remaining)} to go`
                : `${inr(g.remaining)} to go`}
        </Text>
      </View>
      <Icon name="chevronRight" size={18} color="textFaint" />
    </Pressable>
  );
}

const styles = themed(() => ({
  flex: { flex: 1, gap: 2 },
  pressed: { opacity: 0.7 },
  empty: { marginTop: space.xl, gap: space.xxl },
  emptyActions: { gap: space.sm },
  list: { gap: space.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  cardDone: { backgroundColor: colors.positiveSoft, borderColor: colors.positiveSoft },
  pct: { fontFamily: 'Manrope_700Bold', fontVariant: ['tabular-nums'] },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, marginTop: space.sm, paddingVertical: space.md, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, borderStyle: 'dashed' },
}));
