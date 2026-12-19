/**
 * Budget editor (Module 6): one monthly limit plus optional per-category
 * limits. Nemo can fill in starting points from your own past months (or
 * your onboarding answers), always saying where the numbers came from.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Text } from '@/components/ui';
import { formatMoney, groupDigits, parseDigits } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { flow, goBack } from '@/lib/flow';
import { colors, fonts, gutter, radius, space, themed } from '@/theme';
import { moneyService, type BudgetStatus } from '@/services/money';
import { statementsService, type Category } from '@/services/statements';
import type { NemoExpression } from '@/components/nemo/art';

const inr = (n: number) => formatMoney(n, { decimals: false });

export default function BudgetEditor() {
  const [status, setStatus] = useState<BudgetStatus | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [monthly, setMonthly] = useState<number | null>(null);
  const [limits, setLimits] = useState<Record<string, number | null>>({});
  const [usedSuggestions, setUsedSuggestions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Promise.all([moneyService.budget(), statementsService.categories()]).then(
      ([b, cats]) => {
        setStatus(b);
        setCategories(cats.filter((c) => c.kind === 'expense'));
        setMonthly(b.monthly);
        setLimits(Object.fromEntries(b.categories.map((c) => [c.category, c.limit])));
      },
      (e: unknown) => setLoadError(e instanceof Error ? e.message : 'I couldn’t load your budget.'),
    );
    return () => {
      if (clearTimer.current) clearTimeout(clearTimer.current);
    };
  }, []);

  const sugg = status?.suggestions ?? null;
  const hasExisting = Boolean(status && (status.monthly !== null || status.categories.length));
  const catTotal = Object.values(limits).reduce<number>((a, v) => a + (v ?? 0), 0);

  // Categories you actually spend on first, then the rest.
  const ordered = useMemo(() => {
    const weight = (id: string) => (sugg?.categories[id] ?? 0) + (limits[id] ? 1e9 : 0);
    return [...categories].sort((a, b) => weight(b.id) - weight(a.id));
  }, [categories, sugg, limits]);

  const nemo = useMemo((): { expression: NemoExpression; message: string } => {
    if (monthly !== null && catTotal > monthly) return { expression: 'concerned', message: `Your category limits add up to ${inr(catTotal)}, more than the ${inr(monthly)} monthly total. One of them needs to give.` };
    if (usedSuggestions && sugg) return { expression: 'happy', message: sugg.source === 'statements' ? `I filled these in from what you actually spent over the last ${sugg.months === 1 ? 'month' : `${sugg.months} months`}, rounded up a little. Tweak anything.` : 'I filled these in from your answers during setup. Tweak anything.' };
    if (sugg && !hasExisting) return { expression: 'thinking', message: `Not sure where to start? I can suggest limits from ${sugg.source === 'statements' ? 'your real spending' : 'your answers'}.` };
    return { expression: 'idle', message: 'Set a monthly total, limits for the categories you care about, or both. Leave a box empty for no limit.' };
  }, [monthly, catTotal, usedSuggestions, sugg, hasExisting]);

  const applySuggestions = () => {
    if (!sugg) return;
    haptics.success();
    setMonthly(sugg.monthly);
    // Only the bigger, controllable categories: rent/EMIs are fixed, a limit there doesn't help.
    const skip = new Set(['housing', 'emi', 'cash', 'transfers']);
    setLimits(Object.fromEntries(Object.entries(sugg.categories).filter(([id, v]) => !skip.has(id) && v >= 300 && categories.some((c) => c.id === id))));
    setUsedSuggestions(true);
  };

  const save = async (clear = false) => {
    setSaving(true);
    setError(null);
    try {
      const body = clear
        ? { monthly: null, categories: {} }
        : { monthly, categories: Object.fromEntries(Object.entries(limits).filter((e): e is [string, number] => e[1] !== null && e[1] > 0)) };
      await moneyService.saveBudget(body);
      haptics.success();
      goBack(flow.moneyTab('budgets'));
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Couldn’t save your budget.');
      setSaving(false);
    }
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => goBack(flow.moneyTab('budgets'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
        <Icon name="close" />
      </Pressable>
      <Text variant="subheading">{hasExisting ? 'Edit budget' : 'Set a budget'}</Text>
      <View style={styles.headerSpace} />
    </View>
  );

  if (!status) {
    return (
      <SafeAreaView style={styles.fill}>
        <View style={styles.pad}>
          {header}
          {loadError ? (
            <View style={styles.center}>
              <NemoSays expression="concerned" tone="tip" message={loadError} />
              <Button label="Go back" variant="secondary" onPress={() => goBack(flow.moneyTab('budgets'))} />
            </View>
          ) : (
            <View style={styles.skel}>
              <Skeleton height={80} rounded="lg" />
              <Skeleton height={64} rounded="md" />
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={48} />
              ))}
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.fill}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <View style={styles.pad}>{header}</View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(300)}>
            <NemoSays expression={nemo.expression} message={nemo.message} size={64} tone="tip" />
          </Animated.View>

          {sugg && !usedSuggestions && (
            <Animated.View entering={FadeIn.delay(150)}>
              <Pressable onPress={applySuggestions} accessibilityRole="button" style={({ pressed }) => [styles.suggest, pressed && styles.pressed]}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">Use Nemo’s suggestions</Text>
                  <Text variant="caption" color="textMuted">
                    About {inr(sugg.monthly)} a month · {sugg.source === 'statements' ? 'from your statements' : 'from your answers'}
                  </Text>
                </View>
                <View style={styles.estTag}>
                  <Text variant="label" color="estimate" style={styles.estText}>
                    Estimate
                  </Text>
                </View>
              </Pressable>
            </Animated.View>
          )}

          <Text variant="label" color="textMuted" style={styles.label}>
            Monthly total
          </Text>
          <LimitInput value={monthly} onChange={setMonthly} large accessibilityLabel="Monthly budget" />
          {status.spent > 0 && (
            <Text variant="caption" color="textFaint" style={styles.hint}>
              You’ve spent {inr(status.spent)} so far this month.
            </Text>
          )}

          <View style={styles.catHead}>
            <Text variant="label" color="textMuted" style={styles.flex}>
              By category
            </Text>
            {catTotal > 0 && (
              <Text variant="caption" color={monthly !== null && catTotal > monthly ? 'negative' : 'textFaint'}>
                {inr(catTotal)} in limits
              </Text>
            )}
          </View>
          <View style={styles.rows}>
            {ordered.map((c) => {
              const avg = sugg?.source === 'statements' ? sugg.categories[c.id] : undefined;
              return (
                <View key={c.id} style={styles.row}>
                  <View style={[styles.swatch, { backgroundColor: c.color }]} />
                  <View style={styles.flex}>
                    <Text variant="body" numberOfLines={1}>
                      {c.label}
                    </Text>
                    {avg ? (
                      <Text variant="caption" color="textFaint">
                        Usually ~{inr(avg)}
                      </Text>
                    ) : null}
                  </View>
                  <LimitInput value={limits[c.id] ?? null} onChange={(v) => setLimits((l) => ({ ...l, [c.id]: v }))} accessibilityLabel={`${c.label} limit`} />
                </View>
              );
            })}
          </View>

          {error && (
            <Animated.View entering={FadeIn} style={styles.formError}>
              <Icon name="warning" size={16} color="negative" />
              <Text variant="caption" color="negative" style={styles.flex}>
                {error}
              </Text>
            </Animated.View>
          )}

          {hasExisting && (
            <Pressable
              disabled={saving}
              onPress={() => {
                if (!confirmClear) {
                  haptics.warning();
                  setConfirmClear(true);
                  clearTimer.current = setTimeout(() => setConfirmClear(false), 3500);
                  return;
                }
                void save(true);
              }}
              accessibilityRole="button"
              style={[styles.clear, confirmClear && styles.clearArmed]}
            >
              <Icon name="trash" size={17} color="negative" />
              <Text variant="bodyStrong" color="negative">
                {confirmClear ? 'Tap again to remove the budget' : 'Remove budget'}
              </Text>
            </Pressable>
          )}
        </ScrollView>
        <View style={styles.footer}>
          <Button label="Save budget" commit loading={saving} disabled={monthly === null && catTotal === 0} onPress={() => save()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function LimitInput({ value, onChange, large = false, accessibilityLabel }: { value: number | null; onChange: (v: number | null) => void; large?: boolean; accessibilityLabel: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.limit, large && styles.limitLarge, focused && styles.limitFocused]}>
      <Text style={[large ? styles.limitCurLg : styles.limitCur, { color: value === null ? colors.textFaint : colors.text }]}>₹</Text>
      <TextInput
        value={groupDigits(value)}
        onChangeText={(t) => {
          const n = parseDigits(t);
          onChange(n === 0 ? null : n);
        }}
        keyboardType="number-pad"
        placeholder={large ? '0' : 'No limit'}
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={accessibilityLabel}
        maxFontSizeMultiplier={1.3}
        style={[large ? styles.limitTextLg : styles.limitText]}
      />
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  pad: { paddingHorizontal: gutter },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.md },
  headerSpace: { width: 22 },
  center: { flex: 1, justifyContent: 'center', gap: space.xl },
  skel: { gap: space.lg, marginTop: space.lg },
  scroll: { paddingHorizontal: gutter, paddingBottom: space.xxl, paddingTop: space.sm },
  suggest: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.lg, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.nemo },
  estTag: { backgroundColor: colors.estimateSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.xs },
  estText: { fontSize: 10 },
  label: { marginTop: space.xl, marginBottom: space.md },
  hint: { marginTop: space.sm },
  catHead: { flexDirection: 'row', alignItems: 'center', marginTop: space.xxl, marginBottom: space.sm },
  rows: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  limit: { flexDirection: 'row', alignItems: 'center', width: 132, height: 44, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surfaceSunken },
  limitLarge: { width: '100%', height: 64, paddingHorizontal: space.lg },
  limitFocused: { borderColor: colors.text, backgroundColor: colors.surface },
  limitCur: { fontFamily: fonts.bodySemibold, fontSize: 15, marginRight: 4 },
  limitCurLg: { fontFamily: fonts.display, fontSize: 26, marginRight: 6 },
  limitText: { flex: 1, minWidth: 0, width: '100%', fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.text, padding: 0, fontVariant: ['tabular-nums'], textAlign: 'right' },
  limitTextLg: { flex: 1, minWidth: 0, width: '100%', fontFamily: fonts.displayHeavy, fontSize: 30, color: colors.text, padding: 0, fontVariant: ['tabular-nums'] },
  formError: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg, padding: space.md, borderRadius: radius.md, backgroundColor: colors.negativeSoft },
  clear: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, marginTop: space.xl, paddingVertical: space.md, borderRadius: radius.pill },
  clearArmed: { backgroundColor: colors.negativeSoft },
  footer: { paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.lg, backgroundColor: colors.bg },
}));
