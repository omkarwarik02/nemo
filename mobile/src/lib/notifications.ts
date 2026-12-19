/**
 * Nemo's notifications, all local (no push server needed):
 * - Reminders: a daily "log today's spending" nudge and a weekly check-in.
 *   Scheduled on the phone, so they fire even when the app is closed.
 * - Alerts: budget, goal and spending alerts that the server works out
 *   from the user's own data (GET /notifications/alerts). The app asks for
 *   them when it opens, comes back to the front, or after a save, and shows
 *   each one once.
 * Every notification carries a `url`; tapping it opens that screen.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { api } from '@/lib/api';
import { storage } from '@/lib/storage';
import type { NotificationPrefs } from '@/services/auth';

export type Alert = { id: string; kind: 'budget' | 'goals' | 'spending'; title: string; body: string; url: string };

/** Notifications aren't supported in the web preview: everything here is a no-op there. */
export const notificationsSupported = Platform.OS !== 'web';

const CHANNEL = 'nemo';
const REMINDER_ID = 'nemo-daily-reminder';
const WEEKLY_ID = 'nemo-weekly-checkin';

let configured = false;

/** Call once at startup: how notifications behave while the app is open. */
export function configureNotifications() {
  if (!notificationsSupported || configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Nemo',
      description: 'Budget alerts, goal milestones and reminders',
      importance: AndroidImportance.DEFAULT,
      lightColor: '#1A8F7B',
    });
  }
}

export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getPermission(): Promise<Permission> {
  if (!notificationsSupported) return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
}

/** Asks only if we haven't been told no for good. */
export async function requestPermission(): Promise<Permission> {
  if (!notificationsSupported) return 'unsupported';
  const now = await getPermission();
  if (now !== 'undetermined') return now;
  const p = await Notifications.requestPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
}

/** Puts the scheduled reminders in line with the user's preferences. */
export async function syncSchedules(prefs: NotificationPrefs) {
  if (!notificationsSupported || (await getPermission()) !== 'granted') return;
  await Promise.all([Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {}), Notifications.cancelScheduledNotificationAsync(WEEKLY_ID).catch(() => {})]);

  if (prefs.reminder) {
    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: { title: 'Anything to log today?', body: 'Add today’s spending in a few taps so your budget stays accurate.', data: { url: '/transaction' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: prefs.reminderHour, minute: prefs.reminderMinute, channelId: CHANNEL },
    });
  }
  if (prefs.weekly) {
    await Notifications.scheduleNotificationAsync({
      identifier: WEEKLY_ID,
      // Sunday morning (weekday 1 = Sunday).
      content: { title: 'Your week with Nemo', body: 'See where your money went this week and how your goals are doing.', data: { url: '/home' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 10, minute: 0, channelId: CHANNEL },
    });
  }
}

/** Fetches current alerts and shows the ones the user hasn't seen yet. */
export async function checkAlerts() {
  if (!notificationsSupported || (await getPermission()) !== 'granted') return;
  try {
    const { alerts } = await api<{ alerts: Alert[] }>('/notifications/alerts');
    const seen = new Set((await storage.getSeenAlerts()) ?? []);
    const fresh = alerts.filter((a) => !seen.has(a.id));
    for (const a of fresh.slice(0, 3)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: a.title, body: a.body, data: { url: a.url } },
        trigger: { channelId: CHANNEL },
      });
    }
    // Remember everything current (also any we skipped), capped so it can't grow forever.
    const next = [...seen, ...fresh.map((a) => a.id)].slice(-200);
    if (fresh.length) await storage.setSeenAlerts(next);
  } catch {
    // Offline or server hiccup: try again next time.
  }
}

/** For moments the app already celebrates on screen: don't repeat them as a notification. */
export async function markAlertsSeen(ids: string[]) {
  const seen = (await storage.getSeenAlerts()) ?? [];
  await storage.setSeenAlerts([...seen, ...ids].slice(-200));
}

/** On sign-out: nothing should fire for an account that isn't here. */
export async function clearAllNotifications() {
  if (!notificationsSupported) return;
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
}

/** A sample, so the user can see what Nemo's notifications look like. */
export async function sendTestNotification() {
  if (!notificationsSupported) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Hi, it’s Nemo 👋'.replace(' 👋', ''), body: 'This is how I’ll let you know about budgets, goals and reminders.', data: { url: '/settings/notifications' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNEL },
  });
}
