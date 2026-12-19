/**
 * Intro carousel (Module 1): three short slides on what Nemo does.
 *
 * One Nemo lives *above* the pager instead of one per slide, so he feels like a
 * single character walking you through: he hops between spots as you swipe
 * and changes expression for each idea. Text and art move with parallax.
 */
import { useState, type ComponentType } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  interpolate,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { Nemo, type NemoExpression } from '@/components/nemo';
import { Logo } from '@/components/brand';
import { AskArt, PageDots, PlanArt, SortArt } from '@/components/intro';
import { Button, Screen, Text } from '@/components/ui';
import { colors, gutter, space, themed } from '@/theme';
import { haptics } from '@/lib/haptics';
import { storage } from '@/lib/storage';
import { flow } from '@/lib/flow';

type Slide = {
  key: string;
  label: string;
  title: string;
  body: string;
  expression: NemoExpression;
  /** Where Nemo stands in the art area on this slide. */
  spot: 'left' | 'right';
  Art: ComponentType<{ active: boolean }>;
};

const SLIDES: Slide[] = [
  {
    key: 'understand',
    label: 'Understand',
    title: 'Your money, finally making sense.',
    body: "Upload a bank statement or just tell me about your month. I'll sort every transaction into places you recognise.",
    expression: 'thinking',
    spot: 'right',
    Art: SortArt,
  },
  {
    key: 'plan',
    label: 'Plan',
    title: 'Budgets that nudge, not nag.',
    body: "We set budgets and goals together, and I'll give you a heads-up before you overspend, not after.",
    expression: 'happy',
    spot: 'left',
    Art: PlanArt,
  },
  {
    key: 'ask',
    label: 'Ask',
    title: 'Ask me anything about your money.',
    body: "My answers come from your own numbers. If something's missing, I'll ask you instead of guessing.",
    expression: 'idle',
    spot: 'left',
    Art: AskArt,
  },
];

const LAST = SLIDES.length - 1;

export default function Intro() {
  const { width, height } = useWindowDimensions();
  const stageW = width - gutter * 2;
  const stageH = Math.round(Math.min(Math.max(height * 0.4, 260), 360));
  const nemoSize = Math.round(stageH * 0.38);

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const progress = useSharedValue(0);
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const onScroll = useAnimatedScrollHandler((e) => {
    progress.set(e.contentOffset.x / width);
  });

  const onPageChange = (i: number) => {
    setIndex(i);
    haptics.select();
  };

  // Settled page changes → update state (expression, buttons) + a haptic tick.
  useAnimatedReaction(
    () => Math.round(progress.value),
    (cur, prev) => {
      if (prev !== null && cur !== prev) scheduleOnRN(onPageChange, cur);
    },
  );

  function goTo(i: number) {
    scheduleOnUI(() => {
      scrollTo(scrollRef, i * width, 0, true);
    });
  }

  async function finish(to = flow.afterIntro) {
    if (leaving) return;
    setLeaving(true);
    await storage.markIntroSeen();
    router.replace(to);
  }

  const isLast = index === LAST;

  // Nemo's x for each slide, in stage coordinates.
  const spots = SLIDES.map((s) => (s.spot === 'right' ? stageW - nemoSize : -nemoSize * 0.08));
  const nemoStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const frac = p - Math.floor(p);
    return {
      transform: [
        { translateX: interpolate(p, SLIDES.map((_, i) => i), spots, 'clamp') },
        // A little hop arc while travelling between slides.
        { translateY: -Math.sin(frac * Math.PI) * nemoSize * 0.28 },
      ],
    };
  });

  const skipStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [LAST - 1, LAST - 0.4], [1, 0], 'clamp') }));
  const secondaryStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [LAST - 0.5, LAST], [0, 1], 'clamp') }));

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.footer}>
          <PageDots count={SLIDES.length} progress={progress} />
          <Button
            label={isLast ? 'Get started' : 'Next'}
            variant={isLast ? 'primary' : 'ink'}
            commit={isLast}
            loading={leaving}
            onPress={() => (isLast ? finish() : goTo(index + 1))}
          />
          <Animated.View style={secondaryStyle} pointerEvents={isLast ? 'auto' : 'none'}>
            <Button label="I already have an account" variant="ghost" size="md" onPress={() => finish(flow.signIn)} />
          </Animated.View>
        </View>
      }
    >
      <View style={styles.header}>
        <Logo size={30} />
        <Animated.View style={skipStyle} pointerEvents={isLast ? 'none' : 'auto'}>
          <Pressable
            onPress={() => {
              haptics.tap();
              finish();
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Skip intro"
          >
            <Text variant="bodyStrong" color="textMuted">
              Skip
            </Text>
          </Pressable>
        </Animated.View>
      </View>

      <View style={styles.body}>
        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {SLIDES.map((s, i) => (
            <Page key={s.key} slide={s} index={i} width={width} stageH={stageH} progress={progress} active={i === index} />
          ))}
        </Animated.ScrollView>

        {/* The one Nemo, floating over the art area of whichever slide is showing. */}
        <View pointerEvents="box-none" style={[styles.nemoLayer, { width: stageW, height: stageH }]}>
          <Animated.View style={[styles.nemo, { top: stageH - nemoSize * 0.96 }, nemoStyle]}>
            <Nemo expression={SLIDES[index].expression} size={nemoSize} interactive />
          </Animated.View>
        </View>
      </View>
    </Screen>
  );
}

function Page({
  slide,
  index,
  width,
  stageH,
  progress,
  active,
}: {
  slide: Slide;
  index: number;
  width: number;
  stageH: number;
  progress: SharedValue<number>;
  active: boolean;
}) {
  const { Art } = slide;

  // Parallax: art lags a bit behind the page, text lags more, and both fade.
  const artStyle = useAnimatedStyle(() => {
    const d = progress.value - index;
    return { transform: [{ translateX: d * width * 0.25 }], opacity: interpolate(Math.abs(d), [0, 0.8], [1, 0], 'clamp') };
  });
  const textStyle = useAnimatedStyle(() => {
    const d = progress.value - index;
    return { transform: [{ translateX: d * width * 0.45 }], opacity: interpolate(Math.abs(d), [0, 0.6], [1, 0], 'clamp') };
  });

  return (
    <View style={{ width }} accessible accessibilityLabel={`${slide.title} ${slide.body}`}>
      <Animated.View style={[styles.stage, { height: stageH }, artStyle]}>
        <Art active={active} />
      </Animated.View>
      <Animated.View style={[styles.text, textStyle]}>
        <View style={styles.labelRow}>
          <Text variant="label" color="accent">
            {String(index + 1).padStart(2, '0')}
          </Text>
          <View style={styles.labelRule} />
          <Text variant="label" color="textMuted">
            {slide.label}
          </Text>
        </View>
        <Text variant="title" style={styles.title}>
          {slide.title}
        </Text>
        <Text variant="bodyLarge" color="textMuted">
          {slide.body}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = themed(() => ({
  content: { paddingHorizontal: 0, paddingVertical: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: gutter,
    paddingTop: space.sm,
    paddingBottom: space.lg,
  },
  body: { flex: 1 },
  stage: { marginHorizontal: gutter },
  nemoLayer: { position: 'absolute', top: 0, left: gutter },
  nemo: { position: 'absolute', left: 0 },
  text: { paddingHorizontal: gutter, paddingTop: space.xxl },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md },
  labelRule: { width: 18, height: 1.5, backgroundColor: colors.border },
  title: { marginBottom: space.md },
  footer: { gap: space.lg, alignItems: 'center' },
}));
