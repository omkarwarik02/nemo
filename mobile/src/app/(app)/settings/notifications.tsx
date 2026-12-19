/**
 * Notification preferences: what Nemo may tell you about, and when.
 * Changes save straight away (optimistic) and reschedule reminders.
 */
import { useCallback, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { NemoSays } from '@/components/nemo';
import { Button, Icon, Screen, Text } from '@/components/ui';
import { Group, SettingsHeader, ToggleRow } from '@/components/settings/parts';
import { useAuth } from '@/providers/AuthProvider';
import { authService, DEFAULT_PREFS, type NotificationPrefs } from '@/services/auth';
import { getPermission, notificationsSupported, requestPermission, sendTestNotification, syncSchedules, type Permission } from '@/lib/notifications';
import { haptics } from '@/lib/haptics';
import { colors, radius, space, themed } from '@/theme';

const HOURS = [8, 13, 18, 20, 21, 22];
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}`;

export default function NotificationSettings() {
  const { user, applyUser } = useAuth();
  const prefs = user?.notifications ?? DEFAULT_PREFS;
  const [permission, setPermission] = useState<Permission>(notificationsSupported ? 'undetermined' : 'unsupported');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // Re-check when coming back from the phone's settings.
  useFocusEffect(
    useCallback(() => {
      void getPermission().then(setPermission);
    }, []),
  );

  if (!user) return null;

  const update = async (patch: Partial<NotificationPrefs>) => {
    const before = user;
    const next = { ...prefs, ...patch };
    setError(null);
    await applyUser({ ...user, notifications: next });
    void syncSchedules(next);
    try {
      await applyUser(await authService.updateNotifications(patch));
    } catch {
      haptics.error();
      await applyUser(before);
      void syncSchedules(prefs);
      setError('Couldn’t save that change. Check your connection and try again.');
    }
  };

  const off = permission !== 'granted';

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <SettingsHeader title="Notifications" />

      <Animated.View entering={FadeInDown.duration(380)} style={styles.intro}>
        <NemoSays expression="happy" message="I’ll only ping you when it matters: a budget getting tight, a goal milestone, or spending running hot." />
      </Animated.View>

      {permission === 'unsupported' ? (
        <View style={styles.banner}>
          <Icon name="phone" size={20} color="textMuted" />
          <Text variant="caption" color="textMuted" style={styles.flex}>
            Notifications work in the phone app. You can still choose your preferences here.
          </Text>
        </View>
      ) : (
        off && (
          <Animated.View entering={FadeIn} style={[styles.banner, styles.bannerWarn]}>
            <Icon name="bell" size={20} color="estimate" />
            <View style={styles.flex}>
              <Text variant="bodyStrong">Notifications are off for Nemo</Text>
              <Text variant="caption" color="textMuted">
                {permission === 'denied' ? 'Turn them on in your phone’s settings to get alerts.' : 'Allow them so Nemo can reach you.'}
              </Text>
            </View>
            <Pressable
              onPress={async () => {
                haptics.tap();
                if (permission === 'denied') void Linking.openSettings();
                else {
                  const p = await requestPermission();
                  setPermission(p);
                  if (p === 'granted') void syncSchedules(prefs);
                }
              }}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text variant="bodyStrong" color="accent">
                {permission === 'denied' ? 'Settings' : 'Allow'}
              </Text>
            </Pressable>
          </Animated.View>
        )
      )}

      <Group label="Alerts">
        <ToggleRow icon="pie" label="Budget alerts" detail="When a budget is nearly used up or goes over" value={prefs.budget} onChange={(v) => update({ budget: v })} />
        <ToggleRow icon="target" label="Goal milestones" detail="At 50%, 75% and when you reach a goal" value={prefs.goals} onChange={(v) => update({ goals: v })} />
        <ToggleRow icon="warning" label="Spending alerts" detail="When this month runs well ahead of usual" value={prefs.spending} onChange={(v) => update({ spending: v })} />
      </Group>

      <Group label="Reminders">
        <ToggleRow icon="calendar" label="Weekly check-in" detail="Sunday morning: how your week went" value={prefs.weekly} onChange={(v) => update({ weekly: v })} />
        <ToggleRow icon="bell" label="Daily reminder" detail="A nudge to log the day’s spending" value={prefs.reminder} onChange={(v) => update({ reminder: v })} />
        {prefs.reminder && (
          <Animated.View entering={FadeIn.duration(200)} style={styles.hours}>
            {HOURS.map((h) => {
              const on = prefs.reminderHour === h;
              return (
                <Pressable
                  key={h}
                  onPress={() => {
                    haptics.select();
                    void update({ reminderHour: h, reminderMinute: 0 });
                  }}
                  style={[styles.hour, on && styles.hourOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`Remind me at ${hourLabel(h)}`}
                >
                  <Text variant="caption" color={on ? 'textOnSelected' : 'text'}>
                    {hourLabel(h)}
                  </Text>
                </Pressable>
              );
            })}
          </Animated.View>
        )}
      </Group>

      {error && (
        <Text variant="caption" color="negative" style={styles.error}>
          {error}
        </Text>
      )}

      {notificationsSupported && !off && (
        <Button
          label={sent ? 'Sent! Check your notifications' : 'Send me a test notification'}
          variant="secondary"
          onPress={async () => {
            await sendTestNotification();
            haptics.success();
            setSent(true);
          }}
        />
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  flex: { flex: 1, gap: 2 },
  intro: { marginBottom: space.xl },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surfaceSunken, marginBottom: space.xl },
  bannerWarn: { backgroundColor: colors.estimateSoft },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.md, paddingLeft: space.lg + 36 + space.md },
  hour: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken },
  hourOn: { backgroundColor: colors.selected },
  error: { marginBottom: space.lg },
}));
