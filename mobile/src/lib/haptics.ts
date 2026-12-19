import * as Haptics from 'expo-haptics';

/**
 * One place for haptics so the "feel" stays consistent.
 * Failures are swallowed: haptics are a nicety, never a crash.
 */
const safe = (fn: () => Promise<void>) => () => {
  fn().catch(() => {});
};

export const haptics = {
  /** Taps on buttons, chips, toggles. */
  tap: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Committing something: save, submit, confirm. */
  press: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** Picker / slider ticks. */
  select: safe(() => Haptics.selectionAsync()),
  success: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
