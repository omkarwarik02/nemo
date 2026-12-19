/**
 * Privacy & security: what Nemo keeps (in plain words), change password,
 * export everything, and delete the account for good.
 */
import { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Nemo } from '@/components/nemo';
import { Button, Icon, Screen, Text, TextField, type IconName } from '@/components/ui';
import { Group, Row, SettingsHeader } from '@/components/settings/parts';
import { useAuth } from '@/providers/AuthProvider';
import { authService } from '@/services/auth';
import { ApiError } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { colors, radius, space, themed } from '@/theme';

const FACTS: { icon: IconName; text: string }[] = [
  { icon: 'lock', text: 'Your password is stored only as a secure hash. Nobody, including us, can read it.' },
  { icon: 'file', text: 'Bank statement PDFs are read once and thrown away. Nemo keeps only the transactions you confirm.' },
  { icon: 'sparkle', text: 'When AI answers are on, your first name and a summary of your figures are sent to our AI service to write replies. Your email and password never are.' },
  { icon: 'shield', text: 'Your data is never sold or shared for ads.' },
];

type Panel = 'none' | 'password' | 'delete';

export default function Privacy() {
  const { signOut } = useAuth();
  const [panel, setPanel] = useState<Panel>('none');
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const exportData = async () => {
    setExporting(true);
    setExportMsg(null);
    try {
      const data = await authService.exportData();
      const json = JSON.stringify(data, null, 2);
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'nemo-data.json';
        a.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ title: 'nemo-data.json', message: json });
      }
      haptics.success();
      setExportMsg('Your data is ready.');
    } catch (e) {
      haptics.error();
      setExportMsg(e instanceof ApiError ? e.message : 'Couldn’t export right now. Try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <SettingsHeader title="Privacy & security" />

      <Animated.View entering={FadeInDown.duration(380)} style={styles.facts}>
        <View style={styles.factsHead}>
          <Nemo expression="happy" size={56} still />
          <Text variant="heading" style={styles.flex}>
            What Nemo keeps, and why
          </Text>
        </View>
        {FACTS.map((f) => (
          <View key={f.icon} style={styles.fact}>
            <Icon name={f.icon} size={18} color="nemoDeep" />
            <Text variant="body" color="textMuted" style={styles.flex}>
              {f.text}
            </Text>
          </View>
        ))}
      </Animated.View>

      <Group label="Security">
        <Row icon="key" label="Change password" onPress={() => setPanel(panel === 'password' ? 'none' : 'password')} />
        {panel === 'password' && <PasswordForm onDone={() => setPanel('none')} />}
      </Group>

      <Group label="Your data" note={exportMsg ?? 'A copy of everything Nemo stores about you, as a JSON file.'}>
        <Row icon="download" label={exporting ? 'Preparing…' : 'Export my data'} onPress={exporting ? undefined : exportData} chevron={false} />
      </Group>

      <Group label="Danger zone">
        <Row icon="trash" label="Delete my account" detail="Removes your account and all your data" tone="danger" onPress={() => setPanel(panel === 'delete' ? 'none' : 'delete')} />
        {panel === 'delete' && <DeleteForm onDeleted={signOut} />}
      </Group>
    </Screen>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!current) e.current = 'Enter your current password.';
    if (next.length < 8) e.next = 'Use at least 8 characters.';
    setErrors(e);
    if (Object.keys(e).length) {
      haptics.error();
      return;
    }
    setSaving(true);
    try {
      await authService.changePassword(current, next);
      haptics.success();
      setDone(true);
      setTimeout(onDone, 1400);
    } catch (err) {
      haptics.error();
      setErrors(err instanceof ApiError ? (Object.keys(err.fields).length ? err.fields : { next: err.message }) : { next: 'Couldn’t change it. Try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (done)
    return (
      <Animated.View entering={FadeIn} style={[styles.form, styles.doneRow]}>
        <Icon name="check" size={20} color="positive" />
        <Text variant="bodyStrong" color="positive">
          Password changed
        </Text>
      </Animated.View>
    );

  return (
    <Animated.View entering={FadeIn.duration(200)} layout={LinearTransition} style={styles.form}>
      <TextField label="Current password" secure value={current} onChangeText={setCurrent} error={errors.current} autoComplete="current-password" />
      <TextField label="New password" secure value={next} onChangeText={setNext} error={errors.next} hint="At least 8 characters" autoComplete="new-password" onSubmitEditing={save} />
      <Button label="Change password" size="md" loading={saving} onPress={save} />
    </Animated.View>
  );
}

function DeleteForm({ onDeleted }: { onDeleted: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [sure, setSure] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const remove = async () => {
    if (!password) {
      setError('Enter your password to confirm.');
      haptics.error();
      return;
    }
    if (!sure) {
      haptics.warning();
      setSure(true);
      return;
    }
    setDeleting(true);
    try {
      await authService.deleteAccount(password);
      haptics.success();
      await onDeleted();
    } catch (err) {
      haptics.error();
      setSure(false);
      setError(err instanceof ApiError ? (err.fields.password ?? err.message) : 'Couldn’t delete right now. Try again.');
      setDeleting(false);
    }
  };

  return (
    <Animated.View entering={FadeIn.duration(200)} layout={LinearTransition} style={styles.form}>
      <View style={styles.warn}>
        <Nemo expression="concerned" size={44} still />
        <Text variant="caption" color="textMuted" style={styles.flex}>
          This deletes your profile, transactions, budgets, goals and chats. It can’t be undone. Export your data first if you want a copy.
        </Text>
      </View>
      <TextField
        label="Your password"
        secure
        value={password}
        onChangeText={(t) => {
          setPassword(t);
          setSure(false);
          if (error) setError(undefined);
        }}
        error={error}
        autoComplete="current-password"
      />
      <Button label={sure ? 'Tap again to delete everything' : 'Delete my account'} size="md" variant={sure ? 'primary' : 'secondary'} loading={deleting} onPress={remove} />
    </Animated.View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  facts: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.nemoSoft, marginBottom: space.xl },
  factsHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  fact: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  form: { gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.lg, paddingTop: space.xs },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md },
  warn: { flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.md, borderRadius: radius.md, backgroundColor: colors.negativeSoft },
}));
