import { useEffect } from 'react';
import { AppState } from 'react-native';
import { router, type Href } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { checkAlerts, notificationsSupported, requestPermission, syncSchedules } from '@/lib/notifications';
import { DEFAULT_PREFS, type User } from '@/services/auth';

/** Not available in the web preview; chosen once, so hook order never changes. */
const useLastResponse = notificationsSupported ? Notifications.useLastNotificationResponse : () => null;

/**
 * Runs while signed in:
 * - asks for permission once the user has finished setting up (so the ask
 *   comes when Nemo has something useful to say, not on first launch),
 * - keeps scheduled reminders in line with their preferences,
 * - checks for new alerts on open and whenever the app comes back,
 * - opens the right screen when a notification is tapped.
 */
export function useNotificationSync(user: User | null) {
  const prefs = user?.notifications ?? DEFAULT_PREFS;
  const ready = !!user && user.onboarding.status === 'completed';
  const key = JSON.stringify(prefs);

  useEffect(() => {
    if (!notificationsSupported || !ready) return;
    let cancelled = false;
    (async () => {
      await requestPermission();
      if (cancelled) return;
      await syncSchedules(JSON.parse(key));
      await checkAlerts();
    })();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void checkAlerts();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [ready, key]);

  // Taps, including the one that launched the app.
  const response = useLastResponse();
  useEffect(() => {
    if (!notificationsSupported || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const url = response.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) {
      router.push(url as Href);
      void Notifications.clearLastNotificationResponseAsync();
    }
  }, [response]);
}
