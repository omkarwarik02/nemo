import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Text } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { colors, gutter, radius, space, themed } from '@/theme';
import { displayName, shortDate, type Category, type Transaction, type TransactionChange, type TxType } from '@/services/statements';

type Props = {
  tx: Transaction | null;
  categories: Category[];
  /** How many other rows share this merchant + direction (for "apply to all"). */
  similarCount: number;
  saving: boolean;
  error: string | null;
  onChange: (change: TransactionChange) => void;
  onClose: () => void;
};

/**
 * Fix one transaction: direction, category, or leave it out. Every tap saves
 * straight away; picking a category for a merchant can apply to all its rows,
 * and Nemo remembers it for next time.
 */
export function TransactionSheet({ tx, categories, similarCount, saving, error, onChange, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [applyAll, setApplyAll] = useState(true);
  if (!tx) return null;

  const name = displayName(tx);
  const options = categories.filter((c) => (tx.type === 'credit' ? c.kind === 'income' || c.kind === 'transfer' : c.kind !== 'income'));

  const setType = (type: TxType) => {
    if (type === tx.type || saving) return;
    haptics.select();
    onChange({ type });
  };

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(180)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View entering={SlideInDown.springify().damping(20).stiffness(180)} style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.grabber} />

        <View style={styles.head}>
          <View style={styles.flex}>
            <Text variant="heading" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="caption" color="textMuted">
              {shortDate(tx.date, true)}
              {tx.balance !== null ? ` · balance after ${formatMoney(tx.balance, { decimals: true })}` : ''}
            </Text>
          </View>
          <Text variant="moneyLarge" color={tx.type === 'credit' ? 'positive' : 'text'}>
            {tx.type === 'credit' ? '+' : '−'}
            {formatMoney(tx.amount, { decimals: !Number.isInteger(tx.amount) })}
          </Text>
        </View>
        <Text variant="caption" color="textFaint" numberOfLines={2} style={styles.raw}>
          {tx.description}
        </Text>

        {tx.duplicate && (
          <View style={styles.note}>
            <Text variant="caption" color="textMuted">
              This looks like a transaction you already imported from another statement, so I left it out to avoid counting it twice.
            </Text>
          </View>
        )}

        {/* Direction */}
        <View style={styles.segment}>
          {(['debit', 'credit'] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setType(t)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tx.type === t }}
              style={[styles.segmentItem, tx.type === t && styles.segmentOn]}
            >
              <Text variant="bodyStrong" color={tx.type === t ? 'textOnSelected' : 'textMuted'}>
                {t === 'debit' ? 'Money out' : 'Money in'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.catHead}>
          <Text variant="label" color="textMuted">
            Category
          </Text>
          {saving ? <ActivityIndicator size="small" color={colors.textMuted} /> : error ? null : <View />}
        </View>
        {error && (
          <Text variant="caption" color="negative" style={styles.error}>
            {error}
          </Text>
        )}

        <ScrollView style={styles.cats} contentContainerStyle={styles.catsInner} showsVerticalScrollIndicator={false}>
          {options.map((c) => {
            const on = c.id === tx.category;
            return (
              <Pressable
                key={c.id}
                disabled={saving}
                onPress={() => {
                  if (on) return;
                  haptics.select();
                  onChange({ category: c.id, applyToSimilar: similarCount > 0 && applyAll });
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
        </ScrollView>

        {similarCount > 0 && (
          <Pressable onPress={() => setApplyAll((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: applyAll }} style={styles.applyAll}>
            <View style={[styles.box, applyAll && styles.boxOn]}>{applyAll && <Icon name="check" size={13} color="textOnAccent" strokeWidth={3} />}</View>
            <Text variant="caption" color="textMuted" style={styles.flex}>
              Also change the other {similarCount} from {name}. I’ll remember it for next time.
            </Text>
          </Pressable>
        )}

        <View style={styles.actions}>
          <Pressable
            disabled={saving}
            onPress={() => {
              haptics.tap();
              onChange({ excluded: !tx.excluded });
            }}
            accessibilityRole="button"
            style={styles.exclude}
          >
            <Icon name={tx.excluded ? 'check' : 'trash'} size={17} color={tx.excluded ? 'positive' : 'negative'} />
            <Text variant="bodyStrong" color={tx.excluded ? 'positive' : 'negative'}>
              {tx.excluded ? 'Include it again' : 'Leave this out'}
            </Text>
          </Pressable>
          <Pressable onPress={onClose} accessibilityRole="button" style={styles.done}>
            <Text variant="button" color="textOnInk">
              Done
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: gutter,
    paddingTop: space.sm,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: space.md },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  raw: { marginTop: space.xs },
  note: { marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceSunken },
  segment: { flexDirection: 'row', marginTop: space.lg, backgroundColor: colors.surfaceSunken, borderRadius: radius.pill, padding: 3 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: space.sm + 2, borderRadius: radius.pill },
  segmentOn: { backgroundColor: colors.selected },
  catHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.lg, marginBottom: space.sm, minHeight: 20 },
  error: { marginBottom: space.sm },
  cats: { flexGrow: 0, maxHeight: 230 },
  catsInner: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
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
  chipText: { fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  applyAll: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
  box: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.nemoDeep, borderColor: colors.nemoDeep },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.lg },
  exclude: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.sm },
  done: { backgroundColor: colors.ink, paddingHorizontal: space.xl, paddingVertical: space.md, borderRadius: radius.pill },
}));
