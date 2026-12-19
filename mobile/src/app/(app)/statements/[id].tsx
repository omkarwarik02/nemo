/**
 * Statement review (Module 4): what Nemo found, with real totals, a balance
 * check, the category breakdown and every transaction. Tap any row to fix it.
 * Nothing counts until the user saves.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Nemo, NemoSays, type NemoExpression } from '@/components/nemo';
import { Button, Icon, Skeleton, Surface, Text } from '@/components/ui';
import { CategoryBar, ReconcileBadge } from '@/components/statements/parts';
import { TxRow } from '@/components/statements/TxRow';
import { TransactionSheet } from '@/components/statements/TransactionSheet';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { colors, gutter, radius, space, themed } from '@/theme';
import {
  periodLabel,
  statementsService,
  type Category,
  type StatementPayload,
  type Transaction,
  type TransactionChange,
} from '@/services/statements';

type Filter = 'all' | 'review' | 'in' | 'out' | 'out_of_totals';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function ReviewStatement() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<StatementPayload | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [discardArmed, setDiscardArmed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([statementsService.get(id), statementsService.categories()])
      .then(([payload, cats]) => {
        if (cancelled) return;
        setData(payload);
        setCategories(cats);
        setLoadError(null);
      })
      .catch((e) => !cancelled && setLoadError(e instanceof ApiError ? e.message : 'Something went wrong loading this statement.'));
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  useEffect(() => {
    if (!discardArmed) return;
    const t = setTimeout(() => setDiscardArmed(false), 3500);
    return () => clearTimeout(t);
  }, [discardArmed]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const txs = useMemo(() => data?.transactions ?? [], [data]);
  const selected = txs.find((t) => t.id === selectedId) ?? null;

  const counts = useMemo(
    () => ({
      all: txs.length,
      review: txs.filter((t) => t.needsReview && !t.excluded).length,
      in: txs.filter((t) => t.type === 'credit' && !t.excluded).length,
      out: txs.filter((t) => t.type === 'debit' && !t.excluded).length,
      out_of_totals: txs.filter((t) => t.excluded).length,
    }),
    [txs],
  );

  const sections = useMemo(() => {
    const shown = txs
      .filter((t) =>
        filter === 'review' ? t.needsReview && !t.excluded : filter === 'in' ? t.type === 'credit' && !t.excluded : filter === 'out' ? t.type === 'debit' && !t.excluded : filter === 'out_of_totals' ? t.excluded : true,
      )
      .slice()
      .reverse(); // newest first
    const byMonth = new Map<string, Transaction[]>();
    for (const t of shown) {
      const key = t.date.slice(0, 7);
      byMonth.set(key, [...(byMonth.get(key) ?? []), t]);
    }
    return [...byMonth.entries()].map(([key, rows]) => ({ key, title: `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`, data: rows }));
  }, [txs, filter]);

  const similarCount = selected && selected.merchant !== 'unknown' ? txs.filter((t) => t.id !== selected.id && t.merchant === selected.merchant && t.type === selected.type).length : 0;

  /** Apply instantly, save in the background, roll back if the server says no. */
  const change = useCallback(
    async (c: TransactionChange) => {
      if (!data || !selected) return;
      const before = data;
      const targets = new Set([selected.id]);
      if (c.category && c.applyToSimilar) for (const t of data.transactions) if (t.merchant === selected.merchant && t.type === selected.type) targets.add(t.id);
      setData({
        ...data,
        transactions: data.transactions.map((t) =>
          targets.has(t.id)
            ? { ...t, ...(c.category && { category: c.category, categorySource: 'user' as const }), ...(t.id === selected.id && c.type && { type: c.type }), ...(t.id === selected.id && c.excluded !== undefined && { excluded: c.excluded }), needsReview: false }
            : t,
        ),
      });
      setSaving(true);
      setSheetError(null);
      try {
        const res = await statementsService.update(data.statement.id, selected.id, c);
        const updated = new Map(res.transactions.map((t) => [t.id, t]));
        setData((cur) => (cur ? { ...cur, summary: res.summary, transactions: cur.transactions.map((t) => updated.get(t.id) ?? t) } : cur));
        haptics.success();
      } catch (e) {
        setData(before);
        setSheetError(e instanceof ApiError ? e.message : 'That change didn’t save. Try again.');
        haptics.error();
      } finally {
        setSaving(false);
      }
    },
    [data, selected],
  );

  const confirm = async () => {
    if (!data) return;
    setConfirming(true);
    setConfirmError(null);
    try {
      const res = await statementsService.confirm(data.statement.id);
      setData(res);
      haptics.success();
      setDone(true);
    } catch (e) {
      setConfirmError(e instanceof ApiError ? e.message : 'Couldn’t save just now. Try again.');
      haptics.error();
    } finally {
      setConfirming(false);
    }
  };

  const discard = async () => {
    if (!data) return;
    if (!discardArmed) {
      haptics.warning();
      setDiscardArmed(true);
      return;
    }
    try {
      await statementsService.remove(data.statement.id);
      haptics.tap();
      leave();
    } catch (e) {
      setConfirmError(e instanceof ApiError ? e.message : 'Couldn’t discard it. Try again.');
      setDiscardArmed(false);
    }
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace(flow.home));

  /* ---------- States ---------- */

  if (loadError) {
    return (
      <SafeAreaView style={styles.fill}>
        <View style={styles.center}>
          <NemoSays expression="concerned" message={loadError} size={96} tone="tip" />
          <View style={styles.centerActions}>
            <Button label="Try again" onPress={() => setReloadKey((k) => k + 1)} />
            <Button label="Go back" variant="ghost" size="md" onPress={leave} />
          </View>
        </View>
      </SafeAreaView>
    );
  }
  if (!data) return <ReviewSkeleton />;
  if (done) return <Saved data={data} onDone={leave} />;

  const { statement, summary } = data;
  const reviewing = statement.status === 'review';
  const nothingNew = summary.counts.included === 0;

  const [expression, line]: [NemoExpression, string] = nothingNew
    ? ['concerned', 'Everything in this statement was already imported, so there’s nothing new to add.']
    : !reviewing
      ? ['happy', `These ${summary.counts.included} transactions are saved. You can still fix any of them.`]
      : counts.review > 0
        ? ['thinking', `I found ${summary.counts.total} transactions${statement.period ? ` from ${periodLabel(statement.period)}` : ''}. ${counts.review} need a quick look; they’re marked Check.`]
        : ['happy', `I found ${summary.counts.total} transactions${statement.period ? ` from ${periodLabel(statement.period)}` : ''} and sorted them all. Have a scroll, then save.`];
  const dupNote = summary.counts.duplicates > 0 && !nothingNew ? ` I left out ${summary.counts.duplicates} you’d already imported.` : '';

  const topSpend = summary.byCategory.filter((c) => catMap.get(c.category)?.kind === 'expense').slice(0, 4);
  const spendTotal = summary.byCategory.filter((c) => catMap.get(c.category)?.kind === 'expense').reduce((s, c) => s + c.total, 0);

  const header = (
    <View>
      <View style={styles.topBar}>
        <Pressable onPress={leave} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Icon name="back" />
        </Pressable>
        <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.topTitle}>
          {statement.bank ?? statement.fileName}
        </Text>
        <View style={styles.topSpacer} />
      </View>

      <Animated.View entering={FadeInDown.duration(360)} style={styles.nemo}>
        <NemoSays expression={expression} message={line + dupNote} size={84} tone="tip" />
      </Animated.View>

      {/* Real totals */}
      <Animated.View entering={FadeInDown.delay(60).duration(360)}>
        <Surface tone="ink">
          <View style={styles.cardHead}>
            <Text variant="label" color="textFaint">
              {statement.period ? periodLabel(statement.period) : 'From your statement'}
            </Text>
            <View style={styles.actualTag}>
              <Text variant="label" color="positive" style={styles.actualText}>
                Actual
              </Text>
            </View>
          </View>
          <View style={styles.totals}>
            <Total label="Money in" value={summary.moneyIn} tone="in" />
            <Total label="Money out" value={summary.moneyOut} />
            {summary.saved > 0 && <Total label="Saved & invested" value={summary.saved} />}
          </View>
          <View style={styles.reconcile}>
            <ReconcileBadge statement={statement} onInk />
          </View>
        </Surface>
      </Animated.View>

      {/* Where it went */}
      {topSpend.length > 0 && (
        <Animated.View entering={FadeInDown.delay(120).duration(360)} style={styles.breakdown}>
          <Text variant="subheading">Where it went</Text>
          <View style={styles.barWrap}>
            <CategoryBar summary={summary} categories={catMap} />
          </View>
          {topSpend.map((c) => {
            const cat = catMap.get(c.category);
            return (
              <View key={c.category} style={styles.catRow}>
                <View style={[styles.catDot, { backgroundColor: cat?.color }]} />
                <Text variant="body" style={styles.flex}>
                  {cat?.label ?? c.category}
                </Text>
                <Text variant="caption" color="textFaint" style={styles.pct}>
                  {Math.round((c.total / spendTotal) * 100)}%
                </Text>
                <Text variant="money">{formatMoney(c.total)}</Text>
              </View>
            );
          })}
        </Animated.View>
      )}

      {/* Filters */}
      <View style={styles.filters}>
        {(
          [
            ['all', 'All'],
            ['review', 'Check'],
            ['out', 'Money out'],
            ['in', 'Money in'],
            ['out_of_totals', 'Left out'],
          ] as [Filter, string][]
        )
          .filter(([f]) => f === 'all' || counts[f] > 0)
          .map(([f, label]) => {
            const on = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => {
                  haptics.select();
                  setFilter(f);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.filter, on && styles.filterOn, f === 'review' && !on && styles.filterCheck]}
              >
                <Text variant="caption" color={on ? 'textOnSelected' : f === 'review' ? 'estimate' : 'textMuted'} style={styles.filterText}>
                  {label} {counts[f]}
                </Text>
              </Pressable>
            );
          })}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHead}>
            <Text variant="label" color="textMuted">
              {section.title}
            </Text>
          </View>
        )}
        renderItem={({ item }) => (
          <TxRow
            tx={item}
            category={catMap.get(item.category)}
            onPress={(t) => {
              haptics.tap();
              setSheetError(null);
              setSelectedId(t.id);
            }}
          />
        )}
        ListEmptyComponent={
          <Animated.View entering={FadeIn.duration(240)} style={styles.empty}>
            <Nemo expression="happy" size={72} />
            <Text variant="body" color="textMuted" align="center">
              {filter === 'review' ? 'Nothing left to check. Nice work!' : 'Nothing here.'}
            </Text>
          </Animated.View>
        }
        stickySectionHeadersEnabled
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        initialNumToRender={14}
      />

      <View style={styles.footer}>
        {confirmError && (
          <Text variant="caption" color="negative" align="center">
            {confirmError}
          </Text>
        )}
        {reviewing ? (
          <>
            <Button
              label={nothingNew ? 'Nothing to save' : `Save ${summary.counts.included} transactions`}
              commit
              loading={confirming}
              disabled={nothingNew}
              onPress={confirm}
            />
            <Button label={discardArmed ? 'Tap again to discard' : 'Discard this upload'} variant="ghost" size="md" onPress={discard} />
          </>
        ) : (
          <Button label="Done" onPress={leave} />
        )}
      </View>

      {selected && (
        <TransactionSheet
          key={selected.id}
          tx={selected}
          categories={categories}
          similarCount={similarCount}
          saving={saving}
          error={sheetError}
          onChange={change}
          onClose={() => setSelectedId(null)}
        />
      )}
    </SafeAreaView>
  );
}

