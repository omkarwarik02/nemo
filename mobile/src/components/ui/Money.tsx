import { View } from 'react-native';
import { colors, radius, space, type TypeVariant, themed } from '@/theme';
import { formatMoney, type FormatMoneyOptions } from '@/lib/format';
import { Text } from './Text';

export type MoneyProps = FormatMoneyOptions & {
  amount: number;
  variant?: Extract<TypeVariant, 'moneyHero' | 'moneyLarge' | 'money' | 'moneySmall'>;
  /**
   * How to colour the number:
   * - neutral: ink (balances, totals)
   * - flow: green when positive, red when negative (income/expense rows)
   */
  tone?: 'neutral' | 'flow' | 'positive' | 'negative';
  /** Numbers that aren't from real transactions must say so. */
  estimate?: boolean;
};

/**
 * Every money figure in the app goes through here: tabular digits,
 * a consistent sign, colour by meaning, and an "Estimate" tag when needed.
 */
export function Money({ amount, variant = 'money', tone = 'neutral', estimate = false, ...format }: MoneyProps) {
  const color =
    tone === 'positive' || (tone === 'flow' && amount > 0)
      ? 'positive'
      : tone === 'negative' || (tone === 'flow' && amount < 0)
        ? 'negative'
        : 'text';

  const text = formatMoney(amount, { signed: tone === 'flow', ...format });

  return (
    <View style={styles.row} accessible accessibilityLabel={`${estimate ? 'Estimated ' : ''}${text}`}>
      <Text variant={variant} color={estimate ? 'textMuted' : color}>
        {estimate ? '≈ ' : ''}
        {text}
      </Text>
      {estimate && <EstimateTag />}
    </View>
  );
}

export function EstimateTag() {
  return (
    <View style={styles.tag}>
      <Text variant="label" color="estimate" style={styles.tagText}>
        Estimate
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  tag: {
    backgroundColor: colors.estimateSoft,
    borderRadius: radius.xs,
    paddingHorizontal: space.xs + 2,
    paddingVertical: 2,
  },
  tagText: { fontSize: 9, letterSpacing: 0.8 },
}));
