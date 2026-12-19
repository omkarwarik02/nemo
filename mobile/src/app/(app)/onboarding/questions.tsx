/**
 * The conversation (Module 3): one question per screen.
 *
 * Params: start (question id), section (limit to one section), edit=1 (editing
 * a finished section; returns when done). Answers save as you go; crossing into
 * a new section shows a short celebration with the option to take a break.
 */
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, SlideInLeft, SlideInRight } from 'react-native-reanimated';
import * as Speech from 'expo-speech';
import { Nemo, type NemoExpression } from '@/components/nemo';
import { Button, Icon, Text } from '@/components/ui';
import { QuestionInput } from '@/components/onboarding/inputs';
import { VoiceButton } from '@/components/onboarding/VoiceButton';
import { OnboardingError, OnboardingLoading, SectionBar, SyncBadge } from '@/components/onboarding/parts';
import { answerText, draftFrom, toAnswer, type Draft } from '@/components/onboarding/draft';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { useVoiceAnswer } from '@/hooks/useVoiceAnswer';
import { isApplicable, pruneAnswers, type Question, type SectionId } from '@/services/onboarding';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { colors, gutter, radius, space, themed } from '@/theme';

export default function QuestionsScreen() {
  const params = useLocalSearchParams<{ start?: string; section?: SectionId; edit?: string }>();
  const ob = useOnboarding();
  const editing = params.edit === '1';
  const onlySection = params.section;

  const sequenceFor = (answers: Record<string, unknown>) =>
    ob.questions.filter((q) => isApplicable(q, answers) && (!editing || !onlySection || q.section === onlySection));

  const sequence = sequenceFor(ob.answers);
  // null = "where the params say to start" (works even if data arrives after mount).
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [finishedSection, setFinishedSection] = useState<SectionId | null>(null);

  if (ob.loading) return <OnboardingLoading />;
  if (ob.loadError) return <OnboardingError message={ob.loadError} onRetry={ob.reload} />;

  const startId =
    (params.start && sequence.some((q) => q.id === params.start) ? params.start : undefined) ??
    (onlySection ? sequence.find((q) => q.section === onlySection)?.id : undefined) ??
    sequence[0]?.id;
  const index = sequence.findIndex((q) => q.id === (currentId ?? startId));
  const question = index >= 0 ? sequence[index] : undefined;

  if (!question) return <OnboardingError message="I couldn’t find that question. Let’s head back." actionLabel="Back to sections" onRetry={() => router.replace(flow.onboarding)} />;

  if (finishedSection) {
    return (
      <SectionDone
        sectionId={finishedSection}
        onNext={() => setFinishedSection(null)}
        onBreak={() => router.replace(flow.onboarding)}
      />
    );
  }

  const go = (id: string, dir: 'forward' | 'back') => {
    setDirection(dir);
    setCurrentId(id);
    ob.setCursor(id);
  };

  /** Save (or skip) and move on, working out the next question from the new answers. */
  const commit = (value: unknown) => {
    ob.answer(question.id, value);
    const nextAnswers = pruneAnswers(ob.questions, { ...ob.answers, [question.id]: value });
    const seq = sequenceFor(nextAnswers);
    const at = seq.findIndex((q) => q.id === question.id);
    // Editing walks through every question in the section; otherwise jump to the next gap.
    const next = editing ? seq[at + 1] : seq.slice(at + 1).find((q) => !(q.id in nextAnswers));

    if (!next) {
      haptics.success();
      ob.setCursor(null);
      if (editing) router.back();
      else router.replace(flow.onboardingSummary);
      return;
    }
    if (!editing && next.section !== question.section) {
      setFinishedSection(question.section);
      setDirection('forward');
      setCurrentId(next.id);
      ob.setCursor(next.id);
      return;
    }
    go(next.id, 'forward');
  };

  const back = () => {
    haptics.tap();
    if (index > 0) go(sequence[index - 1].id, 'back');
    else router.back();
  };

  return <QuestionView key={question.id} question={question} direction={direction} isFirstInSection={index === 0 || sequence[index - 1]?.section !== question.section} onCommit={commit} onBack={back} />;
}

/* ---------- One question ---------- */

