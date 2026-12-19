/**
 * You: profile and settings. Your details, your money setup, notifications,
 * appearance, privacy, and signing out.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Button, Screen, Surface, Text, TextField } from '@/components/ui';
import { Group, Row as SettingsRow, ToggleRow } from '@/components/settings/parts';
import { useTheme } from '@/providers/ThemeProvider';
import Constants from 'expo-constants';
import { useAuth } from '@/providers/AuthProvider';
import { ApiError } from '@/lib/api';
import type { User } from '@/services/auth';
import { validate } from '@/lib/validation';
import { haptics } from '@/lib/haptics';
import { flow } from '@/lib/flow';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { colors, radius, space, themed } from '@/theme';

export default function Profile() {
  const { user, offline, refresh, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const { preference, scheme, setPreference } = useTheme();
  if (!user) return null;

  return (
    <Screen scroll edges={['top']} contentStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}>
      <Text variant="title" style={styles.title}>
        You
      </Text>

      {offline && (
        <Animated.View entering={FadeIn}>
          <Surface tone="sunken" style={styles.offline}>
            <Text variant="caption" color="textMuted" style={styles.flex}>
              {"You're offline. Showing your last saved profile."}
            </Text>
            <Pressable
              onPress={() => {
                haptics.tap();
                void refresh();
              }}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text variant="bodyStrong" color="accent">
                Retry
              </Text>
            </Pressable>
          </Surface>
        </Animated.View>
      )}

      <Animated.View entering={FadeInDown.delay(100).duration(400)}>
        <ProfileCard />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(180).duration(400)} style={styles.groups}>
        <Group label="Your money">
          <SettingsRow
            icon="user"
            label={user.onboarding.status === 'completed' ? 'Money profile' : user.onboarding.status === 'in_progress' ? 'Continue setting up' : 'Set up my finances'}
            detail="Income, spending and goals you told Nemo"
            onPress={() => router.push(user.onboarding.status === 'completed' ? flow.onboardingSummary : flow.onboarding)}
          />
          <SettingsRow icon="file" label="Bank statements" detail="Upload and review statements" onPress={() => router.push(flow.statements)} />
        </Group>

        <Group label="Preferences">
          <SettingsRow icon="bell" label="Notifications" value={notifSummary(user.notifications)} onPress={() => router.push('/settings/notifications')} />
          <ToggleRow icon="moon" label="Dark mode" value={scheme === 'dark'} onChange={(v) => setPreference(v ? 'dark' : 'light')} />
          <SettingsRow icon={scheme === 'dark' ? 'moon' : 'sun'} label="Appearance" value={preference === 'system' ? 'Match phone' : preference === 'dark' ? 'Dark' : 'Light'} onPress={() => router.push('/settings/appearance')} />
        </Group>

        <Group label="Privacy">
          <SettingsRow icon="shield" label="Privacy & security" detail="Password, your data, delete account" onPress={() => router.push('/settings/privacy')} />
        </Group>

        <Group note={`Nemo ${Constants.expoConfig?.version ?? ''} · Nemo is a companion, not a licensed financial adviser.`}>
          <SettingsRow
            icon="logout"
            label={signingOut ? 'Signing out…' : 'Sign out'}
            chevron={false}
            onPress={
              signingOut
                ? undefined
                : async () => {
                    setSigningOut(true);
                    await signOut();
                  }
            }
          />
        </Group>
        {__DEV__ && <Button label="Design system (dev)" variant="ghost" size="md" onPress={() => router.push('/dev')} />}
      </Animated.View>
    </Screen>
  );
}

function notifSummary(n: User['notifications'] | undefined) {
  if (!n) return 'On';
  const on = [n.budget, n.goals, n.spending, n.weekly, n.reminder].filter(Boolean).length;
  return on === 0 ? 'Off' : on === 5 ? 'All on' : `${on} on`;
}

function ProfileCard() {
  const { user, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  if (!user) return null;

  const save = async () => {
    const msg = validate.name(name);
    if (msg) {
      setError(msg);
      haptics.error();
      return;
    }
    if (name.trim() === user.name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ name: name.trim() });
      haptics.success();
      setEditing(false);
      setError(undefined);
    } catch (e) {
      setError(e instanceof ApiError ? (e.fields.name ?? e.message) : 'Could not save. Please try again.');
      haptics.error();
    } finally {
      setSaving(false);
    }
  };

  const memberSince = new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <Surface style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.avatar}>
          <Text variant="heading" color="nemoDeep">
            {user.name.trim().charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.flex}>
          <Text variant="label" color="textMuted">
            Your profile
          </Text>
          <Text variant="caption" color="textFaint">
            Member since {memberSince}
          </Text>
        </View>
      </View>

      <Animated.View layout={LinearTransition.duration(220)}>
        {editing ? (
          <Animated.View entering={FadeIn.duration(160)} style={styles.editBox}>
            <TextField
              label="Your name"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (error) setError(validate.name(t));
              }}
              error={error}
              autoFocus
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={save}
            />
            <View style={styles.editActions}>
              <Button
                label="Cancel"
                variant="secondary"
                size="md"
                fullWidth={false}
                style={styles.flex}
                onPress={() => {
                  setEditing(false);
                  setName(user.name);
                  setError(undefined);
                }}
              />
              <Button label="Save" size="md" commit fullWidth={false} style={styles.flex} loading={saving} onPress={save} />
            </View>
          </Animated.View>
        ) : (
          <Row
            label="Name"
            value={user.name}
            action="Edit"
            onAction={() => {
              setName(user.name);
              setEditing(true);
            }}
          />
        )}
        <Row label="Email" value={user.email} />
        <Row label="Currency" value={user.currency} last />
      </Animated.View>
    </Surface>
  );
}

function Row({ label, value, action, onAction, last }: { label: string; value: string; action?: string; onAction?: () => void; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowLine]}>
      <View style={styles.flex}>
        <Text variant="caption" color="textMuted">
          {label}
        </Text>
        <Text variant="bodyStrong" numberOfLines={1}>
          {value}
        </Text>
      </View>
      {action && (
        <Pressable
          onPress={() => {
            haptics.tap();
            onAction?.();
          }}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`${action} ${label.toLowerCase()}`}
        >
          <Text variant="bodyStrong" color="accent">
            {action}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { marginTop: space.md, marginBottom: space.xl },
  offline: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, marginBottom: space.lg },
  card: { gap: space.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.nemoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.border },
  editBox: { gap: space.md, paddingVertical: space.sm },
  editActions: { flexDirection: 'row', gap: space.md },
  groups: { marginTop: space.xl },
}));
