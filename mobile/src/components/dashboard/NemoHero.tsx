import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Nemo, type NemoExpression } from '@/components/nemo';
import { Text } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { colors, radius, space, themed } from '@/theme';
import type { Insight } from '@/services/dashboard';

type Props = {
  insights: Insight[];
  /** What Nemo says when there's nothing to observe yet. */
  fallback: { expression: NemoExpression; title: string; body?: string };
};

/**
 * Nemo, front and centre, with the thing he noticed most. Tap him (or the
 * bubble) for the next observation; his face follows what he's saying.
 */
export function NemoHero({ insights, fallback }: Props) {
  const [index, setIndex] = useState(0);
  const items = insights.length ? insights : null;
  const i = items ? index % items.length : 0;
  const current = items?.[i];

  const next = () => {
    if (!items || items.length < 2) return;
    haptics.select();
    setIndex((n) => n + 1);
  };

  const expression: NemoExpression = current?.expression ?? fallback.expression;
  const title = current?.title ?? fallback.title;
  const body = current?.body ?? fallback.body;

  return (
    <Pressable
      onPress={next}
      accessibilityRole={items && items.length > 1 ? 'button' : undefined}
      accessibilityLabel={`Nemo says: ${title}. ${body ?? ''}`}
      accessibilityHint={items && items.length > 1 ? 'Tap for the next thing Nemo noticed' : undefined}
      style={styles.wrap}
    >
      <Nemo expression={expression} size={104} interactive={false} />
      <View style={styles.bubbleCol}>
        <View style={styles.bubble}>
          <Animated.View key={`${i}-${title}`} entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)}>
            <Text variant="bodyStrong">{title}</Text>
            {body && (
              <Text variant="caption" color="textMuted" style={styles.body}>
                {body}
              </Text>
            )}
            {current?.basis === 'estimate' && (
              <Text variant="label" color="estimate" style={styles.basis}>
                Estimate
              </Text>
            )}
          </Animated.View>
        </View>
        {items && items.length > 1 && (
          <View style={styles.dots}>
            {items.slice(0, 7).map((it, d) => (
              <View key={it.id} style={[styles.dot, d === i && styles.dotOn]} />
            ))}
            <Text variant="caption" color="textFaint" style={styles.hint}>
              Tap Nemo for more
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = themed(() => ({
  wrap: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  bubbleCol: { flex: 1, marginTop: space.md },
  bubble: {
    backgroundColor: colors.nemoSoft,
    borderRadius: radius.lg,
    borderTopLeftRadius: radius.xs,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    minHeight: 76,
    justifyContent: 'center',
  },
  body: { marginTop: 2 },
  basis: { marginTop: space.xs },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: space.sm, paddingLeft: space.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotOn: { width: 16, backgroundColor: colors.nemoDeep },
  hint: { marginLeft: space.xs },
}));
