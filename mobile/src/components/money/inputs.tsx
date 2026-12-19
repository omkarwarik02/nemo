import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { Icon, Text } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, space, themed } from '@/theme';
import { monthName } from '@/services/dashboard';
import { shiftMonth, todayIso } from '@/services/money';
import type { Category } from '@/services/statements';

/* ---------- Amount ---------- */

/** "12,345.5" ↔ 12345.5. Keeps what the user is typing (a trailing "." or "0") intact. */
function cleanAmountText(t: string) {
  let s = t.replace(/[^\d.]/g, '');
  const dot = s.indexOf('.');
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
  s = s.replace(/^0+(?=\d)/, '');
  if (s.split('.')[0].length > 9) return null;
  return s;
}
function groupText(s: string) {
  const [whole, frac] = s.split('.');
  const grouped = whole ? Number(whole).toLocaleString('en-IN') : '';
  return frac !== undefined ? `${grouped || '0'}.${frac}` : grouped;
}
export const amountFromText = (s: string) => (s && s !== '.' ? Number(s) : null);
export const textFromAmount = (n: number | null | undefined) => (n ? String(n) : '');

/** The big, centred amount at the top of a form. Rupees and paise. */
export function AmountInput({ value, onChange, tone, autoFocus, error }: { value: string; onChange: (raw: string) => void; tone: 'in' | 'out'; autoFocus?: boolean; error?: string }) {
  return (
    <View style={styles.amountWrap}>
      <View style={styles.amountRow}>
        <Text style={[styles.amountSign, { color: tone === 'in' ? colors.positive : colors.textMuted }]}>{tone === 'in' ? '+₹' : '₹'}</Text>
        <TextInput
          value={groupText(value)}
          onChangeText={(t) => {
            const next = cleanAmountText(t);
            if (next !== null) onChange(next);
          }}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          autoFocus={autoFocus}
          accessibilityLabel="Amount in rupees"
          maxFontSizeMultiplier={1.2}
          style={[styles.amountText, { color: tone === 'in' ? colors.positive : colors.text }]}
        />
      </View>
      {error ? (
        <Animated.View entering={FadeIn.duration(160)}>
          <Text variant="caption" color="negative" style={styles.center} accessibilityLiveRegion="polite">
            {error}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

/* ---------- Segmented (money in / out etc.) ---------- */

export function Segment<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => {
              if (on) return;
              haptics.select();
              onChange(o.id);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.segmentItem, on && styles.segmentOn]}
          >
            <Text variant="bodyStrong" color={on ? 'textOnSelected' : 'textMuted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Category chips ---------- */

export function CategoryChips({ categories, value, onChange, error }: { categories: Category[]; value: string | null; onChange: (id: string) => void; error?: string }) {
  return (
    <View>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {categories.map((c) => {
          const on = c.id === value;
          return (
            <Pressable
              key={c.id}
              onPress={() => {
                haptics.select();
                onChange(c.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.chip, on && { backgroundColor: c.color, borderColor: c.color }]}
            >
              {!on && <View style={[styles.dot, { backgroundColor: c.color }]} />}
              <Text variant="caption" color={on ? 'textOnAccent' : 'text'} style={styles.chipText}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text variant="caption" color="negative" style={styles.below}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/* ---------- Date ---------- */

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Quick picks (Today / Yesterday) plus a small calendar that folds open.
 * `max` blocks future dates for transactions; `min` blocks past ones for goals.
 */
export function DateField({ value, onChange, min, max, label = 'Date' }: { value: string; onChange: (iso: string) => void; min?: string; max?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(value.slice(0, 7));
  const today = todayIso();
  const pretty = new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  const first = new Date(Number(view.slice(0, 4)), Number(view.slice(5, 7)) - 1, 1);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${view}-${String(i + 1).padStart(2, '0')}`)];
  const allowed = (iso: string) => (!max || iso <= max) && (!min || iso >= min);
  const canPrev = !min || shiftMonth(view, -1) >= min.slice(0, 7);
  const canNext = !max || shiftMonth(view, 1) <= max.slice(0, 7);

  return (
    <Animated.View layout={LinearTransition.duration(220)} style={styles.dateBox}>
      <Pressable
        onPress={() => {
          haptics.tap();
          setView(value.slice(0, 7));
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${pretty}. ${open ? 'Close calendar' : 'Change'}`}
        style={styles.dateHead}
      >
        <Icon name="calendar" size={20} color="textMuted" />
        <View style={styles.flex}>
          <Text variant="caption" color="textMuted">
            {label}
          </Text>
          <Text variant="bodyStrong">{max === today && value === today ? `Today · ${pretty}` : pretty}</Text>
        </View>
        <Text variant="bodyStrong" color="accent">
          {open ? 'Done' : 'Change'}
        </Text>
      </Pressable>

      {open && (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={styles.calendar}>
          <View style={styles.calHead}>
            <Pressable disabled={!canPrev} onPress={() => setView(shiftMonth(view, -1))} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous month" style={!canPrev && styles.faded}>
              <Icon name="chevronLeft" size={20} />
            </Pressable>
            <Text variant="bodyStrong">
              {monthName(view)} {view.slice(0, 4)}
            </Text>
            <Pressable disabled={!canNext} onPress={() => setView(shiftMonth(view, 1))} hitSlop={10} accessibilityRole="button" accessibilityLabel="Next month" style={!canNext && styles.faded}>
              <Icon name="chevronRight" size={20} />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {WEEK.map((w, i) => (
              <Text key={`w${i}`} variant="caption" color="textFaint" style={styles.weekText}>
                {w}
              </Text>
            ))}
            {cells.map((iso, i) =>
              iso ? (
                <Pressable
                  key={iso}
                  disabled={!allowed(iso)}
                  onPress={() => {
                    haptics.select();
                    onChange(iso);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: iso === value, disabled: !allowed(iso) }}
                  accessibilityLabel={new Date(`${iso}T00:00:00`).toDateString()}
                  style={[styles.cell, iso === value && styles.cellOn, iso === today && iso !== value && styles.cellToday]}
                >
                  <Text variant="caption" color={iso === value ? 'textOnSelected' : allowed(iso) ? 'text' : 'textFaint'} style={styles.cellText}>
                    {Number(iso.slice(8))}
                  </Text>
                </Pressable>
              ) : (
                <View key={`e${i}`} style={styles.cell} />
              ),
            )}
          </View>
        </Animated.View>
      )}
    </Animated.View>
  );
}

/* ---------- Month switcher ---------- */

export function MonthSwitcher({ month, onChange, min, max }: { month: string; onChange: (m: string) => void; min?: string; max: string }) {
  const canPrev = !min || month > min;
  const canNext = month < max;
  const label = `${monthName(month)}${month.slice(0, 4) !== max.slice(0, 4) ? ` ${month.slice(0, 4)}` : ''}`;
  const go = (n: number) => {
    haptics.select();
    onChange(shiftMonth(month, n));
  };
  return (
    <View style={styles.switcher}>
      <Pressable disabled={!canPrev} onPress={() => go(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous month" style={[styles.switchBtn, !canPrev && styles.faded]}>
        <Icon name="chevronLeft" size={20} />
      </Pressable>
      <Animated.View key={month} entering={FadeIn.duration(200)} style={styles.switchLabel}>
        <Text variant="heading">{label}</Text>
      </Animated.View>
      <Pressable disabled={!canNext} onPress={() => go(1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Next month" style={[styles.switchBtn, !canNext && styles.faded]}>
        <Icon name="chevronRight" size={20} />
      </Pressable>
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  faded: { opacity: 0.3 },
  below: { marginTop: space.sm },
  amountWrap: { alignItems: 'center', gap: space.xs, paddingVertical: space.lg },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  amountSign: { fontFamily: fonts.display, fontSize: 34, lineHeight: 60, marginRight: 4 },
  amountText: { fontFamily: fonts.displayHeavy, fontSize: 52, lineHeight: 62, minWidth: 40, padding: 0, fontVariant: ['tabular-nums'], letterSpacing: -1.5 },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceSunken, borderRadius: radius.pill, padding: 3 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: space.sm + 2, borderRadius: radius.pill },
  segmentOn: { backgroundColor: colors.selected },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipText: { fontFamily: fonts.bodySemibold },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dateBox: { borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' },
  dateHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  calendar: { paddingHorizontal: space.md, paddingBottom: space.md },
  calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.sm, paddingVertical: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1.15, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  cellOn: { backgroundColor: colors.selected },
  cellToday: { borderWidth: 1.5, borderColor: colors.accent },
  weekText: { width: `${100 / 7}%`, textAlign: 'center', paddingBottom: space.xs },
  cellText: { textAlign: 'center' },
  switcher: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  switchBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  switchLabel: { minWidth: 120, alignItems: 'center' },
}));
