import { StyleSheet, View } from 'react-native';
import { Surface, Text } from '@/components/ui';
import { useCountUp } from '@/hooks/useCountUp';
import { formatMoney } from '@/lib/format';
import { colors, fonts, radius, space, themed } from '@/theme';
import { monthName, type MonthSummary } from '@/services/dashboard';

const IN_ON_INK = '#9FD9A8';
const OUT_ON_INK = '#F3A3AF';

type Props =
  | { basis: 'actual'; month: MonthSummary }
  | { basis: 'estimate'; estimates: { incomeMonthly: number | null; spendingMonthly: number | null; leftMonthly: number | null } };

/**
 * The headline: what's left after spending and saving, for the selected month
 * (actual) or a typical month from onboarding answers (estimate). The basis is
 * always labelled.
 */
export function MoneyCard(props: Props) {
  const actual = props.basis === 'actual';
  const left = actual ? props.month.left : props.estimates.leftMonthly;
  const shown = useCountUp(left ?? 0);

  const income = actual ? props.month.income : props.estimates.incomeMonthly;
  const spent = actual ? props.month.spent : props.estimates.spendingMonthly;
  const saved = actual ? props.month.saved : null;
  const negative = (left ?? 0) < 0;

  return (
    <Surface tone="ink" style={styles.card}>
      <View style={styles.head}>
        <Text variant="label" color="textFaint">
          {actual ? `${monthName(props.month.key)}${props.month.partial ? ' so far' : ''}` : 'A typical month'}
        </Text>
        <View style={[styles.tag, actual ? styles.tagActual : styles.tagEstimate]}>
          <Text variant="label" style={{ color: actual ? IN_ON_INK : colors.estimateSoft }}>
            {actual ? 'Actual' : 'Estimate'}
          </Text>
        </View>
      </View>

      <Text variant="caption" color="textFaint" style={styles.caption}>
        Left after spending{actual ? ' & saving' : ''}
      </Text>
      <Text style={[styles.hero, { color: negative ? OUT_ON_INK : colors.textOnInk }]} accessibilityLabel={left === null ? 'Not enough information yet' : `${negative ? 'minus ' : ''}${formatMoney(Math.abs(left))}`}>
        {left === null ? '—' : `${negative ? '−' : ''}${formatMoney(Math.abs(shown), { decimals: false })}`}
      </Text>

      <View style={styles.stats}>
        <Stat label="In" value={income} color={IN_ON_INK} sign="+" />
        <Stat label="Spent" value={spent} />
        {saved !== null && saved > 0 && <Stat label="Saved" value={saved} />}
      </View>
      {!actual && (
        <Text variant="caption" color="textFaint" style={styles.note}>
          From your onboarding answers. Import a statement to see real numbers.
        </Text>
      )}
    </Surface>
  );
}

function Stat({ label, value, color, sign }: { label: string; value: number | null; color?: string; sign?: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" color="textFaint">
        {label}
      </Text>
      <Text variant="money" style={{ color: value === null ? colors.textFaint : (color ?? colors.textOnInk) }}>
        {value === null ? 'Not given' : `${sign ?? ''}${formatMoney(value, { decimals: false })}`}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  card: { paddingVertical: space.xl },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.xs },
  tagActual: { backgroundColor: 'rgba(159, 217, 168, 0.16)' },
  tagEstimate: { backgroundColor: 'rgba(214, 164, 72, 0.22)' },
  caption: { marginTop: space.lg },
  hero: { fontFamily: fonts.bodyBold, fontSize: 50, lineHeight: 58, letterSpacing: -1.8, fontVariant: ['tabular-nums'], marginTop: 2 },
  stats: { flexDirection: 'row', gap: space.xl, marginTop: space.lg, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: '#3A342D' },
  stat: { gap: 2 },
  note: { marginTop: space.md },
}));