function QuestionView({
  question: q,
  direction,
  isFirstInSection,
  onCommit,
  onBack,
}: {
  question: Question;
  direction: 'forward' | 'back';
  isFirstInSection: boolean;
  onCommit: (value: unknown) => void;
  onBack: () => void;
}) {
  const ob = useOnboarding();
  const section = ob.sections.find((s) => s.id === q.section)!;
  const sectionQs = ob.questions.filter((x) => x.section === q.section && isApplicable(x, ob.answers));
  const position = sectionQs.findIndex((x) => x.id === q.id) + 1;

  const [draft, setDraft] = useState<Draft>(() => draftFrom(q, ob.answers[q.id]));
  const [heard, setHeard] = useState<unknown>(undefined);
  const talk = ob.mode === 'talk' && ob.voiceEnabled;
  const advancing = useRef(false);

  const voice = useVoiceAnswer(q.id, (value) => {
    setDraft(draftFrom(q, value));
    setHeard(value);
  });

  // Nemo reads the question aloud in talk mode.
  useEffect(() => {
    if (!talk) return;
    const text = [isFirstInSection ? section.intro : null, q.prompt, q.help].filter(Boolean).join(' ');
    Speech.speak(text, { language: 'en-IN', pitch: 1.08, rate: 1.0 });
    return () => {
      void Speech.stop();
    };
  }, [talk, q.id, q.prompt, q.help, isFirstInSection, section.intro]);

  const value = toAnswer(q, draft);
  const complete = value !== undefined;

  const submit = () => {
    if (!complete || advancing.current) return;
    advancing.current = true;
    haptics.press();
    onCommit(value);
  };

  // Typing mode: a single-choice tap answers and moves on (after a beat to see the tick).
  const onChoose = (d: Draft) => {
    if (talk || advancing.current) return;
    advancing.current = true;
    setTimeout(() => onCommit(toAnswer(q, d)), 260);
  };

  const skip = () => {
    if (advancing.current) return;
    advancing.current = true;
    haptics.tap();
    onCommit(null);
  };

  // What Nemo says / how he looks right now.
  const [expression, line]: [NemoExpression, string | null] =
    voice.status === 'recording'
      ? ['idle', "I'm listening…"]
      : voice.status === 'processing'
        ? ['thinking', 'Let me make sense of that…']
        : voice.status === 'heard' && heard !== undefined
          ? ['idle', `Got it: ${answerText(q, heard)}. Look right?`]
          : voice.status === 'unclear' || voice.status === 'error'
            ? ['concerned', voice.message]
            : ['idle', null];

  const showContinue = q.kind !== 'choice' || talk || ob.answers[q.id] !== undefined;
  const entering = direction === 'forward' ? SlideInRight.duration(280) : SlideInLeft.duration(280);

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
      {/* Header: back · section progress · type/talk toggle */}
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={styles.iconBtn}>
          <Icon name="back" />
        </Pressable>
        <View style={styles.headerMid}>
          <Text variant="caption" color="textMuted" align="center">
            {section.title} · {position} of {sectionQs.length}
          </Text>
          <SectionBar sections={ob.sections} progress={ob.progress} current={q.section} />
        </View>
        {ob.voiceEnabled ? (
          <Pressable
            onPress={() => {
              haptics.select();
              ob.setMode(talk ? 'type' : 'talk');
              if (talk) void Speech.stop();
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={talk ? 'Switch to typing' : 'Switch to voice'}
            style={[styles.iconBtn, talk && styles.iconBtnOn]}
          >
            <Icon name={talk ? 'keyboard' : 'mic'} size={20} color={talk ? 'textOnSelected' : 'text'} />
          </Pressable>
        ) : (
          <View style={styles.iconBtn} />
        )}
      </View>

      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View entering={entering}>
            <View style={styles.prompt}>
              <Nemo expression={expression} size={78} interactive />
              <View style={styles.bubble}>
                {isFirstInSection && !line && (
                  <Text variant="caption" color="nemoDeep" style={styles.intro}>
                    {section.intro}
                  </Text>
                )}
                {line ? (
                  <Animated.View key={line} entering={FadeIn.duration(200)}>
                    <Text variant="bodyLarge">{line}</Text>
                  </Animated.View>
                ) : (
                  <>
                    <Text variant="heading">{q.prompt}</Text>
                    {q.help && (
                      <Text variant="body" color="textMuted" style={styles.help}>
                        {q.help}
                      </Text>
                    )}
                  </>
                )}
              </View>
            </View>

            {/* While Nemo is talking about the voice result, keep the question visible underneath. */}
            {line && (
              <Text variant="subheading" color="textMuted" style={styles.questionEcho}>
                {q.prompt}
              </Text>
            )}

            <View style={styles.input}>
              <QuestionInput question={q} draft={draft} setDraft={setDraft} onChoose={onChoose} onSubmit={submit} />
            </View>

            {voice.transcript ? (
              <Animated.View entering={FadeInDown.duration(220)} style={styles.heard}>
                <Text variant="caption" color="textMuted">
                  I heard: “{voice.transcript}”
                </Text>
              </Animated.View>
            ) : null}
          </Animated.View>
        </ScrollView>

        <View style={styles.footer}>
          {talk && <VoiceButton status={voice.status} level={voice.level} durationMs={voice.durationMs} onStart={voice.start} onStop={voice.stop} />}
          <View style={styles.footerRow}>
            <Button label={q.skipLabel ?? 'Skip'} variant="ghost" size="md" fullWidth={false} onPress={skip} style={styles.skip} />
            {showContinue && (
              <Button label={voice.status === 'heard' ? "Yes, that's right" : 'Continue'} commit disabled={!complete} fullWidth={false} style={styles.flex} onPress={submit} />
            )}
          </View>
          <View style={styles.sync}>
            <SyncBadge sync={ob.sync} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------- Section finished ---------- */

function SectionDone({ sectionId, onNext, onBreak }: { sectionId: SectionId; onNext: () => void; onBreak: () => void }) {
  const ob = useOnboarding();
  const i = ob.sections.findIndex((s) => s.id === sectionId);
  const section = ob.sections[i];
  const next = ob.sections[i + 1];
  const talk = ob.mode === 'talk' && ob.voiceEnabled;

  useEffect(() => {
    haptics.success();
    if (talk) Speech.speak(section.done, { language: 'en-IN', pitch: 1.08 });
    return () => {
      void Speech.stop();
    };
  }, [talk, section.done]);

  return (
    <SafeAreaView style={[styles.fill, styles.done]} edges={['top', 'bottom']}>
      <View style={styles.doneBody}>
        <Animated.View entering={FadeIn.duration(300)}>
          <Nemo expression="celebrating" size={170} />
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(120).duration(380)} style={styles.doneText}>
          <Text variant="label" color="nemoDeep" align="center">
            {i + 1} of {ob.sections.length} done
          </Text>
          <Text variant="title" align="center">
            {section.done}
          </Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(200).duration(380)} style={styles.doneBar}>
          <SectionBar sections={ob.sections} progress={ob.progress} />
        </Animated.View>
      </View>
      <Animated.View entering={FadeInDown.delay(260).duration(380)} style={styles.doneFooter}>
        <Button label={next ? `Next: ${next.title}` : 'See my summary'} commit onPress={onNext} />
        <Button label="Take a break" variant="ghost" size="md" onPress={onBreak} />
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.md },
  headerMid: { flex: 1, gap: space.xs + 2 },
  iconBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconBtnOn: { backgroundColor: colors.selected },
  content: { paddingHorizontal: gutter, paddingTop: space.lg, paddingBottom: space.xl },
  prompt: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  bubble: {
    flex: 1,
    backgroundColor: colors.nemoSoft,
    borderRadius: radius.lg,
    borderTopLeftRadius: radius.xs,
    paddingHorizontal: space.lg,
    paddingVertical: space.md + 2,
    marginTop: space.md,
  },
  intro: { marginBottom: space.xs },
  help: { marginTop: space.xs },
  questionEcho: { marginTop: space.lg },
  input: { marginTop: space.xl },
  heard: { marginTop: space.lg, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceSunken },
  footer: { paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.sm, gap: space.sm },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  skip: { minWidth: 96 },
  sync: { alignItems: 'center' },
  done: { justifyContent: 'space-between' },
  doneBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gutter, gap: space.xl },
  doneText: { gap: space.sm },
  doneBar: { alignSelf: 'stretch' },
  doneFooter: { paddingHorizontal: gutter, paddingBottom: space.md, gap: space.xs },
}));
