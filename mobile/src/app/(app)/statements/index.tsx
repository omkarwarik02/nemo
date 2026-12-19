/**
 * Bank statement upload (Module 4).
 * Pick a PDF → see it → (password if locked) → Nemo reads it with visible steps →
 * review screen. Errors say exactly what went wrong and what to do next.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { NemoSays, type NemoExpression } from '@/components/nemo';
import { Button, Icon, Screen, Surface, Text, TextField, type IconName } from '@/components/ui';
import { FileCard, ProcessingSteps } from '@/components/statements/parts';
import { ApiError } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { formatMoney } from '@/lib/format';
import { flow } from '@/lib/flow';
import { colors, radius, space, themed } from '@/theme';
import { periodLabel, statementsService, type PickedFile, type Statement, type StatementSummary } from '@/services/statements';

const MAX_BYTES = 10 * 1024 * 1024;
const STEPS = ['Opening your PDF', 'Reading every transaction', 'Sorting into categories', 'Checking the balances'];

type Phase =
  | { name: 'idle' }
  | { name: 'picked'; file: PickedFile }
  | { name: 'password'; file: PickedFile; error?: string }
  | { name: 'processing'; file: PickedFile; password?: string }
  | { name: 'error'; file: PickedFile | null; message: string; retry: boolean };

type Listed = Statement & { summary: StatementSummary };

export default function UploadStatement() {
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [step, setStep] = useState(0);
  const [password, setPassword] = useState('');
  const [statements, setStatements] = useState<Listed[] | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Past uploads (and an unfinished review to resume), refreshed whenever we come back here.
  useFocusEffect(
    useCallback(() => {
      statementsService
        .list()
        .then((s) => mounted.current && setStatements(s))
        .catch(() => mounted.current && setStatements([]));
    }, []),
  );

  // Advance the visible steps while the server works; the last one holds until it's done.
  useEffect(() => {
    if (phase.name !== 'processing') return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1100);
    return () => clearInterval(t);
  }, [phase.name]);

  const openReview = (id: string) => router.replace(flow.statement(id));

  const pick = async () => {
    haptics.tap();
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const file: PickedFile = { uri: a.uri, name: a.name, size: a.size ?? null, mimeType: a.mimeType ?? null };
    if (file.size && file.size > MAX_BYTES) {
      setPhase({ name: 'error', file: null, message: 'That PDF is over 10 MB. Try downloading a statement for a shorter period, like the last 3 months.', retry: false });
      haptics.warning();
      return;
    }
    if (!/\.pdf$/i.test(file.name) && file.mimeType !== 'application/pdf') {
      setPhase({ name: 'error', file: null, message: "That file isn't a PDF. Please choose the PDF statement from your bank.", retry: false });
      haptics.warning();
      return;
    }
    setPassword('');
    setPhase({ name: 'picked', file });
  };

  const upload = async (file: PickedFile, pw?: string) => {
    setStep(0);
    setPhase({ name: 'processing', file, password: pw });
    try {
      const { statement } = await statementsService.upload(file, pw);
      if (!mounted.current) return;
      setStep(STEPS.length); // all ticked
      haptics.success();
      setTimeout(() => mounted.current && openReview(statement.id), 450);
    } catch (err) {
      if (!mounted.current) return;
      const e = err instanceof ApiError ? err : null;
      if (e?.code === 'password_required') {
        haptics.tap();
        setPhase({ name: 'password', file });
      } else if (e?.code === 'password_incorrect') {
        haptics.error();
        setPhase({ name: 'password', file, error: e.message });
      } else {
        haptics.error();
        const retry = !e || e.isNetwork || e.status === 429 || e.status >= 500;
        setPhase({ name: 'error', file, message: e?.message ?? 'Something went wrong reading that statement. Please try again.', retry });
      }
    }
  };

  const unfinished = statements?.find((s) => s.status === 'review');
  const confirmed = statements?.filter((s) => s.status === 'confirmed') ?? [];

  const [expression, line]: [NemoExpression, string] =
    phase.name === 'processing'
      ? ['thinking', 'Reading it now. This takes a few seconds…']
      : phase.name === 'password'
        ? phase.error
          ? ['concerned', phase.error]
          : ['thinking', 'This one’s locked. What’s the password? It’s usually in the email from your bank.']
        : phase.name === 'error'
          ? ['concerned', phase.message]
          : phase.name === 'picked'
            ? ['happy', 'Got it! Ready when you are.']
            : confirmed.length
              ? ['idle', 'Upload another statement and I’ll add anything new, skipping what I’ve already seen.']
              : ['idle', 'Share a bank statement and I’ll swap guesses for your real numbers. You check everything before it’s saved.'];

  const footer = (() => {
    switch (phase.name) {
      case 'idle':
        return <Button label="Choose a PDF" commit onPress={pick} />;
      case 'picked':
        return <Button label="Read my statement" commit onPress={() => upload(phase.file)} />;
      case 'password':
        return <Button label="Unlock and read" commit disabled={!password} onPress={() => upload(phase.file, password)} />;
      case 'processing':
        return <Button label="Reading…" loading disabled onPress={() => {}} />;
      case 'error':
        return (
          <View style={styles.footer}>
            {phase.retry && phase.file && <Button label="Try again" commit onPress={() => upload(phase.file!, password || undefined)} />}
            <Button label="Choose another file" variant={phase.retry && phase.file ? 'ghost' : 'primary'} onPress={pick} />
          </View>
        );
    }
  })();

  return (
    <Screen scroll footer={footer}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" disabled={phase.name === 'processing'}>
          <Icon name="back" color={phase.name === 'processing' ? 'textFaint' : 'text'} />
        </Pressable>
      </View>
      <Text variant="title" style={styles.title}>
        Bank statement
      </Text>

      <View style={styles.nemo}>
        <NemoSays expression={expression} message={line} size={92} tone="tip" />
      </View>

      {phase.name !== 'idle' && phase.name !== 'error' && <FileCard name={phase.file.name} size={phase.file.size} locked={phase.name === 'password'} onChange={phase.name === 'processing' ? undefined : pick} />}
      {phase.name === 'error' && phase.file && <FileCard name={phase.file.name} size={phase.file.size} />}

      {phase.name === 'password' && (
        <Animated.View entering={FadeInDown.duration(260)} style={styles.block}>
          <TextField
            label="PDF password"
            value={password}
            onChangeText={setPassword}
            secure
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => password && upload(phase.file, password)}
            error={phase.error ? ' ' : undefined}
            hint="Used once to open the file. Never stored."
          />
        </Animated.View>
      )}

      {phase.name === 'processing' && (
        <Animated.View entering={FadeIn.duration(260)} style={styles.block}>
          <ProcessingSteps steps={STEPS} active={step} />
        </Animated.View>
      )}

      {phase.name === 'idle' && (
        <Animated.View entering={FadeInDown.delay(80).duration(320)} style={styles.block}>
          {unfinished && (
            <Pressable onPress={() => openReview(unfinished.id)} accessibilityRole="button">
              {({ pressed }) => (
                <Surface tone="nemo" style={[styles.resume, pressed && styles.pressed]}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">Finish reviewing</Text>
                    <Text variant="caption" color="textMuted">
                      {unfinished.fileName} · {unfinished.summary.counts.total} transactions
                    </Text>
                  </View>
                  <Icon name="arrow" size={18} />
                </Surface>
              )}
            </Pressable>
          )}
          <View style={styles.points}>
            <Point icon="shield" title="Read once, then deleted" body="I keep the transactions, never the file." />
            <Point icon="lock" title="Password-protected is fine" body="I’ll ask for the password if it needs one." />
            <Point icon="file" title="The PDF from your bank" body="1–3 months of a savings or current account works best." />
          </View>
        </Animated.View>
      )}

      {phase.name === 'idle' && confirmed.length > 0 && (
        <View style={styles.block}>
          <Text variant="label" color="textMuted" style={styles.listLabel}>
            Imported
          </Text>
          {confirmed.map((s) => (
            <ImportedRow key={s.id} statement={s} onRemoved={() => setStatements((prev) => prev?.filter((x) => x.id !== s.id) ?? null)} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function Point({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.pointIcon}>
        <Icon name={icon} size={18} color="nemoDeep" />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" color="textMuted">
          {body}
        </Text>
      </View>
    </View>
  );
}

/** A confirmed import. "Remove" needs a second tap (no pop-up dialogs). */
function ImportedRow({ statement: s, onRemoved }: { statement: Listed; onRemoved: () => void }) {
  const [arming, setArming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!arming) return;
    const t = setTimeout(() => setArming(false), 3500);
    return () => clearTimeout(t);
  }, [arming]);

  const remove = async () => {
    if (!arming) {
      haptics.warning();
      setArming(true);
      return;
    }
    setBusy(true);
    try {
      await statementsService.remove(s.id);
      haptics.success();
      onRemoved();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not remove it. Try again.');
      setBusy(false);
      setArming(false);
    }
  };

  return (
    <Surface tone="flat" style={styles.imported}>
      <Pressable style={styles.flex} onPress={() => router.push(flow.statement(s.id))} accessibilityRole="button">
        <Text variant="bodyStrong" numberOfLines={1}>
          {s.bank ?? s.fileName}
        </Text>
        <Text variant="caption" color="textMuted">
          {periodLabel(s.period)} · {s.summary.counts.included} transactions · out {formatMoney(s.summary.moneyOut)}
        </Text>
        {error && (
          <Text variant="caption" color="negative">
            {error}
          </Text>
        )}
      </Pressable>
      <Pressable onPress={remove} disabled={busy} hitSlop={8} accessibilityRole="button" accessibilityLabel={arming ? 'Tap again to remove' : 'Remove this import'} style={[styles.remove, arming && styles.removeArmed]}>
        {arming ? (
          <Text variant="caption" color="textOnAccent" style={styles.removeText}>
            {busy ? 'Removing…' : 'Tap to remove'}
          </Text>
        ) : (
          <Icon name="trash" size={18} color="textMuted" />
        )}
      </Pressable>
    </Surface>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  footer: { gap: space.xs },
  head: { flexDirection: 'row', alignItems: 'center' },
  title: { marginTop: space.md },
  nemo: { marginTop: space.lg, marginBottom: space.xl },
  block: { marginTop: space.xl },
  resume: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  pressed: { opacity: 0.75 },
  points: { gap: space.lg },
  point: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  pointIcon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.nemoSoft, alignItems: 'center', justifyContent: 'center' },
  listLabel: { marginBottom: space.sm },
  imported: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
  remove: { minWidth: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  removeArmed: { backgroundColor: colors.negative, paddingHorizontal: space.md },
  removeText: { fontWeight: '700' },
}));
