import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Icon, Text } from '@/components/ui';
import { colors, fonts, radius, space, themed } from '@/theme';
import type { ChatCard, ChatMessage } from '@/services/chat';

export function UserBubble({ text, failed, onRetry }: { text: string; failed?: boolean; onRetry?: () => void }) {
  return (
    <Animated.View entering={FadeInUp.duration(220)} style={styles.userWrap}>
      <View style={[styles.user, failed && styles.userFailed]}>
        <Text variant="body" color="textOnInk">
          {text}
        </Text>
      </View>
      {failed && (
        <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button" style={styles.retry}>
          <Icon name="warning" size={14} color="negative" />
          <Text variant="caption" color="negative">
            Not sent · Tap to retry
          </Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

export function NemoBubble({ message }: { message: ChatMessage }) {
  return (
    <Animated.View entering={FadeInDown.duration(320)} style={styles.nemoWrap}>
      <View style={styles.nemo}>
        <Text variant="body" style={styles.nemoText}>
          {message.text}
        </Text>
      </View>
      {message.cards.length > 0 && (
        <View style={styles.cards}>
          {message.cards.map((c, i) => (
            <FigureCard key={`${c.label}${i}`} card={c} />
          ))}
        </View>
      )}
    </Animated.View>
  );
}

function FigureCard({ card }: { card: ChatCard }) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`${card.label}: ${card.value}, ${card.basis}`}>
      <Text variant="caption" color="textMuted" numberOfLines={1}>
        {card.label}
      </Text>
      <Text variant="moneyLarge" numberOfLines={1} adjustsFontSizeToFit>
        {card.value}
      </Text>
      <View style={[styles.tag, card.basis === 'estimate' ? styles.tagEst : styles.tagAct]}>
        <Text variant="label" style={[styles.tagText, { color: card.basis === 'estimate' ? colors.estimate : colors.positive }]}>
          {card.basis === 'estimate' ? 'Estimate' : 'Actual'}
        </Text>
      </View>
    </View>
  );
}

function Dot({ delay }: { delay: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withDelay(delay, withRepeat(withSequence(withTiming(-5, { duration: 260 }), withTiming(0, { duration: 260 }), withTiming(0, { duration: 300 })), -1)));
  }, [y, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View style={[styles.dot, style]} />;
}

export function TypingBubble() {
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={[styles.nemo, styles.typing]} accessibilityLabel="Nemo is thinking" accessibilityLiveRegion="polite">
      <Dot delay={0} />
      <Dot delay={140} />
      <Dot delay={280} />
    </Animated.View>
  );
}

const styles = themed(() => ({
  userWrap: { alignItems: 'flex-end', gap: 4 },
  user: { maxWidth: '84%', backgroundColor: colors.ink, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.lg, borderBottomRightRadius: radius.xs },
  userFailed: { opacity: 0.6 },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nemoWrap: { alignItems: 'flex-start', gap: space.sm },
  nemo: { maxWidth: '92%', backgroundColor: colors.nemoSoft, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.lg, borderBottomLeftRadius: radius.xs },
  nemoText: { fontFamily: fonts.bodyMedium, lineHeight: 23 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, width: '100%' },
  card: { minWidth: 140, flexGrow: 1, flexBasis: 140, maxWidth: 260, gap: 2, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.xs, marginTop: 4 },
  tagAct: { backgroundColor: colors.positiveSoft },
  tagEst: { backgroundColor: colors.estimateSoft },
  tagText: { fontSize: 9, lineHeight: 12 },
  typing: { flexDirection: 'row', gap: 6, paddingVertical: space.lg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.nemoDeep },
}));
