/**
 * Onboarding summary (Module 3): everything the user told Nemo, editable per
 * section, plus an estimate of what's left each month. Every figure comes from
 * their own answers and is labelled as self-reported / an estimate.
 */
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { NemoSays, type NemoExpression } from '@/components/nemo';
import { Button, EstimateTag, Icon, Screen, Surface, Text } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { OnboardingError, OnboardingLoading, SyncBadge } from '@/components/onboarding/parts';
import { answerText } from '@/components/onboarding/draft';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { useAuth } from '@/providers/AuthProvider';
import { ApiError } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { colors, radius, space, themed } from '@/theme';
import { isApplicable, type Actuals, type Profile } from '@/services/onboarding';

export default function Summary() {
  const ob = useOnboarding();
  const { user } = useAuth();
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string>();
  const [celebrate, setCelebrate] = useState(false);
  const { refreshActuals } = ob;

  // Back from importing a statement: pick up the new actuals.
  useFocusEffect(
    useCallback(() => {
      void refreshActuals();
    }, [refreshActuals]),
  );

  if (ob.loading) return <OnboardingLoading />;
  if (ob.loadError) return <OnboardingError message={ob.loadError} onRetry={ob.reload} />;

  const alreadyDone = user?.onboarding.status === 'completed';
  const unanswered = ob.questions.filter((q) => isApplicable(q, ob.answers) && !(q.id in ob.answers)).length;

  const finish = async () => {
    setFinishing(true);
    setError(undefined);
    try {
      await ob.complete();
      haptics.success();
      setCelebrate(true);
      setTimeout(() => router.replace(flow.home), 1400);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
      haptics.error();
      setFinishing(false);
    }
  };

  const [expression, line]: [NemoExpression, string] = celebrate
    ? ['celebrating', "Your money profile is ready! Let's make it work for you."]
    : error
      ? ['concerned', error]
      : unanswered > 0
        ? ['thinking', `There ${unanswered === 1 ? 'is 1 question' : `are ${unanswered} questions`} left. You can finish now and fill them in later.`]
        : ['happy', "Here's what you told me. Tap any section to change something."];

  return (
    <Screen
      scroll
      footer={
        <View style={styles.footer}>
          <Button label={alreadyDone ? 'Done' : 'Finish'} commit loading={finishing} disabled={celebrate} onPress={alreadyDone ? () => router.replace(flow.home) : finish} />
          {!alreadyDone && unanswered > 0 && (
            <Button label="Answer the rest" variant="ghost" size="md" onPress={() => router.push({ pathname: '/onboarding/questions', params: { start: ob.resumeAt ?? undefined } })} />
          )}
        </View>
      }
    >
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Icon name="back" />
        </Pressable>
        <SyncBadge sync={ob.sync} />
      </View>
      <Text variant="title" style={styles.title}>
        Your money profile
      </Text>

      <Animated.View entering={FadeInDown.duration(380)} style={styles.nemo}>
        <NemoSays expression={expression} message={line} size={84} tone="tip" />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(80).duration(380)}>
        <EstimateCard profile={ob.profile} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(100).duration(380)} style={styles.statement}>
        <StatementCard profile={ob.profile} actuals={ob.actuals} />
      </Animated.View>

      <View style={styles.sections}>
        {ob.sections.map((s, i) => {
          const qs = ob.questions.filter((q) => q.section === s.id && isApplicable(q, ob.answers));
          return (
            <Animated.View key={s.id} entering={FadeInDown.delay(120 + i * 40).duration(340)}>
              <Surface tone="flat" style={styles.sectionCard}>
                <View style={styles.sectionHead}>
                  <Text variant="subheading">{s.title}</Text>
                  <Pressable
                    onPress={() => {
                      haptics.tap();
                      router.push({ pathname: '/onboarding/questions', params: { section: s.id, edit: '1' } });
                    }}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${s.title}`}
                    style={styles.editBtn}
                  >
                    <Icon name="edit" size={16} color="accent" />
                    <Text variant="bodyStrong" color="accent">
                      Edit
                    </Text>
                  </Pressable>
                </View>
                {qs.map((q, j) => {
                  const a = ob.answers[q.id];
                  const missing = a === undefined;
                  return (
                    <View key={q.id} style={[styles.answerRow, j < qs.length - 1 && styles.answerLine]}>
                      <Text variant="caption" color="textMuted" style={styles.answerLabel}>
                        {q.label}
                      </Text>
                      <Text variant="body" color={missing || a === null ? 'textFaint' : 'text'} style={styles.answerValue}>
                        {answerText(q, a)}
                      </Text>
                    </View>
                  );
                })}
              </Surface>
            </Animated.View>
          );
        })}
      </View>

    </Screen>
  );
}

const openStatements = () => {
  haptics.tap();
  router.push(flow.statements);
};

const KEY_LABELS: Record<string, string> = {
  housing: 'Rent & home',
  groceries: 'Groceries',
  transport: 'Transport',
  utilities: 'Bills & utilities',
  shopping: 'Shopping',
  entertainment: 'Eating & going out',
  subscriptions: 'Subscriptions',
  healthcare: 'Health',
  repayments: 'Loan repayments',
};

/**
 * Optional statement upload. Without one: an invitation. With one: what they
 * told Nemo (estimate) next to what the statement shows (actual).
 */
function StatementCard({ profile, actuals }: { profile: Profile | null; actuals: Actuals | null }) {
  if (!actuals) {
    return (
      <Surface tone="nemo" style={styles.statementInner}>
        <Text variant="bodyStrong">Want sharper numbers?</Text>
        <Text variant="body" color="textMuted">
          Upload a bank statement and I’ll put your real spending next to these estimates. Totally optional; you can finish without it.
        </Text>
        <Button label="Upload a statement" variant="secondary" size="md" fullWidth={false} onPress={openStatements} style={styles.statementBtn} />
      </Surface>
    );
  }

  const repay = profile?.savings.debt.monthlyRepayments ?? null;
  const estSpend = profile?.expenses.totalMonthly ?? null;
  const rows: [string, number | null, number][] = [
    ['Money in', profile?.income.totalMonthly ?? null, actuals.incomeMonthly],
    ['Spending incl. EMIs', estSpend === null && repay === null ? null : (estSpend ?? 0) + (repay ?? 0), actuals.spendingMonthly],
    ['Left over', profile?.estimatedLeftMonthly ?? null, actuals.leftMonthly],
  ];

  // The category where the guess and reality differ most: one concrete, honest observation.
  const est: Record<string, number | null> = { ...(profile?.expenses ?? {}), repayments: repay };
  let biggest: { key: string; guess: number; real: number } | null = null;
  for (const [key, real] of Object.entries(actuals.byCategory)) {
    const guess = est[key];
    if (key === 'other' || typeof guess !== 'number' || typeof real !== 'number') continue;
    if (!biggest || Math.abs(real - guess) > Math.abs(biggest.real - biggest.guess)) biggest = { key, guess, real };
  }
  const gap = biggest && Math.abs(biggest.real - biggest.guess) >= Math.max(500, biggest.guess * 0.2) ? biggest : null;

  return (
    <Surface tone="flat" style={styles.statementInner}>
      <View style={styles.compareHead}>
        <Text variant="subheading" style={styles.flex}>
          Your guesses vs your statement
        </Text>
      </View>
      <Text variant="caption" color="textMuted">
        Monthly average over {actuals.months} {actuals.months === 1 ? 'month' : 'months'} · {actuals.transactionCount} transactions
      </Text>
      <View style={styles.compareCols}>
        <View style={styles.flex} />
        <View style={styles.compareCell}>
          <EstimateTag />
        </View>
        <View style={styles.compareCell}>
          <View style={styles.actualTag}>
            <Text variant="label" color="positive">
              Actual
            </Text>
          </View>
        </View>
      </View>
      {rows.map(([label, guess, real]) => (
        <View key={label} style={styles.compareRow}>
          <Text variant="body" style={styles.flex}>
            {label}
          </Text>
          <Text variant="moneySmall" color="textMuted" style={styles.compareCell}>
            {guess === null ? '—' : formatMoney(guess)}
          </Text>
          <Text variant="moneySmall" color={label === 'Left over' && real < 0 ? 'negative' : 'text'} style={styles.compareCell}>
            {formatMoney(real)}
          </Text>
        </View>
      ))}
      {gap && (
        <Text variant="caption" color="textMuted" style={styles.gapNote}>
          Biggest difference: {KEY_LABELS[gap.key] ?? gap.key}. You guessed {formatMoney(gap.guess)}, your statement shows {formatMoney(gap.real)} a month.
        </Text>
      )}
      <Pressable onPress={openStatements} hitSlop={8} accessibilityRole="button" style={styles.manage}>
        <Text variant="bodyStrong" color="accent">
          Manage statements
        </Text>
        <Icon name="arrow" size={16} color="accent" />
      </Pressable>
    </Surface>
  );
}

/** Income − outgoings, from the user's own answers. Clearly an estimate. */
function EstimateCard({ profile }: { profile: Profile | null }) {
  const income = profile?.income.totalMonthly ?? null;
  const spending = profile?.expenses.totalMonthly ?? null;
  const repayments = profile?.savings.debt.monthlyRepayments ?? null;
  const commitments = profile?.savings.commitments.monthly ?? null;
  const left = profile?.estimatedLeftMonthly ?? null;

  if (left === null) {
    return (
      <Surface tone="sunken">
        <Text variant="bodyStrong">Estimated left each month</Text>
        <Text variant="body" color="textMuted" style={styles.gapXs}>
          Add your take-home pay and some monthly spending, and I’ll work this out for you.
        </Text>
      </Surface>
    );
  }

  return (
    <Surface tone="ink">
      <View style={styles.estimateHead}>
        <Text variant="label" color="textFaint">
          Estimated left each month
        </Text>
        <EstimateTag />
      </View>
      <Text variant="moneyHero" style={[styles.gapXs, { color: left < 0 ? '#F3A3AF' : colors.textOnInk }]}>
        {left < 0 ? '−' : ''}
        {formatMoney(Math.abs(left))}
      </Text>
      <View style={styles.breakdown}>
        <Line label="Money in" amount={income} sign="+" />
        <Line label="Spending" amount={spending} sign="−" />
        {repayments !== null && <Line label="Loan repayments" amount={repayments} sign="−" />}
        {commitments !== null && <Line label="Other commitments" amount={commitments} sign="−" />}
      </View>
      <Text variant="caption" color="textFaint" style={styles.gapSm}>
        {left < 0
          ? "Based on your answers, more goes out than comes in. Let's work on that together."
          : 'Based on your answers, not real transactions yet.'}
      </Text>
    </Surface>
  );
}

function Line({ label, amount, sign }: { label: string; amount: number | null; sign: '+' | '−' }) {
  return (
    <View style={styles.line}>
      <Text variant="caption" color="textFaint">
        {label}
      </Text>
      {amount === null ? (
        <Text variant="moneySmall" color="textFaint">
          Not given
        </Text>
      ) : (
        <Text variant="moneySmall" color="textOnInk">
          {sign} {formatMoney(amount)}
        </Text>
      )}
    </View>
  );
}

const styles = themed(() => ({
  footer: { gap: space.xs },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { marginTop: space.md },
  nemo: { marginTop: space.lg, marginBottom: space.lg },
  gapXs: { marginTop: space.xs },
  gapSm: { marginTop: space.md },
  estimateHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  breakdown: { marginTop: space.md, gap: space.xs, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: '#3A342D' },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sections: { marginTop: space.xl, gap: space.md },
  sectionCard: { gap: space.xs },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.xs },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: space.xs, padding: space.xs, borderRadius: radius.sm },
  answerRow: { paddingVertical: space.sm, gap: 2 },
  answerLine: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.border },
  answerLabel: {},
  answerValue: {},
  statement: { marginTop: space.lg },
  statementInner: { gap: space.xs },
  statementBtn: { marginTop: space.sm, alignSelf: 'flex-start' },
  flex: { flex: 1 },
  compareHead: { flexDirection: 'row', alignItems: 'center' },
  compareCols: { flexDirection: 'row', alignItems: 'center', marginTop: space.md },
  compareCell: { width: 92, alignItems: 'flex-end', textAlign: 'right' },
  compareRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.border },
  actualTag: { backgroundColor: colors.positiveSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.xs },
  gapNote: { marginTop: space.sm },
  manage: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.md },
}));
