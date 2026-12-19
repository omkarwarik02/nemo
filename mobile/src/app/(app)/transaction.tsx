/**
 * Add or edit a transaction (Module 6). Opened from the ＋ tab button, the
 * Money tab, or a row. Nemo reacts as you fill it in: he warns when an
 * expense would push a budget over, before you save it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Text, TextField } from '@/components/ui';
import { AmountInput, CategoryChips, DateField, Segment, amountFromText, textFromAmount } from '@/components/money/inputs';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { flow, goBack } from '@/lib/flow';
import { checkAlerts } from '@/lib/notifications';
import { colors, gutter, radius, space, themed } from '@/theme';
import { moneyService, recurrenceLabel, todayIso, type BudgetStatus, type MoneyTransaction, type Recurrence } from '@/services/money';
import { statementsService, type Category, type TxType } from '@/services/statements';
import type { NemoExpression } from '@/components/nemo/art';

const inr = (n: number) => formatMoney(n, { decimals: false });

export default function TransactionScreen() {
  const params = useLocalSearchParams<{ id?: string; type?: TxType; date?: string }>();
  const editing = Boolean(params.id);

  const [categories, setCategories] = useState<Category[]>([]);
  const [budget, setBudget] = useState<BudgetStatus | null>(null);
  const [original, setOriginal] = useState<MoneyTransaction | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [type, setType] = useState<TxType>(params.type === 'credit' ? 'credit' : 'debit');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [date, setDate] = useState(params.date && params.date <= todayIso() ? params.date : todayIso());
  const [description, setDescription] = useState('');
  const [recurrence, setRecurrence] = useState<Recurrence>('once');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    statementsService.categories().then(setCategories, () => {});
    moneyService.budget().then(setBudget, () => {});
    if (params.id) {
      moneyService.get(params.id).then(
        (tx) => {
          setOriginal(tx);
          setType(tx.type);
          setAmount(textFromAmount(tx.amount));
          setCategory(tx.category);
          setDate(tx.date);
          setDescription(tx.description);
          setRecurrence(tx.recurrence ?? 'once');
        },
        (e: unknown) => setLoadError(e instanceof Error ? e.message : 'I couldn’t open that transaction.'),
      );
    }
    return () => {
      if (deleteTimer.current) clearTimeout(deleteTimer.current);
    };
  }, [params.id]);

  const fromStatement = original?.source === 'statement';
  const options = useMemo(
    () => categories.filter((c) => (type === 'credit' ? c.kind === 'income' || c.kind === 'transfer' : c.kind !== 'income')),
    [categories, type],
  );
  const value = amountFromText(amount);
  const picked = categories.find((c) => c.id === category);

  // What Nemo says, live.
  const nemo = useMemo((): { expression: NemoExpression; message: string } => {
    if (fromStatement) return { expression: 'idle', message: 'This one came from your bank statement, so the amount and date stay as the bank wrote them.' };
    if (type === 'debit' && value && picked && budget?.isCurrent && date.slice(0, 7) === budget.month) {
      const limit = budget.categories.find((c) => c.category === picked.id);
      const already = (limit?.spent ?? 0) - (original && original.category === picked.id && original.date.slice(0, 7) === budget.month ? original.amount : 0);
      if (limit && already + value > limit.limit) {
        return { expression: 'concerned', message: `Heads up: this takes ${picked.label} to ${inr(already + value)}, ${inr(already + value - limit.limit)} over its ${inr(limit.limit)} budget.` };
      }
      if (limit) return { expression: 'happy', message: `${picked.label} will have ${inr(limit.limit - already - value)} left this month after this.` };
      if (budget.monthly !== null && budget.remaining !== null && value > budget.remaining && !original) {
        return { expression: 'concerned', message: `This goes past your monthly budget by ${inr(value - Math.max(0, budget.remaining))}.` };
      }
    }
    if (type === 'credit') return { expression: 'happy', message: recurrence === 'once' ? 'Money in! Is this a one-off, or does it come regularly?' : `${recurrenceLabel[recurrence]}. I’ll count it as regular income.` };
    return { expression: 'idle', message: editing ? 'Change anything you like.' : 'What did you spend on?' };
  }, [fromStatement, type, value, picked, budget, date, original, recurrence, editing]);

  const switchType = (t: TxType) => {
    setType(t);
    setErrors({});
    if (picked && !(t === 'credit' ? picked.kind === 'income' || picked.kind === 'transfer' : picked.kind !== 'income')) setCategory(null);
  };

  const save = async () => {
    const next: Record<string, string> = {};
    if (!value || value <= 0) next.amount = 'Enter an amount.';
    if (!category) next.category = type === 'credit' ? 'Where did it come from?' : 'Pick a category.';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) {
      haptics.error();
      return;
    }
    setSaving(true);
    try {
      if (original) {
        const change = fromStatement
          ? { type, category: category!, description: description.trim() }
          : { type, amount: value!, category: category!, date, description: description.trim(), recurrence: type === 'credit' ? recurrence : ('once' as const) };
        await moneyService.update(original.id, change);
      } else {
        await moneyService.create({ type, amount: value!, category: category!, date, description: description.trim(), recurrence: type === 'credit' ? recurrence : 'once' });
      }
      haptics.success();
      // A new expense might tip a budget over: let Nemo check.
      void checkAlerts();
      goBack(flow.money);
    } catch (e) {
      haptics.error();
      if (e instanceof ApiError && Object.keys(e.fields).length) setErrors(e.fields);
      setFormError(e instanceof Error ? e.message : 'Couldn’t save that. Try again.');
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!original) return;
    if (!confirmDelete) {
      haptics.warning();
      setConfirmDelete(true);
      deleteTimer.current = setTimeout(() => setConfirmDelete(false), 3500);
      return;
    }
    setDeleting(true);
    try {
      await moneyService.remove(original.id);
      haptics.success();
      goBack(flow.money);
    } catch (e) {
      haptics.error();
      setFormError(e instanceof Error ? e.message : 'Couldn’t remove it. Try again.');
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => goBack(flow.money)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
        <Icon name="close" />
      </Pressable>
      <Text variant="subheading">{editing ? 'Edit transaction' : 'Add a transaction'}</Text>
      <View style={styles.headerSpace} />
    </View>
  );

  if (editing && !original) {
    return (
      <SafeAreaView style={styles.fill}>
        <View style={styles.pad}>
          {header}
          {loadError ? (
            <View style={styles.center}>
              <NemoSays expression="concerned" message={loadError} tone="tip" />
              <Button label="Go back" variant="secondary" onPress={() => goBack(flow.money)} />
            </View>
          ) : (
            <View style={styles.skeleton}>
              <Skeleton height={44} rounded="pill" />
              <Skeleton height={70} width="60%" style={styles.selfCenter} />
              <Skeleton height={120} rounded="lg" />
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
          <Animated.View entering={FadeIn.duration(250)}>
            <Segment
              options={[
                { id: 'debit', label: 'Money out' },
                { id: 'credit', label: 'Money in' },
              ]}
              value={type}
              onChange={switchType}
            />
          </Animated.View>

          {fromStatement ? (
            <View style={styles.locked}>
              <Text variant="moneyHero" color={type === 'credit' ? 'positive' : 'text'}>
                {type === 'credit' ? '+' : ''}
                {formatMoney(original!.amount, { decimals: !Number.isInteger(original!.amount) })}
              </Text>
              <View style={styles.lockRow}>
                <Icon name="lock" size={14} color="textFaint" />
                <Text variant="caption" color="textFaint">
                  From your statement
                </Text>
              </View>
            </View>
          ) : (
            <AmountInput value={amount} onChange={(v) => { setAmount(v); if (errors.amount) setErrors((e) => ({ ...e, amount: '' })); }} tone={type === 'credit' ? 'in' : 'out'} autoFocus={!editing} error={errors.amount} />
          )}

          <Animated.View entering={FadeInDown.delay(80).duration(300)} style={styles.nemo}>
            <NemoSays expression={nemo.expression} message={nemo.message} size={60} tone="tip" />
          </Animated.View>

          <Text variant="label" color="textMuted" style={styles.label}>
            {type === 'credit' ? 'Where it came from' : 'Category'}
          </Text>
          {options.length ? (
            <CategoryChips categories={options} value={category} onChange={(id) => { setCategory(id); if (errors.category) setErrors((e) => ({ ...e, category: '' })); }} error={errors.category} />
          ) : (
            <View style={styles.chipSkel}>
              {[90, 70, 110, 80, 95].map((w) => (
                <Skeleton key={w} width={w} height={34} rounded="pill" />
              ))}
            </View>
          )}

          {type === 'credit' && !fromStatement && (
            <Animated.View entering={FadeInDown.duration(220)}>
              <Text variant="label" color="textMuted" style={styles.label}>
                How often
              </Text>
              <View style={styles.repeatRow}>
                {(Object.keys(recurrenceLabel) as Recurrence[]).map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => {
                      haptics.select();
                      setRecurrence(r);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: recurrence === r }}
                    style={[styles.repeat, recurrence === r && styles.repeatOn]}
                  >
                    {r !== 'once' && <Icon name="repeat" size={14} color={recurrence === r ? 'textOnSelected' : 'textMuted'} />}
                    <Text variant="caption" color={recurrence === r ? 'textOnSelected' : 'text'} style={styles.repeatText}>
                      {recurrenceLabel[r]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Animated.View>
          )}

          <View style={styles.fields}>
            {!fromStatement && <DateField value={date} onChange={setDate} max={todayIso()} />}
            <TextField
              label={type === 'credit' ? 'Note (optional)' : 'What was it? (optional)'}
              value={description}
              onChangeText={setDescription}
              placeholder={type === 'credit' ? 'e.g. December salary' : 'e.g. Dinner with Arjun'}
              maxLength={120}
              returnKeyType="done"
              error={errors.description || undefined}
            />
          </View>

          {formError && (
            <Animated.View entering={FadeIn} style={styles.formError}>
              <Icon name="warning" size={16} color="negative" />
              <Text variant="caption" color="negative" style={styles.flex}>
                {formError}
              </Text>
            </Animated.View>
          )}

          {original && (
            <Pressable onPress={remove} disabled={deleting} accessibilityRole="button" style={[styles.delete, confirmDelete && styles.deleteArmed]}>
              <Icon name="trash" size={17} color="negative" />
              <Text variant="bodyStrong" color="negative">
                {deleting ? 'Removing…' : confirmDelete ? 'Tap again to remove' : fromStatement ? 'Leave this out of my totals' : 'Delete transaction'}
              </Text>
            </Pressable>
          )}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={editing ? 'Save changes' : type === 'credit' ? 'Add income' : 'Add expense'} commit loading={saving} onPress={save} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  pad: { paddingHorizontal: gutter },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.md },
  headerSpace: { width: 22 },
  scroll: { paddingHorizontal: gutter, paddingBottom: space.xxl },
  center: { flex: 1, justifyContent: 'center', gap: space.xl },
  skeleton: { gap: space.xl, marginTop: space.lg },
  selfCenter: { alignSelf: 'center' },
  locked: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nemo: { marginBottom: space.lg },
  label: { marginTop: space.lg, marginBottom: space.md },
  chipSkel: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  repeatRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  repeat: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  repeatOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  repeatText: { fontFamily: 'Manrope_600SemiBold' },
  fields: { gap: space.lg, marginTop: space.xl },
  formError: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg, padding: space.md, borderRadius: radius.md, backgroundColor: colors.negativeSoft },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, marginTop: space.xl, paddingVertical: space.md, borderRadius: radius.pill },
  deleteArmed: { backgroundColor: colors.negativeSoft },
  footer: { paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.lg, backgroundColor: colors.bg },
}));
