/**
 * Create or edit a savings goal. Nemo works out the monthly amount as you type
 * (an estimate: it assumes equal amounts each month).
 */
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Text, TextField } from '@/components/ui';
import { AmountInput, DateField, amountFromText, textFromAmount } from '@/components/money/inputs';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { flow, goBack } from '@/lib/flow';
import { colors, gutter, radius, space, themed } from '@/theme';
import { moneyService, shiftDay, shiftMonth, todayIso, type Goal } from '@/services/money';
import type { NemoExpression } from '@/components/nemo/art';

const inr = (n: number) => formatMoney(n, { decimals: false });

function monthsBetween(from: string, to: string) {
  return (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + (Number(to.slice(5, 7)) - Number(from.slice(5, 7)));
}

export default function GoalForm() {
  const params = useLocalSearchParams<{ id?: string; name?: string; target?: string }>();
  const editing = Boolean(params.id);
  const [original, setOriginal] = useState<Goal | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState(params.name ?? '');
  const [target, setTarget] = useState(params.target && Number(params.target) > 0 ? String(Math.round(Number(params.target))) : '');
  const [saved, setSaved] = useState('');
  const [hasDate, setHasDate] = useState(false);
  const [date, setDate] = useState(`${shiftMonth(todayIso().slice(0, 7), 6)}-01`);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    moneyService.goal(params.id).then(
      (g) => {
        setOriginal(g);
        setName(g.name);
        setTarget(textFromAmount(g.target));
        if (g.targetDate) {
          setHasDate(true);
          setDate(g.targetDate > todayIso() ? g.targetDate : shiftDay(todayIso(), 30));
        }
      },
      (e: unknown) => setLoadError(e instanceof Error ? e.message : 'I couldn’t open that goal.'),
    );
  }, [params.id]);

  const targetValue = amountFromText(target);
  const savedValue = editing ? (original?.saved ?? 0) : (amountFromText(saved) ?? 0);

  const nemo = useMemo((): { expression: NemoExpression; message: string } => {
    if (!targetValue) return { expression: 'happy', message: editing ? 'Change the name, the amount or the date.' : 'What are you saving for? Give it a name and a number.' };
    const left = targetValue - savedValue;
    if (left <= 0) return { expression: 'celebrating', message: 'You already have enough for this. Nice!' };
    if (hasDate) {
      const months = Math.max(1, monthsBetween(todayIso(), date));
      return { expression: 'thinking', message: `That’s about ${inr(Math.ceil(left / months))} a month for ${months} ${months === 1 ? 'month' : 'months'}.` };
    }
    return { expression: 'idle', message: `${inr(left)} to go. Add a target date and I’ll work out how much to put aside each month.` };
  }, [targetValue, savedValue, hasDate, date, editing]);

  const save = async () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Give your goal a name.';
    if (!targetValue) next.target = 'How much do you need?';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) {
      haptics.error();
      return;
    }
    setSaving(true);
    try {
      const body = { name: name.trim(), target: targetValue!, targetDate: hasDate ? date : null };
      if (original) {
        await moneyService.updateGoal(original.id, body);
        haptics.success();
        goBack(flow.moneyTab('goals'));
      } else {
        const g = await moneyService.createGoal({ ...body, saved: amountFromText(saved) ?? 0 });
        haptics.success();
        router.replace(flow.goal(g.id));
      }
    } catch (e) {
      haptics.error();
      if (e instanceof ApiError && Object.keys(e.fields).length) setErrors(e.fields);
      setFormError(e instanceof Error ? e.message : 'Couldn’t save the goal.');
      setSaving(false);
    }
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => goBack(flow.moneyTab('goals'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
        <Icon name="close" />
      </Pressable>
      <Text variant="subheading">{editing ? 'Edit goal' : 'New goal'}</Text>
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
              <NemoSays expression="concerned" tone="tip" message={loadError} />
              <Button label="Go back" variant="secondary" onPress={() => goBack(flow.moneyTab('goals'))} />
            </View>
          ) : (
            <View style={styles.skel}>
              <Skeleton height={54} rounded="md" />
              <Skeleton height={70} width="60%" />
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

          <View style={styles.fields}>
            <TextField
              label="Goal name"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (errors.name) setErrors((e) => ({ ...e, name: '' }));
              }}
              placeholder="e.g. New laptop, Goa trip, Emergency fund"
              maxLength={60}
              autoFocus={!editing && !params.name}
              error={errors.name || undefined}
            />
          </View>

          <Text variant="label" color="textMuted" style={styles.label}>
            Target amount
          </Text>
          <View style={styles.amountBox}>
            <AmountInput
              value={target}
              onChange={(v) => {
                setTarget(v);
                if (errors.target) setErrors((e) => ({ ...e, target: '' }));
              }}
              tone="out"
              error={errors.target || undefined}
            />
          </View>

          {!editing && (
            <View style={styles.fields}>
              <TextField
                label="Already saved towards it (optional)"
                value={saved ? Number(saved).toLocaleString('en-IN') : ''}
                onChangeText={(t) => setSaved(t.replace(/[^\d]/g, '').slice(0, 9))}
                keyboardType="number-pad"
                placeholder="₹0"
              />
            </View>
          )}

          <Pressable
            onPress={() => {
              haptics.select();
              setHasDate((h) => !h);
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: hasDate }}
            style={styles.toggle}
          >
            <View style={styles.flex}>
              <Text variant="bodyStrong">Target date</Text>
              <Text variant="caption" color="textMuted">
                {hasDate ? 'I’ll tell you how much to save each month.' : 'Optional. No rush.'}
              </Text>
            </View>
            <View style={[styles.switch, hasDate && styles.switchOn]}>
              <View style={[styles.knob, hasDate && styles.knobOn]} />
            </View>
          </Pressable>
          {hasDate && (
            <Animated.View entering={FadeIn.duration(200)} style={styles.dateWrap}>
              <DateField value={date} onChange={setDate} min={shiftDay(todayIso(), 1)} label="Reach it by" />
              {errors.targetDate ? (
                <Text variant="caption" color="negative" style={styles.hint}>
                  {errors.targetDate}
                </Text>
              ) : null}
            </Animated.View>
          )}

          {formError && (
            <Animated.View entering={FadeIn} style={styles.formError}>
              <Icon name="warning" size={16} color="negative" />
              <Text variant="caption" color="negative" style={styles.flex}>
                {formError}
              </Text>
            </Animated.View>
          )}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={editing ? 'Save changes' : 'Create goal'} commit loading={saving} onPress={save} />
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
  center: { flex: 1, justifyContent: 'center', gap: space.xl },
  skel: { gap: space.lg, marginTop: space.lg },
  scroll: { paddingHorizontal: gutter, paddingBottom: space.xxl, paddingTop: space.sm },
  fields: { marginTop: space.xl },
  label: { marginTop: space.xl },
  amountBox: { borderBottomWidth: 1.5, borderBottomColor: colors.border },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xl, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  switch: { width: 46, height: 28, borderRadius: 14, backgroundColor: colors.surfaceSunken, padding: 3, justifyContent: 'center' },
  switchOn: { backgroundColor: colors.selected },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface },
  knobOn: { alignSelf: 'flex-end' },
  dateWrap: { marginTop: space.md },
  hint: { marginTop: space.sm },
  formError: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg, padding: space.md, borderRadius: radius.md, backgroundColor: colors.negativeSoft },
  footer: { paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.lg, backgroundColor: colors.bg },
}));
