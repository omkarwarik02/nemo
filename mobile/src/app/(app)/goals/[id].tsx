/**
 * One savings goal: progress, the monthly pace, add or take out money, and
 * the history. Reaching the target gets a proper Nemo celebration.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { Nemo, NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Surface, Text } from '@/components/ui';
import { GoalRing } from '@/components/money/meters';
import { goalDateLabel } from '@/components/money/GoalsView';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { flow, goBack } from '@/lib/flow';
import { checkAlerts, markAlertsSeen } from '@/lib/notifications';
import { colors, fonts, gutter, radius, space, themed } from '@/theme';
import { dayLabel, moneyService, type Goal } from '@/services/money';

const inr = (n: number) => formatMoney(n, { decimals: false });

export default function GoalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [goal, setGoal] = useState<Goal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'add' | 'take' | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      moneyService.goal(id).then(
        (g) => {
          setGoal(g);
          setError(null);
        },
        (e: unknown) => setError(e instanceof Error ? e.message : 'I couldn’t open that goal.'),
      );
    }, [id]),
  );
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const value = Number(amount) || 0;

  const submit = async () => {
    if (!goal || !mode || value <= 0) return;
    setBusy(true);
    setActionError(null);
    try {
      const r = await moneyService.contribute(goal.id, mode === 'add' ? value : -value, note.trim());
      setGoal(r.goal);
      setMode(null);
      setAmount('');
      setNote('');
      // The celebration below covers reaching the goal; other milestones can notify.
      void (r.justCompleted ? markAlertsSeen([`goal-${goal.id}-100`]) : Promise.resolve()).then(checkAlerts);
      if (r.justCompleted) {
        haptics.success();
        setCelebrate(true);
      } else haptics.press();
    } catch (e) {
      haptics.error();
      setActionError(e instanceof Error ? e.message : 'Couldn’t update the goal.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!goal) return;
    if (!confirmDelete) {
      haptics.warning();
      setConfirmDelete(true);
      timer.current = setTimeout(() => setConfirmDelete(false), 3500);
      return;
    }
    try {
      await moneyService.removeGoal(goal.id);
      haptics.success();
      goBack(flow.moneyTab('goals'));
    } catch (e) {
      haptics.error();
      setActionError(e instanceof Error ? e.message : 'Couldn’t delete the goal.');
      setConfirmDelete(false);
    }
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => goBack(flow.moneyTab('goals'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
        <Icon name="back" />
      </Pressable>
      {goal && (
        <Pressable
          onPress={() => {
            haptics.tap();
            router.push(flow.editGoal(goal.id));
          }}
          hitSlop={12}
          accessibilityRole="button"
          style={styles.editBtn}
        >
          <Icon name="edit" size={18} color="accent" />
          <Text variant="bodyStrong" color="accent">
            Edit
          </Text>
        </Pressable>
      )}
    </View>
  );

  if (!goal) {
    return (
      <SafeAreaView style={styles.fill}>
        <View style={styles.pad}>
          {header}
          {error ? (
            <View style={styles.center}>
              <NemoSays expression="concerned" tone="tip" message={error} />
              <Button label="Back to goals" variant="secondary" onPress={() => goBack(flow.moneyTab('goals'))} />
            </View>
          ) : (
            <View style={styles.skel}>
              <Skeleton width={180} height={180} rounded="pill" style={styles.selfCenter} />
              <Skeleton height={20} width="50%" style={styles.selfCenter} />
              <Skeleton height={56} rounded="pill" />
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const done = Boolean(goal.completedAt);
  const pct = Math.floor(goal.progress * 100);
  const nemoLine = done
    ? `You did it! ${inr(goal.target)} saved for ${goal.name.toLowerCase()}.`
    : goal.progress >= 0.75
      ? `So close! Just ${inr(goal.remaining)} to go.`
      : goal.progress >= 0.5
        ? 'Past halfway. Keep it going!'
        : goal.saved > 0
          ? goal.perMonthNeeded
            ? `Put aside ${inr(goal.perMonthNeeded)} a month and you’ll make it by ${goalDateLabel(goal.targetDate!)}.`
            : 'Every bit counts. Add money whenever you set some aside.'
          : 'Add the first amount whenever you’re ready.';
  const quick = [500, 1000, 5000, goal.perMonthNeeded].filter((n, i, a): n is number => !!n && n <= 10_000_000 && a.indexOf(n) === i).sort((a, b) => a - b);

  return (
    <SafeAreaView style={styles.fill}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <View style={styles.pad}>{header}</View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(350)} style={styles.top}>
            <Text variant="title" style={styles.centerText}>
              {goal.name}
            </Text>
            <GoalRing progress={goal.progress} color={done ? colors.positive : goal.color} size={196} stroke={14}>
              <Nemo expression={done ? 'celebrating' : goal.progress >= 0.5 ? 'happy' : 'idle'} size={110} />
            </GoalRing>
            <View style={styles.figures}>
              <Text variant="moneyLarge">{inr(goal.saved)}</Text>
              <Text variant="body" color="textMuted">
                of {inr(goal.target)} · {pct}%
              </Text>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).duration(320)}>
            <Surface tone="nemo" style={styles.bubble}>
              <Text variant="bodyStrong">{nemoLine}</Text>
            </Surface>
          </Animated.View>

          <View style={styles.stats}>
            <Stat label="Still to go" value={inr(goal.remaining)} />
            <Stat label="Target date" value={goal.targetDate ? goalDateLabel(goal.targetDate) : 'None'} />
            <Stat label="A month" value={goal.perMonthNeeded ? inr(goal.perMonthNeeded) : '—'} note={goal.perMonthNeeded ? 'to stay on track' : undefined} />
          </View>

          {mode ? (
            <Animated.View entering={FadeIn.duration(200)} style={styles.entry}>
              <Text variant="label" color="textMuted">
                {mode === 'add' ? 'Add to this goal' : 'Take money out'}
              </Text>
              <View style={styles.entryRow}>
                <Text style={styles.entryCur}>₹</Text>
                <TextInput
                  value={amount ? Number(amount).toLocaleString('en-IN') : ''}
                  onChangeText={(t) => setAmount(t.replace(/[^\d]/g, '').slice(0, 9))}
                  keyboardType="number-pad"
                  autoFocus
                  placeholder="0"
                  placeholderTextColor={colors.textFaint}
                  selectionColor={colors.accent}
                  cursorColor={colors.accent}
                  accessibilityLabel="Amount"
                  style={styles.entryText}
                />
              </View>
              {mode === 'add' && (
                <View style={styles.quick}>
                  {quick.map((q) => (
                    <Pressable
                      key={q}
                      onPress={() => {
                        haptics.select();
                        setAmount(String(q));
                      }}
                      accessibilityRole="button"
                      style={styles.quickChip}
                    >
                      <Text variant="caption" style={styles.quickText}>
                        {inr(q)}
                        {q === goal.perMonthNeeded ? ' · monthly' : ''}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {mode === 'take' && (
                <Text variant="caption" color="textFaint">
                  Up to {inr(goal.saved)}.
                </Text>
              )}
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Note (optional)"
                placeholderTextColor={colors.textFaint}
                maxLength={120}
                style={styles.note}
                accessibilityLabel="Note"
              />
              {actionError && (
                <Text variant="caption" color="negative">
                  {actionError}
                </Text>
              )}
              <View style={styles.entryActions}>
                <Button label="Cancel" variant="ghost" size="md" fullWidth={false} onPress={() => { setMode(null); setAmount(''); setActionError(null); }} />
                <Button label={mode === 'add' ? 'Add money' : 'Take out'} size="md" fullWidth={false} commit loading={busy} disabled={value <= 0} onPress={submit} style={styles.flex} />
              </View>
            </Animated.View>
          ) : (
            <View style={styles.actions}>
              <Button label="Add money" commit onPress={() => { haptics.tap(); setMode('add'); setActionError(null); }} style={styles.flex} />
              {goal.saved > 0 && <Button label="Take out" variant="secondary" onPress={() => { haptics.tap(); setMode('take'); setActionError(null); }} style={styles.flex} />}
            </View>
          )}

          <Text variant="subheading" style={styles.historyTitle}>
            History
          </Text>
          {goal.contributions.length === 0 ? (
            <Text variant="body" color="textMuted">
              Nothing added yet.
            </Text>
          ) : (
            goal.contributions.map((c) => (
              <View key={c.id} style={styles.histRow}>
                <View style={[styles.histIcon, { backgroundColor: c.amount > 0 ? colors.positiveSoft : colors.surfaceSunken }]}>
                  <Icon name={c.amount > 0 ? 'plus' : 'minus'} size={16} color={c.amount > 0 ? 'positive' : 'textMuted'} strokeWidth={2.5} />
                </View>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{c.note || (c.amount > 0 ? 'Added' : 'Taken out')}</Text>
                  <Text variant="caption" color="textMuted">
                    {dayLabel(c.date)}
                  </Text>
                </View>
                <Text variant="money" color={c.amount > 0 ? 'positive' : 'text'}>
                  {c.amount > 0 ? '+' : '−'}
                  {inr(Math.abs(c.amount))}
                </Text>
              </View>
            ))
          )}

          <Pressable onPress={remove} accessibilityRole="button" style={[styles.delete, confirmDelete && styles.deleteArmed]}>
            <Icon name="trash" size={17} color="negative" />
            <Text variant="bodyStrong" color="negative">
              {confirmDelete ? 'Tap again to delete this goal' : 'Delete goal'}
            </Text>
          </Pressable>
          <Text variant="caption" color="textFaint" style={styles.centerText}>
            Goals track money you set aside. They don’t move money between accounts.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {celebrate && (
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(200)} style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCelebrate(false)} accessibilityLabel="Close" />
          <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.party}>
            <Nemo expression="celebrating" size={170} />
            <Text variant="title" style={styles.centerText}>
              Goal reached!
            </Text>
            <Text variant="body" color="textMuted" style={styles.centerText}>
              {inr(goal.target)} saved for {goal.name.toLowerCase()}. That took real discipline.
            </Text>
            <Button label="Back to my goal" onPress={() => setCelebrate(false)} />
            <Button label="Start another goal" variant="ghost" onPress={() => { setCelebrate(false); router.replace(flow.newGoal); }} />
          </Animated.View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="money" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {note && (
        <Text variant="caption" color="textFaint" style={styles.small}>
          {note}
        </Text>
      )}
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  small: { fontSize: 11 },
  pad: { paddingHorizontal: gutter },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.md },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  center: { flex: 1, justifyContent: 'center', gap: space.xl },
  skel: { gap: space.xl, marginTop: space.xl },
  selfCenter: { alignSelf: 'center' },
  scroll: { paddingHorizontal: gutter, paddingBottom: space.huge },
  top: { alignItems: 'center', gap: space.lg },
  centerText: { textAlign: 'center' },
  figures: { alignItems: 'center', gap: 2 },
  bubble: { marginTop: space.xl },
  stats: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  stat: { flex: 1, gap: 2, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xl },
  entry: { marginTop: space.xl, gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.text },
  entryRow: { flexDirection: 'row', alignItems: 'center' },
  entryCur: { fontFamily: fonts.display, fontSize: 28, color: colors.textMuted, marginRight: 6 },
  entryText: { flex: 1, fontFamily: fonts.displayHeavy, fontSize: 36, color: colors.text, padding: 0, fontVariant: ['tabular-nums'] },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  quickChip: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken },
  quickText: { fontFamily: fonts.bodySemibold, fontVariant: ['tabular-nums'] },
  note: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceSunken },
  entryActions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  historyTitle: { marginTop: space.xxl, marginBottom: space.md },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  histIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, marginTop: space.xxl, marginBottom: space.md, paddingVertical: space.md, borderRadius: radius.pill },
  deleteArmed: { backgroundColor: colors.negativeSoft },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim, justifyContent: 'center', padding: gutter },
  party: { backgroundColor: colors.bg, borderRadius: radius.xl, padding: space.xl, alignItems: 'center', gap: space.md },
}));
