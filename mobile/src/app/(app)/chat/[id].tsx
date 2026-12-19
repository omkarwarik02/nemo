/**
 * A conversation with Nemo. Answers are grounded in the user's data (server
 * side); Nemo's face up top reacts to each answer and "thinks" while waiting.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Nemo, NemoSays, type NemoExpression } from '@/components/nemo';
import { Button, Icon, Skeleton, Text } from '@/components/ui';
import { Composer } from '@/components/chat/Composer';
import { SuggestionChips } from '@/components/chat/SuggestionChips';
import { NemoBubble, TypingBubble, UserBubble } from '@/components/chat/Bubbles';
import { haptics } from '@/lib/haptics';
import { flow, goBack } from '@/lib/flow';
import { colors, gutter, space, themed } from '@/theme';
import { chatService, type ChatMessage, type Conversation } from '@/services/chat';

type Pending = { text: string; status: 'sending' | 'failed' };

export default function ChatScreen() {
  const params = useLocalSearchParams<{ id: string; q?: string }>();
  const isNew = params.id === 'new';
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [starters, setStarters] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const sentInitial = useRef(false);
  const convId = useRef<string | undefined>(isNew ? undefined : params.id);
  /** Set when we created the chat here: its messages are already on screen. */
  const skipLoad = useRef<string | null>(null);

  const send = useCallback(async (text: string) => {
    setPending({ text, status: 'sending' });
    setSendError(null);
    try {
      const r = await chatService.send(text, convId.current);
      const created = !convId.current;
      convId.current = r.conversation.id;
      // Point the URL at the real chat so a remount continues it instead of re-asking.
      if (created) {
        skipLoad.current = r.conversation.id;
        router.setParams({ id: r.conversation.id, q: undefined });
      }
      setConversation(r.conversation);
      setMessages((m) => [...m, ...r.messages]);
      setPending(null);
      const e = r.messages[1].expression;
      if (e === 'celebrating') haptics.success();
      else if (e === 'concerned') haptics.warning();
      else haptics.tap();
    } catch (e) {
      haptics.error();
      setPending({ text, status: 'failed' });
      setSendError(e instanceof Error ? e.message : 'I couldn’t send that.');
    }
  }, []);

  // Load an existing chat, or send the question we were opened with.
  useEffect(() => {
    if (!isNew) {
      if (skipLoad.current === params.id) return;
      chatService.get(params.id).then(
        (r) => {
          setConversation(r.conversation);
          setMessages(r.messages);
          setLoading(false);
        },
        (e: unknown) => {
          setLoadError(e instanceof Error ? e.message : 'I couldn’t open that chat.');
          setLoading(false);
        },
      );
      return;
    }
    if (params.q && !sentInitial.current) {
      sentInitial.current = true;
      void send(params.q);
    }
    chatService.list().then(
      (r) => setStarters(r.starters),
      () => {},
    );
  }, [isNew, params.id, params.q, send]);

  const lastNemo = [...messages].reverse().find((m) => m.role === 'nemo');
  const face: NemoExpression = pending?.status === 'sending' ? 'thinking' : pending?.status === 'failed' ? 'concerned' : (lastNemo?.expression ?? 'happy');
  const busy = pending?.status === 'sending';

  const remove = async () => {
    if (!conversation) return;
    if (!confirmDelete) {
      haptics.warning();
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    try {
      await chatService.remove(conversation.id);
      haptics.success();
      goBack(flow.nemo);
    } catch {
      haptics.error();
      setConfirmDelete(false);
    }
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => goBack(flow.nemo)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
        <Icon name="back" />
      </Pressable>
      <View style={styles.headCenter}>
        <Nemo expression={face} size={46} />
        <View style={styles.headText}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {conversation?.title ?? 'Nemo'}
          </Text>
          <Text variant="caption" color={busy ? 'nemoDeep' : 'textMuted'}>
            {busy ? 'Thinking…' : 'Answers from your data'}
          </Text>
        </View>
      </View>
      {conversation ? (
        <Pressable
          onPress={remove}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={confirmDelete ? 'Tap again to delete this chat' : 'Delete chat'}
          style={[styles.headBtn, confirmDelete && styles.headBtnArmed]}
        >
          {confirmDelete ? (
            <Text variant="caption" color="negative" style={styles.bold}>
              Delete?
            </Text>
          ) : (
            <Icon name="trash" size={19} color="textMuted" />
          )}
        </Pressable>
      ) : (
        <View style={styles.headBtn} />
      )}
    </View>
  );

  if (loading || loadError) {
    return (
      <SafeAreaView style={styles.fill}>
        {header}
        <View style={styles.pad}>
          {loadError ? (
            <View style={styles.center}>
              <NemoSays expression="concerned" tone="tip" message={loadError} />
              <Button label="Back to chats" variant="secondary" onPress={() => goBack(flow.nemo)} />
            </View>
          ) : (
            <View style={styles.skel}>
              <Skeleton height={44} width="60%" rounded="lg" style={styles.selfEnd} />
              <Skeleton height={90} width="85%" rounded="lg" />
              <Skeleton height={44} width="50%" rounded="lg" style={styles.selfEnd} />
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const empty = messages.length === 0 && !pending;
  const last = messages[messages.length - 1];

  return (
    <SafeAreaView style={styles.fill}>
      {header}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.thread}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          {empty && (
            <Animated.View entering={FadeIn.duration(300)} style={styles.empty}>
              <NemoSays expression="happy" tone="tip" size={80} message="Ask me about your spending, budget, goals, or whether you can afford something." />
              <SuggestionChips items={starters} onPick={send} />
            </Animated.View>
          )}

          {messages.map((m) => (m.role === 'user' ? <UserBubble key={m.id} text={m.text} /> : <NemoBubble key={m.id} message={m} />))}

          {pending && <UserBubble text={pending.text} failed={pending.status === 'failed'} onRetry={() => send(pending.text)} />}
          {busy && <TypingBubble />}
          {pending?.status === 'failed' && sendError && (
            <Text variant="caption" color="textMuted" style={styles.sendError}>
              {sendError}
            </Text>
          )}

          {!pending && lastNemo && last?.id === lastNemo.id && lastNemo.suggestions.length > 0 && <SuggestionChips items={lastNemo.suggestions} onPick={send} />}
        </ScrollView>
        <View style={styles.composer}>
          <Composer onSend={send} disabled={busy} autoFocus={isNew && !params.q} />
          <Text variant="caption" color="textFaint" style={styles.disclaimer}>
            Nemo isn’t a licensed financial adviser. Figures come from your data.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, backgroundColor: colors.bg },
  pad: { flex: 1, paddingHorizontal: gutter },
  bold: { fontFamily: 'Manrope_700Bold' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: gutter, paddingVertical: space.sm },
  headCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  headText: { flex: 1 },
  headBtn: { minWidth: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  headBtnArmed: { backgroundColor: colors.negativeSoft },
  center: { flex: 1, justifyContent: 'center', gap: space.xl },
  skel: { gap: space.lg, marginTop: space.xl },
  selfEnd: { alignSelf: 'flex-end' },
  thread: { paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.lg, gap: space.lg },
  empty: { gap: space.xl, marginTop: space.xl },
  sendError: { alignSelf: 'flex-end', textAlign: 'right', maxWidth: '84%' },
  composer: { paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.md, gap: space.xs },
  disclaimer: { textAlign: 'center', fontSize: 11 },
}));
