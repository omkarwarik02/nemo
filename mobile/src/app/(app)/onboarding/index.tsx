/**
 * Onboarding hub (Module 3).
 * First visit: a short welcome + "type or talk?". After that: every section with
 * its status, so users can resume, jump to a section, or review at the end.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Nemo, NemoSays } from '@/components/nemo';
import { Button, Icon, Screen, Surface, Text, type IconName } from '@/components/ui';
import { OnboardingError, OnboardingLoading, SectionBar, SyncBadge } from '@/components/onboarding/parts';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { useAuth } from '@/providers/AuthProvider';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { colors, radius, space, themed } from '@/theme';
import type { SectionId } from '@/services/onboarding';

const openQuestions = (params: { start?: string; section?: SectionId; edit?: boolean }) =>
  router.push({ pathname: '/onboarding/questions', params: { ...params, edit: params.edit ? '1' : undefined } });

export default function OnboardingHub() {
  const ob = useOnboarding();
  if (ob.loading) return <OnboardingLoading />;
  if (ob.loadError) return <OnboardingError message={ob.loadError} onRetry={ob.reload} />;
  return Object.keys(ob.answers).length === 0 ? <Welcome /> : <Hub />;
}

/* ---------- First visit ---------- */

function Welcome() {
  const { voiceEnabled, mode, setMode, resumeAt } = useOnboarding();
  const { user } = useAuth();
  const [choice, setChoice] = useState<'type' | 'talk'>(voiceEnabled ? mode : 'type');
  const first = user?.name.split(/\s+/)[0] ?? '';

  return (
    <Screen
      scroll
      footer={
        <View style={styles.footer}>
          <Button
            label="Let's go"
            commit
            onPress={() => {
              setMode(choice);
              openQuestions({ start: resumeAt ?? undefined });
            }}
          />
          <Button label="I'll do this later" variant="ghost" size="md" onPress={() => router.replace(flow.home)} />
        </View>
      }
    >
      <Animated.View entering={FadeInDown.duration(420)} style={styles.welcomeNemo}>
        <Nemo expression="idle" size={150} interactive />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(80).duration(420)}>
        <Text variant="title" align="center">
          {first ? `${first}, let’s get to know your money` : 'Let’s get to know your money'}
        </Text>
        <Text variant="bodyLarge" color="textMuted" align="center" style={styles.welcomeBody}>
          A few quick questions so my advice fits your life, not someone else’s.
        </Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(140).duration(420)} style={styles.facts}>
        <Fact text="6 short sections, about 3 minutes" />
        <Fact text="Rough numbers are fine. Skip anything." />
        <Fact text="Stop any time; I'll remember where you were." />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(200).duration(420)}>
        <Text variant="label" color="textMuted" style={styles.modeLabel}>
          How would you like to answer?
        </Text>
        <View style={styles.modes}>
          <ModeCard icon="keyboard" title="Type" body="Tap and type" selected={choice === 'type'} onPress={() => setChoice('type')} />
          <ModeCard
            icon="mic"
            title="Talk"
            body={voiceEnabled ? 'Just say it' : 'Not available right now'}
            selected={choice === 'talk'}
            disabled={!voiceEnabled}
            onPress={() => setChoice('talk')}
          />
        </View>
      </Animated.View>
    </Screen>
  );
}

