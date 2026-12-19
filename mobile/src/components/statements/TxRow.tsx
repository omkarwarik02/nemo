import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { colors, radius, space, themed } from '@/theme';
import { displayName, type Category, type Transaction } from '@/services/statements';
import { MerchantAvatar } from './parts';

type Props = { tx: Transaction; category: Category | undefined; onPress: (tx: Transaction) => void };

/** One transaction: who, which category, how much. Flags what needs a glance. */
export const TxRow = memo(function TxRow({ tx, category, onPress }: Props) {
  const name = displayName(tx);
  const credit = tx.type === 'credit';
  const amount = formatMoney(tx.amount, { decimals: !Number.isInteger(tx.amount) });
  const flag = tx.duplicate ? 'Already imported' : tx.excluded ? 'Left out' : tx.needsReview ? 'Check' : null;

  return (
    <Pressable
      onPress={() => onPress(tx)}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${category?.label ?? tx.category}, ${credit ? 'money in' : 'money out'} ${amount}${flag ? `, ${flag}` : ''}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <MerchantAvatar name={name} color={category?.color ?? colors.textFaint} faded={tx.excluded} />
      <View style={styles.middle}>
        <Text variant="bodyStrong" numberOfLines={1} color={tx.excluded ? 'textFaint' : 'text'}>
          {name}
        </Text>
        <View style={styles.meta}>
          <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
            {category?.label ?? tx.category}
          </Text>
          {flag && (
            <View style={[styles.flag, tx.needsReview && !tx.excluded ? styles.flagCheck : styles.flagMuted]}>
              <Text variant="caption" color={tx.needsReview && !tx.excluded ? 'estimate' : 'textMuted'} style={styles.flagText}>
                {flag}
              </Text>
            </View>
          )}
        </View>
      </View>
      <Text
        variant="money"
        color={tx.excluded ? 'textFaint' : credit ? 'positive' : 'text'}
        style={tx.excluded && styles.struck}
      >
        {credit ? '+' : '−'}
        {amount}
      </Text>
    </Pressable>
  );
});

const styles = themed(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.surfaceSunken },
  middle: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  shrink: { flexShrink: 1 },
  flag: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.xs },
  flagCheck: { backgroundColor: colors.estimateSoft },
  flagMuted: { backgroundColor: colors.surfaceSunken },
  flagText: { fontSize: 11, lineHeight: 15 },
  struck: { textDecorationLine: 'line-through' },
}));
