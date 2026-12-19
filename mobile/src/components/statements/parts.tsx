import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, cancelAnimation } from 'react-native-reanimated';
import { Icon, Text } from '@/components/ui';
import { colors, radius, space, themed } from '@/theme';
import { fileSizeLabel, type Category, type Statement, type StatementSummary } from '@/services/statements';

/* ---------- The chosen file ---------- */

export function FileCard({ name, size, locked, onChange }: { name: string; size: number | null; locked?: boolean; onChange?: () => void }) {
  return (
    <Animated.View entering={FadeInDown.duration(320)} style={styles.file}>
      <View style={styles.fileIcon}>
        <Icon name="file" size={26} color="accent" />
        <View style={styles.pdfTag}>
          <Text style={styles.pdfText}>PDF</Text>
        </View>
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.fileMeta}>
          {locked && <Icon name="lock" size={13} color="textMuted" />}
          <Text variant="caption" color="textMuted">
            {[fileSizeLabel(size), locked ? 'Password-protected' : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      {onChange && (
        <Pressable onPress={onChange} hitSlop={10} accessibilityRole="button" accessibilityLabel="Choose a different file">
          <Text variant="bodyStrong" color="accent">
            Change
          </Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

/* ---------- Processing steps ---------- */

export function ProcessingSteps({ steps, active }: { steps: string[]; active: number }) {
  return (
    <View style={styles.steps} accessibilityLiveRegion="polite">
      {steps.map((label, i) => {
        const state = i < active ? 'done' : i === active ? 'active' : 'todo';
        return (
          <Animated.View key={label} entering={FadeInDown.delay(i * 80).duration(300)} style={styles.step}>
            <StepMark state={state} />
            <Text variant={state === 'active' ? 'bodyStrong' : 'body'} color={state === 'todo' ? 'textFaint' : 'text'}>
              {label}
            </Text>
          </Animated.View>
        );
      })}
    </View>
  );
}

function StepMark({ state }: { state: 'done' | 'active' | 'todo' }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (state === 'active') pulse.set(withRepeat(withSequence(withTiming(0.55, { duration: 520 }), withTiming(1, { duration: 520 })), -1));
    else {
      cancelAnimation(pulse);
      pulse.set(1);
    }
  }, [state, pulse]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  if (state === 'done') {
    return (
      <Animated.View entering={FadeIn.duration(200)} style={[styles.mark, styles.markDone]}>
        <Icon name="check" size={13} color="textOnAccent" strokeWidth={3} />
      </Animated.View>
    );
  }
  return <Animated.View style={[styles.mark, state === 'active' ? styles.markActive : styles.markTodo, state === 'active' && style]} />;
}

/* ---------- Avatar: merchant initial in its category colour ---------- */

export function MerchantAvatar({ name, color, size = 40, faded }: { name: string; color: string; size?: number; faded?: boolean }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: `${color}22` }, faded && styles.faded]}>
      <Text style={{ color, fontSize: size * 0.4, lineHeight: size * 0.5 }} variant="bodyStrong">
        {name.trim().charAt(0).toUpperCase() || '·'}
      </Text>
    </View>
  );
}

/* ---------- Balance check ---------- */

/** "Balances check out": proof the numbers were read correctly, from the statement's own running balance. */
export function ReconcileBadge({ statement, onInk }: { statement: Statement; onInk?: boolean }) {
  const { checked, matched } = statement.reconciliation;
  if (!checked) {
    return (
      <Text variant="caption" color={onInk ? 'textFaint' : 'textMuted'}>
        No running balance on this statement to double-check against.
      </Text>
    );
  }
  const ok = matched === checked;
  return (
    <View style={[styles.badge, { backgroundColor: ok ? colors.positiveSoft : colors.estimateSoft }]}>
      <Icon name={ok ? 'shield' : 'warning'} size={14} color={ok ? 'positive' : 'estimate'} />
      <Text variant="caption" color={ok ? 'positive' : 'estimate'} style={styles.badgeText}>
        {ok ? `Balances check out on all ${checked} rows` : `${checked - matched} of ${checked} balances didn't add up, worth a look`}
      </Text>
    </View>
  );
}

/* ---------- Where the money went: one stacked bar ---------- */

export function CategoryBar({ summary, categories }: { summary: StatementSummary; categories: Map<string, Category> }) {
  const all = summary.byCategory.filter((c) => categories.get(c.category)?.kind === 'expense');
  const total = all.reduce((s, r) => s + r.total, 0);
  if (!total) return null;
  // At most 5 named segments; the rest fold into one neutral "other" so colours stay readable.
  const rest = all.slice(5).reduce((s, r) => s + r.total, 0);
  const rows = [...all.slice(0, 5).map((r) => ({ key: r.category, total: r.total, color: categories.get(r.category)?.color ?? colors.textFaint })), ...(rest > 0 ? [{ key: '__rest', total: rest, color: colors.border }] : [])];
  return (
    <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {rows.map((r) => (
        <View key={r.key} style={{ flex: r.total / total, backgroundColor: r.color }} />
      ))}
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fileIcon: { width: 48, height: 56, borderRadius: radius.sm, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  pdfTag: { position: 'absolute', bottom: 5, paddingHorizontal: 4, borderRadius: 3, backgroundColor: colors.accent },
  pdfText: { color: colors.textOnAccent, fontSize: 8, lineHeight: 11, fontWeight: '800', letterSpacing: 0.5 },
  fileMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  steps: { gap: space.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  mark: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  markDone: { backgroundColor: colors.positive },
  markActive: { backgroundColor: colors.nemo, borderWidth: 5, borderColor: colors.nemoSoft },
  markTodo: { borderWidth: 1.5, borderColor: colors.border },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  faded: { opacity: 0.45 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: space.sm + 2, paddingVertical: 5, borderRadius: radius.pill },
  badgeText: { flexShrink: 1 },
  bar: { flexDirection: 'row', height: 10, borderRadius: radius.pill, overflow: 'hidden', gap: 2 },
}));