function Fact({ text }: { text: string }) {
  return (
    <View style={styles.fact}>
      <View style={styles.factDot}>
        <Icon name="check" size={13} color="nemoDeep" strokeWidth={3} />
      </View>
      <Text variant="body" style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

function ModeCard({ icon, title, body, selected, disabled, onPress }: { icon: IconName; title: string; body: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      style={[styles.mode, selected && styles.modeOn, disabled && styles.modeDisabled]}
    >
      <View style={[styles.modeIcon, selected && styles.modeIconOn]}>
        <Icon name={icon} size={22} color={selected ? 'textOnSelected' : 'text'} />
      </View>
      <Text variant="subheading">{title}</Text>
      <Text variant="caption" color="textMuted">
        {body}
      </Text>
    </Pressable>
  );
}

/* ---------- Returning ---------- */

function Hub() {
  const { sections, progress, resumeAt, sync, firstUnansweredIn } = useOnboarding();
  const doneCount = progress.filter((p) => p.status === 'done').length;
  const allDone = resumeAt === null;
  const nextSection = sections.find((s) => progress.find((p) => p.id === s.id)?.status !== 'done');

  const line = allDone
    ? "That's everything! Have a look over your answers before we finish."
    : doneCount === 0
      ? `Welcome back! Let's pick up with ${nextSection?.title.toLowerCase() ?? 'the next bit'}.`
      : `${doneCount} of ${sections.length} sections done. Shall we keep going?`;

  return (
    <Screen
      scroll
      footer={
        <View style={styles.footer}>
          {allDone ? (
            <Button label="Review my answers" commit onPress={() => router.push(flow.onboardingSummary)} />
          ) : (
            <Button label="Continue" commit onPress={() => openQuestions({ start: resumeAt ?? undefined })} />
          )}
          <Button label="Finish later" variant="ghost" size="md" onPress={() => router.replace(flow.home)} />
        </View>
      }
    >
      <View style={styles.hubHead}>
        <Text variant="label" color="textMuted">
          Your money profile
        </Text>
        <SyncBadge sync={sync} />
      </View>
      <SectionBar sections={sections} progress={progress} />

      <Animated.View entering={FadeInDown.duration(380)} style={styles.hubNemo}>
        <NemoSays expression={allDone ? 'happy' : 'idle'} message={line} size={88} tone="tip" />
      </Animated.View>

      <View style={styles.sectionList}>
        {sections.map((s, i) => {
          const p = progress.find((x) => x.id === s.id)!;
          const done = p.status === 'done';
          return (
            <Animated.View key={s.id} entering={FadeInDown.delay(60 + i * 40).duration(320)}>
              <Pressable
                onPress={() => {
                  haptics.tap();
                  if (done) openQuestions({ section: s.id, edit: true });
                  else openQuestions({ start: firstUnansweredIn(s.id) ?? undefined, section: s.id });
                }}
                accessibilityRole="button"
                accessibilityLabel={`${s.title}, ${done ? 'done, tap to edit' : p.status === 'in_progress' ? `${p.answered} of ${p.total} answered` : 'not started'}`}
              >
                {({ pressed }) => (
                  <Surface tone="flat" style={[styles.sectionRow, pressed && styles.pressed]}>
                    <View style={[styles.sectionNum, done && styles.sectionNumDone]}>
                      {done ? (
                        <Icon name="check" size={16} color="textOnAccent" strokeWidth={3} />
                      ) : (
                        <Text variant="bodyStrong" color="textMuted">
                          {i + 1}
                        </Text>
                      )}
                    </View>
                    <View style={styles.flex}>
                      <Text variant="bodyStrong">{s.title}</Text>
                      <Text variant="caption" color="textMuted">
                        {done ? 'Done · tap to edit' : p.status === 'in_progress' ? `${p.answered} of ${p.total} answered` : 'Not started'}
                      </Text>
                    </View>
                    <Icon name={done ? 'edit' : 'arrow'} size={18} color="textFaint" />
                  </Surface>
                )}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  footer: { gap: space.xs },
  welcomeNemo: { alignItems: 'center', marginTop: space.md, marginBottom: space.md },
  welcomeBody: { marginTop: space.sm },
  facts: { marginTop: space.xl, gap: space.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  factDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.nemoSoft, alignItems: 'center', justifyContent: 'center' },
  modeLabel: { marginTop: space.xxl, marginBottom: space.md },
  modes: { flexDirection: 'row', gap: space.md },
  mode: { flex: 1, gap: space.xs, padding: space.lg, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  modeOn: { borderColor: colors.text },
  modeDisabled: { opacity: 0.5 },
  modeIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surfaceSunken, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  modeIconOn: { backgroundColor: colors.selected },
  hubHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md },
  hubNemo: { marginTop: space.xl, marginBottom: space.lg },
  sectionList: { gap: space.sm },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  sectionNum: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceSunken, alignItems: 'center', justifyContent: 'center' },
  sectionNumDone: { backgroundColor: colors.positive },
  pressed: { opacity: 0.7 },
}));
