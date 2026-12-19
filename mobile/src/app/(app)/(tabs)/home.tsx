/**
 * Dashboard (Module 5). Three states:
 * - new: nothing yet → Nemo invites you to set up or import a statement
 * - estimates: onboarding answers only → a typical month, clearly an estimate
 * - actuals: confirmed transactions → real months, balance, breakdown, insights
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Surface, Text, type IconName } from '@/components/ui';
import { NemoHero } from '@/components/dashboard/NemoHero';
import { MoneyCard } from '@/components/dashboard/MoneyCard';
import { CategoryBars, MonthBars, PaceMeter } from '@/components/dashboard/charts';
import { GoalsCard, InsightList, Tiles } from '@/components/dashboard/cards';
import { TxRow } from '@/components/statements/TxRow';
import { BudgetMeter } from '@/components/money/meters';
import { GoalCard } from '@/components/money/GoalsView';
import { ThemeToggle } from '@/components/settings/ThemeToggle';
import { useDashboard } from '@/hooks/useDashboard';
import { useAuth } from '@/providers/AuthProvider';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { colors, gutter, radius, space, themed } from '@/theme';
import { monthName, type Dashboard } from '@/services/dashboard';
import { statementsService, type Category } from '@/services/statements';

function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${s}`;
}

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Home() {
  const { user } = useAuth();
  const { data, error, offline, refreshing, refresh, savedAt } = useDashboard();
  const [categories, setCategories] = useState<Category[]>([]);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    statementsService.categories().then(setCategories, () => {});
  }, []);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const first = user?.name.split(/\s+/)[0] ?? '';

  const header = (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text variant="caption" color="textMuted">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
        <Text variant="heading" numberOfLines={1}>
          {greeting()}
          {first ? `, ${first}` : ''}
        </Text>
      </View>
      <ThemeToggle />
      <Pressable
        onPress={() => {
          haptics.tap();
          router.navigate(flow.profile);
        }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Your profile"
        style={styles.avatar}
      >
        <Text variant="bodyStrong" color="nemoDeep">
          {first.charAt(0).toUpperCase() || '·'}
        </Text>
      </Pressable>
    </View>
  );

  if (!data) {
    return (
      <SafeAreaView style={styles.fill} edges={['top']}>
        <View style={styles.pad}>
          {header}
          {error ? (
            <View style={styles.center}>
              <NemoSays expression="concerned" message={error} size={96} tone="tip" />
              <Button label="Try again" onPress={refresh} loading={refreshing} />
            </View>
          ) : (
            <DashboardSkeleton />
          )}
        </View>
      </SafeAreaView>
    );
  }

  const months = data.months;
  const latestKey = [...months].reverse().find((m) => m.count > 0)?.key ?? months[months.length - 1]?.key;
  const selectedKey = picked && months.some((m) => m.key === picked) ? picked : latestKey;
  const month = months.find((m) => m.key === selectedKey);
  const others = months.filter((m) => m.key !== selectedKey && !m.partial && m.count > 0);
  const fullUsual = others.length ? others.reduce((s, m) => s + m.spent, 0) / others.length : null;
  // Part-way through the current month, compare with a typical month up to today (pro-rated).
  const now = new Date();
  const isThisMonth = month?.key === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const dayFrac = now.getDate() / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const usual = fullUsual !== null && isThisMonth ? fullUsual * dayFrac : fullUsual;
  const usualLabel = isThisMonth ? `Typical by the ${ordinal(now.getDate())}` : 'Usual';
  // The hero already says the first one; the bar chart already shows the biggest category.
  const alsoNoticed = data.insights.slice(1).filter((i) => !(data.state === 'actuals' && i.id === 'top')).slice(0, 4);

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              haptics.tap();
              void refresh();
            }}
            tintColor={colors.nemoDeep}
            colors={[colors.nemoDeep]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        {header}

        {offline && (
          <Animated.View entering={FadeIn}>
            <Surface tone="sunken" style={styles.offline}>
              <Icon name="cloud" size={18} color="estimate" />
              <Text variant="caption" color="textMuted" style={styles.flex}>
                You’re offline. Showing what I saw
                {savedAt ? ` at ${new Date(savedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ' last time'}.
              </Text>
              <Pressable onPress={refresh} hitSlop={8} accessibilityRole="button">
                <Text variant="bodyStrong" color="accent">
                  Retry
                </Text>
              </Pressable>
            </Surface>
          </Animated.View>
        )}

        {data.state === 'new' ? (
          <NewUser first={first} onboardingStatus={data.onboardingStatus} />
        ) : (
          <>
            <Animated.View entering={FadeInDown.duration(380)} style={styles.hero}>
              <NemoHero
                insights={data.insights}
                fallback={{ expression: 'happy', title: month ? `Here’s ${monthName(month.key)} at a glance.` : 'Here’s your money at a glance.' }}
              />
              <Pressable
                onPress={() => {
                  haptics.tap();
                  router.navigate(flow.nemo);
                }}
                accessibilityRole="button"
                accessibilityLabel="Ask Nemo a question"
                style={({ pressed }) => [styles.ask, pressed && styles.pressed]}
              >
                <Text variant="body" color="textFaint" style={styles.flex}>
                  Ask Nemo anything about your money…
                </Text>
                <View style={styles.askBtn}>
                  <Icon name="arrow" size={16} color="textOnAccent" strokeWidth={2.4} />
                </View>
              </Pressable>
            </Animated.View>

            {data.onboardingStatus !== 'completed' && (
              <Pressable onPress={() => router.push(flow.onboarding)} accessibilityRole="button">
                {({ pressed }) => (
                  <Surface tone="nemo" style={[styles.banner, pressed && styles.pressed]}>
                    <Text variant="bodyStrong" style={styles.flex}>
                      Finish your money profile so my advice fits you.
                    </Text>
                    <Icon name="arrow" size={18} />
                  </Surface>
                )}
              </Pressable>
            )}

            <Animated.View entering={FadeInDown.delay(60).duration(380)}>
              {data.state === 'actuals' && month ? (
                <MoneyCard basis="actual" month={month} />
              ) : data.estimates ? (
                <MoneyCard basis="estimate" estimates={data.estimates} />
              ) : null}
            </Animated.View>

            {data.state === 'estimates' && (
              <Surface tone="nemo" style={styles.cta}>
                <Text variant="bodyStrong">See your real numbers</Text>
                <Text variant="caption" color="textMuted">
                  Import a bank statement and I’ll swap these estimates for what actually happened.
                </Text>
                <Button label="Import a statement" variant="secondary" size="md" fullWidth={false} style={styles.ctaBtn} onPress={() => router.push(flow.statements)} />
              </Surface>
            )}

            {data.state === 'actuals' && months.length > 1 && month && (
              <Section title="Spending by month" note="Tap a month">
                <MonthBars months={months} selected={month.key} onSelect={setPicked} />
                {usual !== null && month.spent > 0 && (
                  <View style={styles.pace}>
                    <PaceMeter spent={month.spent} usual={usual} partial={month.partial} usualLabel={usualLabel} />
                  </View>
                )}
              </Section>
            )}

            {data.budget && (
              <Section title="This month’s budget" action={{ label: 'Details', onPress: () => router.navigate(flow.moneyTab('budgets')) }}>
                <Surface style={styles.budget}>
                  {data.budget.monthly !== null && <BudgetMeter label="Everything" spent={data.budget.spent} limit={data.budget.monthly} daysLeft={data.budget.daysLeft} />}
                  {data.budget.categories.slice(0, data.budget.monthly !== null ? 2 : 3).map((c) => (
                    <BudgetMeter key={c.category} compact label={catMap.get(c.category)?.label ?? c.category} swatch={catMap.get(c.category)?.color} spent={c.spent} limit={c.limit} />
                  ))}
                </Surface>
              </Section>
            )}

            <View style={styles.tilesWrap}>
              <Tiles balance={data.balance} savings={data.savings} />
            </View>

            {data.state === 'actuals' && month && month.byCategory.length > 0 && (
              <Section title="Where it went" note={monthName(month.key)}>
                <CategoryBars rows={month.byCategory} categories={catMap} />
              </Section>
            )}

            {alsoNoticed.length > 0 && (
              <Section title="Nemo also noticed">
                <InsightList insights={alsoNoticed} />
              </Section>
            )}

            {data.savingsGoals.length > 0 ? (
              <Section title="Your goals" action={{ label: 'All goals', onPress: () => router.navigate(flow.moneyTab('goals')) }}>
                <View style={styles.goalList}>
                  {data.savingsGoals.map((g) => (
                    <GoalCard key={g.id} goal={g} compact />
                  ))}
                </View>
              </Section>
            ) : (
              (data.goals.items.length > 0 || data.goals.purchase) && (
                <Section title="Your goals">
                  <GoalsCard goals={data.goals} />
                  <Button
                    label={data.goals.purchase ? `Track “${data.goals.purchase.what}” as a goal` : 'Create a savings goal'}
                    variant="secondary"
                    size="md"
                    style={styles.goalCta}
                    onPress={() =>
                      router.push(
                        data.goals.purchase
                          ? flow.newGoalFor(data.goals.purchase.what, data.goals.purchase.target)
                          : flow.newGoal,
                      )
                    }
                  />
                </Section>
              )
            )}

            {data.recent.length > 0 && (
              <Section title="Recent" action={{ label: 'See all', onPress: () => router.navigate(flow.money) }}>
                <View>
                  {data.recent.map((t) => (
                    <TxRow key={t.id} tx={t} category={catMap.get(t.category)} onPress={(tx) => router.push(flow.editTransaction(tx.id))} />
                  ))}
                </View>
              </Section>
            )}

            <Section title="Shortcuts">
              <View style={styles.actions}>
                <Action icon="upload" label="Import a statement" onPress={() => router.push(flow.statements)} />
                <Action icon="pie" label={data.budget ? 'Edit budget' : 'Set a budget'} onPress={() => router.push(flow.budget)} />
              </View>
              <View style={[styles.actions, styles.actionsGap]}>
                <Action icon="target" label="New goal" onPress={() => router.push(flow.newGoal)} />
                <Action icon="edit" label="Money profile" onPress={() => router.push(data.onboardingStatus === 'completed' ? flow.onboardingSummary : flow.onboarding)} />
              </View>
            </Section>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, note, action, children }: { title: string; note?: string; action?: { label: string; onPress: () => void }; children: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(360)} style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="subheading" style={styles.flex}>
          {title}
        </Text>
        {note && (
          <Text variant="caption" color="textFaint">
            {note}
          </Text>
        )}
        {action && (
          <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button">
            <Text variant="bodyStrong" color="accent">
              {action.label}
            </Text>
          </Pressable>
        )}
      </View>
      {children}
    </Animated.View>
  );
}

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <View style={styles.actionIcon}>
        <Icon name={icon} size={20} color="nemoDeep" />
      </View>
      <Text variant="bodyStrong">{label}</Text>
    </Pressable>
  );
}

function NewUser({ first, onboardingStatus }: { first: string; onboardingStatus: Dashboard['onboardingStatus'] }) {
  return (
    <Animated.View entering={FadeInDown.duration(420)} style={styles.newUser}>
      <NemoHero
        insights={[]}
        fallback={{
          expression: 'happy',
          title: first ? `Hi ${first}! Let’s build your money picture.` : 'Let’s build your money picture.',
          body: 'Answer a few quick questions, import a bank statement, or both. Your dashboard fills in as we go.',
        }}
      />
      <View style={styles.newActions}>
        <Button label={onboardingStatus === 'in_progress' ? 'Continue my money profile' : 'Set up my money profile'} commit onPress={() => router.push(flow.onboarding)} />
        <Button label="Import a bank statement" variant="secondary" onPress={() => router.push(flow.statements)} />
      </View>
    </Animated.View>
  );
}

function DashboardSkeleton() {
  return (
    <View style={styles.skeleton}>
      <View style={styles.skelHero}>
        <Skeleton width={96} height={96} rounded="pill" />
        <View style={styles.flex}>
          <Skeleton height={16} width="80%" />
          <Skeleton height={12} width="60%" style={styles.skelGap} />
        </View>
      </View>
      <Skeleton height={200} rounded="lg" />
      <Skeleton height={130} rounded="lg" />
      <View style={styles.skelRow}>
        <Skeleton height={96} rounded="lg" style={styles.flex} />
        <Skeleton height={96} rounded="lg" style={styles.flex} />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  pad: { flex: 1, paddingHorizontal: gutter },
  scroll: { paddingHorizontal: gutter, paddingBottom: TAB_BAR_CLEARANCE },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md, paddingBottom: space.lg },
  avatar: { width: 42, height: 42, borderRadius: radius.pill, backgroundColor: colors.nemoSoft, alignItems: 'center', justifyContent: 'center' },
  offline: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, marginBottom: space.lg },
  hero: { marginBottom: space.xl, gap: space.lg },
  ask: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: 6, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  askBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg },
  pressed: { opacity: 0.75 },
  cta: { marginTop: space.lg, gap: space.xs },
  ctaBtn: { marginTop: space.sm, alignSelf: 'flex-start' },
  section: { marginTop: space.xxl },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg },
  pace: { marginTop: space.xl },
  tilesWrap: { marginTop: space.xl },
  actions: { flexDirection: 'row', gap: space.md },
  actionsGap: { marginTop: space.md },
  budget: { gap: space.xl },
  goalList: { gap: space.md },
  goalCta: { marginTop: space.md },
  action: { flex: 1, gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  actionIcon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.nemoSoft, alignItems: 'center', justifyContent: 'center' },
  newUser: { marginTop: space.lg, gap: space.xxl },
  newActions: { gap: space.sm },
  center: { flex: 1, justifyContent: 'center', gap: space.xl },
  skeleton: { gap: space.lg },
  skelHero: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  skelRow: { flexDirection: 'row', gap: space.md },
  skelGap: { marginTop: 8 },
}));
