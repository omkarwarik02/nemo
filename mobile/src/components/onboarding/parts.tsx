import { View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Screen, Skeleton, Text } from '@/components/ui';
import { colors, radius, space, themed } from '@/theme';
import type { Progress, Section } from '@/services/onboarding';

/** One segment per section; the current one fills as you go. */
export function SectionBar({ sections, progress, current }: { sections: Section[]; progress: Progress; current?: string }) {
  return (
    <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sections.map((s) => {
        const p = progress.find((x) => x.id === s.id);
        const frac = p && p.total ? p.answered / p.total : 0;
        return <Segment key={s.id} fraction={frac} active={s.id === current} />;
      })}
    </View>
  );
}

function Segment({ fraction, active }: { fraction: number; active: boolean }) {
  const fill = useAnimatedStyle(() => ({ width: withTiming(`${Math.round(fraction * 100)}%`, { duration: 320 }) }));
  return (
    <View style={[styles.segment, active && styles.segmentActive]}>
      <Animated.View style={[styles.segmentFill, fill]} />
    </View>
  );
}

/** "Saved" / "Saving…" / "Offline, will sync": answers are never silently lost. */
export function SyncBadge({ sync }: { sync: 'saved' | 'saving' | 'offline' }) {
  const text = sync === 'saving' ? 'Saving…' : sync === 'offline' ? 'Offline · saved on phone' : 'Saved';
  return (
    <Animated.View key={sync} entering={FadeIn.duration(200)} style={styles.badge} accessibilityLiveRegion="polite">
      {sync === 'saved' ? <Icon name="check" size={14} color="positive" strokeWidth={2.6} /> : sync === 'offline' ? <Icon name="cloud" size={14} color="estimate" /> : null}
      <Text variant="caption" color={sync === 'offline' ? 'estimate' : 'textFaint'}>
        {text}
      </Text>
    </Animated.View>
  );
}

export function OnboardingLoading() {
  return (
    <Screen>
      <View style={styles.center}>
        <NemoSays expression="thinking" message="Getting your questions ready…" size={90} tone="tip" />
        <View style={styles.skeletons}>
          <Skeleton height={56} rounded="md" />
          <Skeleton height={56} rounded="md" />
          <Skeleton height={56} rounded="md" />
        </View>
      </View>
    </Screen>
  );
}

export function OnboardingError({ message, onRetry, actionLabel = 'Try again' }: { message: string; onRetry: () => void; actionLabel?: string }) {
  return (
    <Screen footer={<Button label={actionLabel} onPress={onRetry} />}>
      <View style={styles.center}>
        <NemoSays expression="concerned" message={message} size={96} tone="tip" />
      </View>
    </Screen>
  );
}

const styles = themed(() => ({
  bar: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden' },
  segmentActive: { backgroundColor: colors.border },
  segmentFill: { height: '100%', backgroundColor: colors.accent, borderRadius: radius.pill },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  center: { flex: 1, justifyContent: 'center', gap: space.xl },
  skeletons: { gap: space.sm },
}));
