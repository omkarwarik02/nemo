/**
 * Nemo tab (Module 7): ask a question, pick a starter that fits your data,
 * or carry on an earlier chat.
 */
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { Nemo, NemoSays } from '@/components/nemo';
import { Button, Icon, Skeleton, Text } from '@/components/ui';
import { Composer } from '@/components/chat/Composer';
import { SuggestionChips } from '@/components/chat/SuggestionChips';
import { useAuth } from '@/providers/AuthProvider';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { colors, gutter, radius, space, themed } from '@/theme';
import { chatService, relativeTime, type Conversation } from '@/services/chat';

export default function NemoTab() {
  const { user } = useAuth();
  const [data, setData] = useState<{ conversations: Conversation[]; starters: string[]; ai: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [armed, setArmed] = useState<string | null>(null);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await chatService.list());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'I couldn’t load your chats.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const ask = (q: string) => router.push(flow.chat('new', q));

  const remove = async (c: Conversation) => {
    if (armed !== c.id) {
      haptics.warning();
      setArmed(c.id);
      if (armTimer.current) clearTimeout(armTimer.current);
      armTimer.current = setTimeout(() => setArmed(null), 3000);
      return;
    }
    setArmed(null);
    const before = data;
    setData((d) => (d ? { ...d, conversations: d.conversations.filter((x) => x.id !== c.id) } : d));
    try {
      await chatService.remove(c.id);
      haptics.success();
    } catch {
      haptics.error();
      setData(before);
    }
  };

  const first = user?.name.split(/\s+/)[0];

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
              tintColor={colors.nemoDeep}
              colors={[colors.nemoDeep]}
            />
          }
        >
          <Animated.View entering={FadeInDown.duration(400)} style={styles.hero}>
            <Nemo expression="happy" size={132} interactive />
            <Text variant="title" style={styles.center}>
              {first ? `What’s on your mind, ${first}?` : 'What’s on your mind?'}
            </Text>
            <Text variant="body" color="textMuted" style={styles.center}>
              Ask me anything about your money. I answer from your own statements, entries, budget and goals.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).duration(380)}>
            <Composer onSend={ask} />
          </Animated.View>

          <View style={styles.starters}>
            {data ? (
              <SuggestionChips items={data.starters} onPick={ask} />
            ) : !error ? (
              <View style={styles.chipSkel}>
                {[150, 120, 170].map((w) => (
                  <Skeleton key={w} width={w} height={34} rounded="pill" />
                ))}
              </View>
            ) : null}
          </View>

          {error && !data && (
            <View style={styles.error}>
              <NemoSays expression="concerned" tone="tip" message={error} />
              <Button label="Try again" variant="secondary" onPress={load} />
            </View>
          )}

          {data && data.conversations.length > 0 && (
            <Animated.View entering={FadeIn.duration(300)} style={styles.history}>
              <View style={styles.historyHead}>
                <Text variant="subheading" style={styles.flex}>
                  Earlier chats
                </Text>
                <Pressable
                  onPress={() => {
                    haptics.tap();
                    router.push(flow.chat('new'));
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={styles.newBtn}
                >
                  <Icon name="plus" size={16} color="accent" strokeWidth={2.4} />
                  <Text variant="bodyStrong" color="accent">
                    New chat
                  </Text>
                </Pressable>
              </View>
              {data.conversations.map((c) => (
                <Animated.View key={c.id} layout={LinearTransition.duration(200)} exiting={FadeOut.duration(160)}>
                  <View style={styles.row}>
                  <Pressable
                    onPress={() => {
                      haptics.tap();
                      router.push(flow.chat(c.id));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.title}. ${relativeTime(c.lastMessageAt)}. Open chat`}
                    style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
                  >
                    <View style={styles.flex}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {c.title}
                      </Text>
                      <Text variant="caption" color="textMuted" numberOfLines={1}>
                        {c.preview}
                      </Text>
                    </View>
                    <Text variant="caption" color="textFaint">
                      {relativeTime(c.lastMessageAt)}
                    </Text>
                  </Pressable>
                    <Pressable
                      onPress={() => remove(c)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={armed === c.id ? 'Tap again to delete this chat' : `Delete ${c.title}`}
                      style={[styles.trash, armed === c.id && styles.trashArmed]}
                    >
                      {armed === c.id ? (
                        <Text variant="caption" color="negative" style={styles.sure}>
                          Delete?
                        </Text>
                      ) : (
                        <Icon name="trash" size={17} color="textFaint" />
                      )}
                    </Pressable>
                  </View>
                </Animated.View>
              ))}
            </Animated.View>
          )}
          {data && !data.ai && (
            <Text variant="caption" color="textFaint" style={[styles.center, styles.mode]}>
              Quick-answer mode: I’m answering from your data with built-in replies.
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, gap: 2 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
  scroll: { paddingHorizontal: gutter, paddingTop: space.lg, paddingBottom: TAB_BAR_CLEARANCE },
  hero: { alignItems: 'center', gap: space.sm, marginBottom: space.xl },
  starters: { marginTop: space.lg },
  chipSkel: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  error: { gap: space.lg, marginTop: space.xl },
  history: { marginTop: space.xxl },
  historyHead: { flexDirection: 'row', alignItems: 'center', marginBottom: space.sm },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.xs, borderRadius: radius.md },
  trash: { minWidth: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  trashArmed: { backgroundColor: colors.negativeSoft },
  sure: { fontFamily: 'Manrope_700Bold' },
  mode: { marginTop: space.xl },
}));
