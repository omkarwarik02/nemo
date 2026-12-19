import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Small, typed wrapper around AsyncStorage for non-secret app state
 * (flags, preferences, cached profile). The auth token lives in
 * expo-secure-store instead (see lib/session.ts).
 * Reads never throw: on failure we fall back to the default.
 */
const KEYS = {
  introSeen: 'nemo.introSeen',
  cachedUser: 'nemo.cachedUser',
  onboardingCache: 'nemo.onboarding.cache',
  onboardingPending: 'nemo.onboarding.pending',
  answerMode: 'nemo.onboarding.mode',
  dashboardCache: 'nemo.dashboard.cache',
  seenAlerts: 'nemo.notifications.seen',
  theme: 'nemo.theme',
} as const;

type Key = keyof typeof KEYS;

async function getFlag(key: Key): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEYS[key])) === '1';
  } catch {
    return false;
  }
}

async function setFlag(key: Key, value: boolean): Promise<void> {
  try {
    if (value) await AsyncStorage.setItem(KEYS[key], '1');
    else await AsyncStorage.removeItem(KEYS[key]);
  } catch {
    // Worst case the intro shows again: not worth crashing over.
  }
}

async function getJSON<T>(key: Key): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS[key]);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function setJSON(key: Key, value: unknown | null): Promise<void> {
  try {
    if (value == null) await AsyncStorage.removeItem(KEYS[key]);
    else await AsyncStorage.setItem(KEYS[key], JSON.stringify(value));
  } catch {
    // A missing cache only means a slower start next time.
  }
}

export const storage = {
  hasSeenIntro: () => getFlag('introSeen'),
  markIntroSeen: () => setFlag('introSeen', true),
  resetIntro: () => setFlag('introSeen', false),

  /** Last known profile, so the app opens instantly (and works offline) on relaunch. */
  getCachedUser: <T>() => getJSON<T>('cachedUser'),
  setCachedUser: (user: unknown | null) => setJSON('cachedUser', user),

  /** Last onboarding payload (questions + answers), for offline resume. Tagged with the user id. */
  getOnboardingCache: <T>() => getJSON<T>('onboardingCache'),
  setOnboardingCache: (v: unknown | null) => setJSON('onboardingCache', v),
  /** Answers not yet confirmed by the server. Tagged with the user id. */
  getPendingAnswers: <T>() => getJSON<T>('onboardingPending'),
  setPendingAnswers: (v: unknown | null) => setJSON('onboardingPending', v),

  /** 'type' or 'talk': how the user prefers to answer. */
  getAnswerMode: () => getJSON<'type' | 'talk'>('answerMode'),
  setAnswerMode: (m: 'type' | 'talk') => setJSON('answerMode', m),

  /** Last dashboard payload, tagged with the user id: instant open and offline viewing. */
  getDashboardCache: <T>() => getJSON<T>('dashboardCache'),
  setDashboardCache: (v: unknown | null) => setJSON('dashboardCache', v),

  /** 'system', 'light' or 'dark'. Device-wide, so it survives sign-out. */
  getTheme: () => getJSON<'system' | 'light' | 'dark'>('theme'),
  setTheme: (t: 'system' | 'light' | 'dark') => setJSON('theme', t),

  /** Alert ids already shown as notifications, so each one fires once. */
  getSeenAlerts: () => getJSON<string[]>('seenAlerts'),
  setSeenAlerts: (ids: string[]) => setJSON('seenAlerts', ids),

  /** Wipe everything tied to an account (on sign-out). */
  clearAccountData: () =>
    Promise.all([setJSON('cachedUser', null), setJSON('onboardingCache', null), setJSON('onboardingPending', null), setJSON('dashboardCache', null), setJSON('seenAlerts', null)]),
};
