/**
 * Money (Module 6): what came in and went out, budgets, and savings goals.
 * One month at a time for activity and budgets; goals are always "now".
 */
import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Surface, Text } from '@/components/ui';
import { MonthSwitcher } from '@/components/money/inputs';
import { ActivityView } from '@/components/money/ActivityView';
import { BudgetView } from '@/components/money/BudgetView';
import { GoalsView } from '@/components/money/GoalsView';
import { useRemote } from '@/hooks/useRemote';
import { haptics } from '@/lib/haptics';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { colors, gutter, radius, space, themed } from '@/theme';
import { dashboardService } from '@/services/dashboard';
import { currentMonth, moneyService } from '@/services/money';
import { statementsService, type Category } from '@/services/statements';

type Tab = 'activity' | 'budgets' | 'goals';
const TABS: { id: Tab; label: string }[] = [
  { id: 'activity', label: 'Activity' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'goals', label: 'Goals' },
];

export default function Money() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(params.tab && TABS.some((t) => t.id === params.tab) ? params.tab : 'activity');
  const [month, setMonth] = useState(currentMonth());
  const [categories, setCategories] = useState<Category[]>([]);
  const [suggestion, setSuggestion] = useState<{ name: string; target: number | null } | null>(null);

  // A link from the dashboard ("Details", "All goals") can switch the section.
  const [seenTab, setSeenTab] = useState(params.tab);
  if (params.tab !== seenTab) {
    setSeenTab(params.tab);
    if (params.tab && TABS.some((t) => t.id === params.tab)) setTab(params.tab);
  }

  useEffect(() => {
    statementsService.categories().then(setCategories, () => {});
  }, []);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const activity = useRemote(`tx:${month}`, () => moneyService.month(month), tab === 'activity');
  const budget = useRemote(`budget:${month}`, () => moneyService.budget(month), tab === 'budgets');
  const goals = useRemote('goals', () => moneyService.goals(), tab === 'goals');

  // When there are no goals yet, offer the one from onboarding ("New laptop").
  const noGoals = goals.data?.length === 0;
  useEffect(() => {
    if (!noGoals) return;
    let cancelled = false;
    dashboardService.get().then(
      (d) => {
        const p = d.goals.purchase;
        if (!cancelled && p?.what) setSuggestion({ name: p.what, target: p.target });
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [noGoals]);

  const active = tab === 'activity' ? activity : tab === 'budgets' ? budget : goals;
  const earliest = activity.data?.months[0] ?? activity.previous?.months[0];

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
        refreshControl={
          <RefreshControl
            refreshing={active.refreshing}
            onRefresh={() => {
              haptics.tap();
              void active.refresh();
            }}
            tintColor={colors.nemoDeep}
            colors={[colors.nemoDeep]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View style={styles.header}>
          <Text variant="title" style={styles.flex}>
            Money
          </Text>
          {tab !== 'goals' && <MonthSwitcher month={month} onChange={setMonth} min={earliest} max={currentMonth()} />}
        </View>

        <View style={styles.tabsWrap}>
          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((t) => {
              const on = t.id === tab;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    if (on) return;
                    haptics.select();
                    setTab(t.id);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={styles.tab}
                >
                  <Text variant="bodyStrong" color={on ? 'text' : 'textFaint'}>
                    {t.label}
                  </Text>
                  <View style={[styles.underline, on && styles.underlineOn]} />
                </Pressable>
              );
            })}
          </View>
        </View>

        {active.offline && (
          <Animated.View entering={FadeIn}>
            <Surface tone="sunken" style={styles.offline}>
              <Icon name="cloud" size={18} color="estimate" />
              <Text variant="caption" color="textMuted" style={styles.flex}>
                You’re offline{active.data ? '. Showing what I had last.' : '.'}
              </Text>
              <Pressable onPress={active.refresh} hitSlop={8} accessibilityRole="button">
                <Text variant="bodyStrong" color="accent">
                  Retry
                </Text>
              </Pressable>
            </Surface>
          </Animated.View>
        )}

        <View style={styles.body}>
          {active.error && !active.data && !active.offline ? (
            <View style={styles.error}>
              <NemoSays expression="concerned" tone="tip" message={active.error} />
              <Button label="Try again" variant="secondary" loading={active.refreshing} onPress={active.refresh} />
            </View>
          ) : tab === 'activity' ? (
            <ActivityView data={activity.data} categories={catMap} />
          ) : tab === 'budgets' ? (
            <BudgetView data={budget.data} categories={catMap} />
          ) : (
            <GoalsView goals={goals.data} suggestion={suggestion} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  scroll: { paddingBottom: TAB_BAR_CLEARANCE },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.md },
  tabsWrap: { backgroundColor: colors.bg, paddingHorizontal: gutter },
  tabs: { flexDirection: 'row', gap: space.xl, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  tab: { paddingTop: space.sm, gap: space.sm },
  underline: { height: 3, borderRadius: radius.pill, backgroundColor: 'transparent' },
  underlineOn: { backgroundColor: colors.accent },
  offline: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: gutter, marginTop: space.lg },
  body: { paddingHorizontal: gutter, paddingTop: space.xl },
  error: { gap: space.xl, marginTop: space.xl },
}));