function Total({ label, value, tone }: { label: string; value: number; tone?: 'in' }) {
  return (
    <View style={styles.total}>
      <Text variant="caption" color="textFaint">
        {label}
      </Text>
      <Text variant="moneyLarge" style={{ color: tone === 'in' ? '#9FD9A8' : colors.textOnInk }}>
        {tone === 'in' ? '+' : ''}
        {formatMoney(value)}
      </Text>
    </View>
  );
}

/* ---------- Saved ---------- */

function Saved({ data, onDone }: { data: StatementPayload; onDone: () => void }) {
  const { statement, summary } = data;
  return (
    <SafeAreaView style={[styles.fill, styles.saved]} edges={['top', 'bottom']}>
      <View style={styles.savedBody}>
        <Animated.View entering={ZoomIn.springify().damping(14)}>
          <Nemo expression="celebrating" size={170} />
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(150).duration(380)} style={styles.savedText}>
          <Text variant="title" align="center">
            Saved {summary.counts.included} transactions
          </Text>
          <Text variant="bodyLarge" color="textMuted" align="center">
            Your money profile now uses real numbers{statement.period ? ` from ${periodLabel(statement.period)}` : ''}, not just estimates.
          </Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(250).duration(380)} style={styles.savedStats}>
          <Stat label="In" value={formatMoney(summary.moneyIn)} />
          <Stat label="Out" value={formatMoney(summary.moneyOut)} />
          {summary.saved > 0 && <Stat label="Saved" value={formatMoney(summary.saved)} />}
        </Animated.View>
      </View>
      <View style={styles.footer}>
        <Button label="Done" commit onPress={onDone} />
      </View>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <Text variant="money">{value}</Text>
    </View>
  );
}

