/**
 * Design-system playground (Module 0). Not part of the shipped flow:
 * remove or hide before the final build.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Nemo, NemoSays, type NemoExpression } from '@/components/nemo';
import { Button, Money, Screen, Skeleton, SkeletonRow, Surface, Text } from '@/components/ui';
import { categoryColors, colors, radius, space, themed } from '@/theme';
import { router } from 'expo-router';
import { haptics } from '@/lib/haptics';
import { storage } from '@/lib/storage';

const EXPRESSIONS: NemoExpression[] = ['idle', 'happy', 'thinking', 'celebrating', 'concerned'];

const LINES: Record<NemoExpression, string> = {
  idle: "Hi, I'm Nemo. I'll help you make sense of your money.",
  happy: 'Nice! You stayed under your grocery budget this week.',
  thinking: 'Reading your statement… give me a second.',
  celebrating: 'Goal reached! Your emergency fund is complete.',
  concerned: "Heads up: shopping is close to this month's limit.",
};

export default function DevScreen() {
  const [expr, setExpr] = useState<NemoExpression>('idle');
  const [loading, setLoading] = useState(false);

  return (
    <Screen scroll>
      <Text variant="label" color="accent">
        Module 0 · Design system
      </Text>
      <Text variant="hero" style={styles.gapSm}>
        Meet Nemo.
      </Text>
      <Text variant="bodyLarge" color="textMuted">
        Tap an expression, or tap Nemo himself.
      </Text>

      <View style={styles.stage}>
        <Nemo expression={expr} size={190} interactive />
      </View>

      <View style={styles.chips}>
        {EXPRESSIONS.map((e) => {
          const active = e === expr;
          return (
            <Pressable
              key={e}
              onPress={() => {
                haptics.select();
                setExpr(e);
                if (e === 'celebrating') haptics.success();
                if (e === 'concerned') haptics.warning();
              }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text variant="caption" color={active ? 'textOnSelected' : 'text'}>
                {e}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Section title="Nemo speaks">
        <NemoSays expression={expr} message={LINES[expr]} />
        <View style={styles.gapMd} />
        <NemoSays typing />
      </Section>

      <Section title="Type">
        <Text variant="title">Where did my money go?</Text>
        <Text variant="heading">Monthly overview</Text>
        <Text variant="subheading">Groceries · 12 transactions</Text>
        <Text variant="body" color="textMuted">
          Body copy is Manrope. Clean, readable and calm, so the numbers and Nemo get the attention.
        </Text>
      </Section>

      <Section title="Money">
        <Surface tone="ink">
          <Text variant="label" color="textFaint">
            Available this month
          </Text>
          <Text variant="moneyHero" color="textOnInk" style={styles.gapSm}>
            ₹24,860
          </Text>
          <Text variant="caption" color="textFaint">
            Sample figure for the design preview
          </Text>
        </Surface>
        <Surface tone="flat" style={styles.gapMd}>
          <Row label="Salary" amount={85000} />
          <Row label="Rent" amount={-22000} />
          <Row label="Swiggy" amount={-486.5} />
          <View style={styles.rowLine}>
            <Text variant="bodyStrong">Est. electricity</Text>
            <Money amount={1800} estimate />
          </View>
        </Surface>
      </Section>

      <Section title="Buttons">
        <View style={styles.stack}>
          <Button
            label={loading ? 'Saving' : 'Save budget'}
            commit
            loading={loading}
            onPress={() => {
              setLoading(true);
              setTimeout(() => {
                setLoading(false);
                haptics.success();
              }, 1400);
            }}
          />
          <Button label="Ask Nemo" variant="ink" />
          <Button label="Upload statement" variant="secondary" />
          <Button label="Skip for now" variant="ghost" />
          <Button label="Disabled" disabled />
          <Button
            label="Replay splash + intro"
            variant="secondary"
            onPress={async () => {
              await storage.resetIntro();
              router.replace('/');
            }}
          />
        </View>
      </Section>

      <Section title="Surfaces">
        <View style={styles.stack}>
          <Surface tone="raised">
            <Text variant="bodyStrong">Raised: key content</Text>
          </Surface>
          <Surface tone="sunken">
            <Text variant="bodyStrong">Sunken: inputs, grouped settings</Text>
          </Surface>
          <Surface tone="accent">
            <Text variant="bodyStrong">Accent: calls to action</Text>
          </Surface>
          <Surface tone="nemo">
            <Text variant="bodyStrong">{"Nemo: Nemo's tips and insights"}</Text>
          </Surface>
        </View>
      </Section>

      <Section title="Loading">
        <Surface tone="flat">
          <Skeleton width="40%" height={12} />
          <Skeleton width="70%" height={32} style={styles.gapSm} />
          <View style={styles.gapMd} />
          <SkeletonRow />
          <SkeletonRow />
        </Surface>
      </Section>

      <Section title="Category colours">
        <View style={styles.swatches}>
          {categoryColors.map((c) => (
            <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
          ))}
        </View>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" color="textMuted" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Row({ label, amount }: { label: string; amount: number }) {
  return (
    <View style={styles.rowLine}>
      <Text variant="bodyStrong">{label}</Text>
      <Money amount={amount} tone="flow" />
    </View>
  );
}

const styles = themed(() => ({
  gapSm: { marginTop: space.sm },
  gapMd: { marginTop: space.md },
  stage: { alignItems: 'center', paddingVertical: space.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
  chip: {
    paddingHorizontal: space.md + 2,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.selected, borderColor: colors.selected },
  section: { marginTop: space.xxxl, gap: space.sm },
  sectionTitle: { marginBottom: space.xs },
  stack: { gap: space.md },
  rowLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.sm },
  swatches: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  swatch: { width: 36, height: 36, borderRadius: radius.sm },
}));
