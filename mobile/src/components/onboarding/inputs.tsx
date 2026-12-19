import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, interpolateColor, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, Text, TextField } from '@/components/ui';
import { colors, fonts, radius, space, springs, themed } from '@/theme';
import { groupDigits, parseDigits } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import type { AmountFieldDef, Option, Question } from '@/services/onboarding';
import type { Draft } from './draft';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/* ---------- Choice rows ---------- */

function ChoiceRow({ label, selected, index, onPress, multi }: { label: string; selected: boolean; index: number; onPress: () => void; multi?: boolean }) {
  const scale = useSharedValue(1);
  const sel = useDerivedValue(() => withTiming(selected ? 1 : 0, { duration: 160 }), [selected]);
  const c = { idle: colors.surface, idleBorder: colors.border, on: multi ? colors.accentSoft : colors.selected, onBorder: multi ? colors.accent : colors.selected };
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
    backgroundColor: interpolateColor(sel.get(), [0, 1], [c.idle, c.on]),
    borderColor: interpolateColor(sel.get(), [0, 1], [c.idleBorder, c.onBorder]),
  }));
  return (
    <Animated.View entering={FadeInDown.delay(60 + index * 45).duration(260)}>
      <AnimatedPressable
        onPressIn={() => scale.set(withSpring(0.97, springs.press))}
        onPressOut={() => scale.set(withSpring(1, springs.press))}
        onPress={onPress}
        accessibilityRole={multi ? 'checkbox' : 'radio'}
        accessibilityState={{ checked: selected }}
        style={[styles.choice, style]}
      >
        <Text variant="bodyStrong" color={selected && !multi ? 'textOnSelected' : 'text'} style={styles.flex}>
          {label}
        </Text>
        <View style={[styles.tick, selected && (multi ? styles.tickMulti : styles.tickOn)]}>
          {selected && <Icon name="check" size={14} color={multi ? 'textOnAccent' : 'ink'} strokeWidth={3} />}
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
}

export function ChoiceList({ options, value, onSelect }: { options: Option[]; value: string | null; onSelect: (id: string) => void }) {
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {options.map((o, i) => (
        <ChoiceRow
          key={o.id}
          label={o.label}
          index={i}
          selected={value === o.id}
          onPress={() => {
            haptics.select();
            onSelect(o.id);
          }}
        />
      ))}
    </View>
  );
}

export function MultiList({ options, value, exclusive, onChange }: { options: Option[]; value: string[]; exclusive?: string; onChange: (v: string[]) => void }) {
  const toggle = (id: string) => {
    haptics.select();
    if (value.includes(id)) return onChange(value.filter((v) => v !== id));
    // "None of these" clears the rest; picking anything else clears "none".
    if (id === exclusive) return onChange([id]);
    onChange([...value.filter((v) => v !== exclusive), id]);
  };
  return (
    <View style={styles.list}>
      {options.map((o, i) => (
        <ChoiceRow key={o.id} label={o.label} index={i} multi selected={value.includes(o.id)} onPress={() => toggle(o.id)} />
      ))}
    </View>
  );
}

/* ---------- Money ---------- */

type MoneyInputProps = {
  value: number | null;
  onChange: (n: number | null) => void;
  size?: 'lg' | 'md';
  suffix?: string;
  autoFocus?: boolean;
  accessibilityLabel: string;
  onSubmit?: () => void;
};

/** ₹ amount input with Indian grouping as you type (1,50,000). */
export function MoneyInput({ value, onChange, size = 'lg', suffix, autoFocus, accessibilityLabel, onSubmit }: MoneyInputProps) {
  const [focused, setFocused] = useState(false);
  const f = useDerivedValue(() => withTiming(focused ? 1 : 0, { duration: 160 }), [focused]);
  const idle = colors.border;
  const active = colors.text;
  const lineStyle = useAnimatedStyle(() => ({ borderColor: interpolateColor(f.get(), [0, 1], [idle, active]) }));
  const lg = size === 'lg';
  return (
    <Animated.View style={[lg ? styles.moneyLg : styles.moneyMd, lineStyle]}>
      <Text style={[lg ? styles.currencyLg : styles.currencyMd, { color: value === null ? colors.textFaint : colors.text }]}>₹</Text>
      <TextInput
        value={groupDigits(value)}
        onChangeText={(t) => onChange(parseDigits(t))}
        keyboardType="number-pad"
        placeholder="0"
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        accessibilityLabel={accessibilityLabel}
        maxFontSizeMultiplier={1.3}
        style={[lg ? styles.moneyTextLg : styles.moneyTextMd, styles.flex]}
      />
      {suffix && (
        <Text variant="caption" color="textFaint">
          {suffix}
        </Text>
      )}
    </Animated.View>
  );
}