function ReviewSkeleton() {
  return (
    <SafeAreaView style={styles.fill}>
      <View style={styles.skeleton}>
        <NemoSays expression="thinking" message="Opening your statement…" size={84} tone="tip" />
        <Skeleton height={150} rounded="lg" />
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={styles.skelRow}>
            <Skeleton width={40} height={40} rounded="pill" />
            <View style={styles.flex}>
              <Skeleton height={14} width="60%" />
              <Skeleton height={12} width="35%" style={styles.skelGap} />
            </View>
            <Skeleton width={70} height={16} />
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: gutter, gap: space.xl },
  centerActions: { gap: space.xs },
  list: { paddingHorizontal: gutter, paddingBottom: space.xl },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm },
  topTitle: { flex: 1, textAlign: 'center' },
  topSpacer: { width: 22 },
  nemo: { marginTop: space.lg, marginBottom: space.lg },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actualTag: { backgroundColor: 'rgba(159, 217, 168, 0.16)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.xs },
  actualText: { color: '#9FD9A8' },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl, marginTop: space.md },
  total: { gap: 2 },
  reconcile: { marginTop: space.lg },
  breakdown: { marginTop: space.xl, gap: space.sm },
  barWrap: { marginVertical: space.xs },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 3 },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  pct: { width: 36, textAlign: 'right' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xl, marginBottom: space.sm },
  filter: { paddingHorizontal: space.md, paddingVertical: space.xs + 2, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken },
  filterOn: { backgroundColor: colors.selected },
  filterCheck: { backgroundColor: colors.estimateSoft },
  filterText: { fontWeight: '700' },
  sectionHead: { backgroundColor: colors.bg, paddingTop: space.md, paddingBottom: space.xs },
  empty: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  footer: { paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.sm, gap: space.xs, backgroundColor: colors.bg },
  saved: { justifyContent: 'space-between' },
  savedBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gutter, gap: space.xl },
  savedText: { gap: space.sm },
  savedStats: { flexDirection: 'row', gap: space.xl },
  stat: { alignItems: 'center', gap: 2 },
  skeleton: { flex: 1, paddingHorizontal: gutter, paddingTop: space.xl, gap: space.lg },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  skelGap: { marginTop: 6 },
}));
