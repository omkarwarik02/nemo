/**
 * Animated splash (Module 1).
 *
 * Picks up exactly where the native splash leaves off: the native image is
 * the same Nemo, at the same size and centre, so the handoff is invisible.
 * Then Nemo says hello (a hop, a blink, a haptic tap) and the wordmark rises in.
 * He keeps the waving pose throughout, since that's the pose in the native image.
 * Meanwhile the session is restored (AuthProvider) and we route:
 * signed in → home, intro already seen → sign in, first launch → intro.
 */
import { useEffect, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { Nemo } from '@/components/nemo';
import { Wordmark } from '@/components/brand';
import { Text } from '@/components/ui';
import { colors, space, springs, themed } from '@/theme';
import { haptics } from '@/lib/haptics';
import { storage } from '@/lib/storage';
import { flow } from '@/lib/flow';
import { useAuth } from '@/providers/AuthProvider';

/** Must match `imageWidth` of expo-splash-screen in app.json. */
const SPLASH_IMAGE_WIDTH = 160;
/**
 * assets/splash-icon.png is rendered from the same layout rule as <Nemo>
 * (see placePose in components/nemo/art.ts): the PNG *is* Nemo's square box.
 * Both are centred on screen at the same width, so the two line up exactly.
 */
const NEMO_SIZE = SPLASH_IMAGE_WIDTH;
const LIFT = 64;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Splash() {
  const reduced = useReducedMotion();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [showWord, setShowWord] = useState(false);
  /** Set once the splash has had its moment; holds whether the intro was seen. */
  const [ready, setReady] = useState<{ seen: boolean } | null>(null);
  const navigated = useRef(false);
  const { status, user } = useAuth();
  const lift = useSharedValue(0);

  useEffect(() => {
    let cancelled = false;
    const start = Date.now();
    const timers: ReturnType<typeof setTimeout>[] = [];

    if (reduced) {
      lift.set(1);
    } else {
      // Beat 1: Nemo notices you.
      timers.push(
        setTimeout(() => {
          haptics.tap();
        }, 380),
      );
      // Beat 2: he hops up to make room; the name rises underneath.
      lift.set(withDelay(560, withSpring(1, springs.gentle)));
      timers.push(setTimeout(() => setShowWord(true), 600));
    }

    (async () => {
      const seen = await storage.hasSeenIntro();
      // First launch gets the full moment; returning users a shorter hello.
      const total = reduced ? 700 : seen ? 1500 : 2300;
      await wait(Math.max(0, total - (Date.now() - start)));
      if (!cancelled) setReady({ seen });
    })();

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [reduced, lift]);

  // Leave once both the animation is done and we know whether there's a session.
  useEffect(() => {
    if (!ready || status === 'loading' || navigated.current) return;
    navigated.current = true;
    router.replace(status === 'signedIn' ? flow.homeFor(user) : ready.seen ? flow.signIn : flow.intro);
  }, [ready, status, user]);

  const nemoStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -LIFT * lift.get() }] }));

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  };

  return (
    <View style={styles.root} onLayout={onLayout}>
      {box && (
        <>
          <Animated.View
            style={[{ position: 'absolute', left: box.w / 2 - NEMO_SIZE / 2, top: box.h / 2 - NEMO_SIZE / 2 }, nemoStyle]}
          >
            <Nemo expression="idle" size={NEMO_SIZE} />
          </Animated.View>

          <View style={[styles.title, { top: box.h / 2 + NEMO_SIZE / 2 - LIFT + space.lg }]}>
            {(showWord || reduced) && (
              <>
                <Wordmark size={52} animate={!reduced} />
                <Animated.View entering={reduced ? undefined : FadeIn.delay(520).duration(420)}>
                  <Text variant="bodyLarge" color="textMuted" align="center" style={styles.tagline}>
                    Your money, with a friend in it.
                  </Text>
                </Animated.View>
              </>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  title: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  tagline: { marginTop: space.sm },
}));