function Segmented<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => {
              haptics.select();
              onChange(o.id);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.segmentItem, on && styles.segmentOn]}
          >
            <Text variant="caption" color={on ? 'textOnSelected' : 'textMuted'} style={styles.segmentText}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function AmountRows({ fields, values, onChange }: { fields: AmountFieldDef[]; values: Record<string, number | null>; onChange: (v: Record<string, number | null>) => void }) {
  return (
    <View style={styles.rows}>
      {fields.map((f, i) => (
        <Animated.View key={f.id} entering={FadeInDown.delay(60 + i * 50).duration(260)} style={styles.amountRow}>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{f.label}</Text>
            {f.hint && (
              <Text variant="caption" color="textFaint">
                {f.hint}
              </Text>
            )}
          </View>
          <View style={styles.amountRowInput}>
            <MoneyInput
              size="md"
              value={values[f.id] ?? null}
              suffix={f.perMonth ? '/mo' : undefined}
              accessibilityLabel={f.label}
              onChange={(n) => onChange({ ...values, [f.id]: n })}
            />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

/* ---------- The input for any question ---------- */

type QuestionInputProps = {
  question: Question;
  draft: Draft;
  setDraft: (d: Draft) => void;
  /** Single-choice taps can advance immediately. */
  onChoose?: (d: Draft) => void;
  onSubmit?: () => void;
};

export function QuestionInput({ question: q, draft: d, setDraft, onChoose, onSubmit }: QuestionInputProps) {
  if (q.kind === 'choice' && d.kind === 'choice') {
    return (
      <ChoiceList
        options={q.options}
        value={d.value}
        onSelect={(id) => {
          const next = { ...d, value: id };
          setDraft(next);
          onChoose?.(next);
        }}
      />
    );
  }
  if (q.kind === 'multi' && d.kind === 'multi') {
    return <MultiList options={q.options} value={d.value} exclusive={q.exclusive} onChange={(value) => setDraft({ ...d, value })} />;
  }
  if (q.kind === 'amount' && d.kind === 'amount') {
    return (
      <View style={styles.rows}>
        <MoneyInput
          value={d.zero ? null : d.amount}
          autoFocus={!d.zero}
          accessibilityLabel={q.prompt}
          onSubmit={onSubmit}
          onChange={(amount) => setDraft({ ...d, amount, zero: false })}
        />
        {q.periods && (
          <Segmented
            options={[
              { id: 'month', label: 'per month' },
              { id: 'year', label: 'per year' },
            ]}
            value={d.period}
            onChange={(period) => setDraft({ ...d, period })}
          />
        )}
        {q.zeroOption && (
          <ChoiceList
            options={[{ id: 'zero', label: q.zeroOption }]}
            value={d.zero ? 'zero' : null}
            onSelect={() => setDraft({ ...d, zero: !d.zero, amount: null })}
          />
        )}
      </View>
    );
  }
  if (q.kind === 'amounts' && d.kind === 'amounts') {
    return <AmountRows fields={q.fields} values={d.values} onChange={(values) => setDraft({ ...d, values })} />;
  }
  if (q.kind === 'text' && d.kind === 'text') {
    return (
      <TextField
        label="Your answer"
        placeholder={q.placeholder}
        value={d.text}
        autoFocus
        maxLength={120}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        onChangeText={(text) => setDraft({ ...d, text })}
      />
    );
  }
  if (q.kind === 'toggleAmounts' && d.kind === 'toggleAmounts') {
    return (
      <View style={styles.rows}>
        <ChoiceList
          options={[
            { id: 'yes', label: q.yesLabel },
            { id: 'no', label: q.noLabel },
          ]}
          value={d.has === null ? null : d.has ? 'yes' : 'no'}
          onSelect={(id) => setDraft({ ...d, has: id === 'yes' })}
        />
        {d.has && (
          <Animated.View entering={FadeIn.duration(220)} style={styles.rows}>
            <Text variant="caption" color="textMuted">
              Add amounts if you know them. You can leave any blank.
            </Text>
            <AmountRows fields={q.fields} values={d.values} onChange={(values) => setDraft({ ...d, values })} />
          </Animated.View>
        )}
      </View>
    );
  }
  if (q.kind === 'textAmount' && d.kind === 'textAmount') {
    return (
      <View style={styles.rows}>
        <TextField label="What is it?" placeholder={q.placeholder} value={d.text} autoFocus maxLength={80} onChangeText={(text) => setDraft({ ...d, text })} />
        <Text variant="caption" color="textMuted">
          {q.amountLabel}
        </Text>
        <MoneyInput size="md" value={d.amount} accessibilityLabel={q.amountLabel} onChange={(amount) => setDraft({ ...d, amount })} />
      </View>
    );
  }
  return null;
}

const styles = themed(() => ({
  flex: { flex: 1 },
  list: { gap: space.sm },
  rows: { gap: space.md },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  tick: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.surface, borderColor: colors.surface },
  tickMulti: { backgroundColor: colors.accent, borderColor: colors.accent, borderRadius: 6 },
  moneyLg: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderBottomWidth: 2, paddingBottom: space.xs },
  moneyMd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderWidth: 1.5,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    backgroundColor: colors.surface,
    minHeight: 46,
  },
  currencyLg: { fontFamily: fonts.bodyBold, fontSize: 36, lineHeight: 44 },
  currencyMd: { fontFamily: fonts.bodySemibold, fontSize: 16 },
  moneyTextLg: { fontFamily: fonts.bodyBold, fontSize: 40, lineHeight: 50, letterSpacing: -1, color: colors.text, fontVariant: ['tabular-nums'], paddingVertical: 0 },
  moneyTextMd: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'], paddingVertical: space.sm },
  segment: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: colors.surfaceSunken, borderRadius: radius.pill, padding: 3 },
  segmentItem: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill },
  segmentOn: { backgroundColor: colors.selected },
  segmentText: { fontFamily: fonts.bodyBold },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  amountRowInput: { width: 150 },
}));
