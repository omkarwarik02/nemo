/**
 * Light / dark mode. The user picks System, Light or Dark in Settings;
 * System follows the phone. On a change we swap the colour set (see
 * theme/scheme.ts) and hand children a new `key`, so the screens remount
 * and draw with the new colours. Navigation state lives above, so the
 * user stays on the same screen.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { applyScheme, colors, currentScheme, type Scheme } from '@/theme';
import { storage } from '@/lib/storage';

export type ThemePreference = 'system' | 'light' | 'dark';

type ThemeContextValue = {
  preference: ThemePreference;
  scheme: Scheme;
  setPreference: (p: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: (scheme: Scheme) => ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference | null>(null);

  useEffect(() => {
    storage.getTheme().then((t) => setPref(t ?? 'system'));
  }, []);

  const scheme: Scheme = preference === 'light' || preference === 'dark' ? preference : system === 'dark' ? 'dark' : 'light';
  // Swap the live colours before anything below renders with them.
  if (preference !== null && scheme !== currentScheme()) applyScheme(scheme);

  useEffect(() => {
    if (preference === null) return;
    // Behind the screens (visible during transitions) and the native window.
    void SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
    if (Platform.OS !== 'web') Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [scheme, preference]);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    void storage.setTheme(p);
  }, []);

  const value = useMemo(() => ({ preference: preference ?? 'system', scheme, setPreference }), [preference, scheme, setPreference]);

  // Wait for the saved choice, so the first frame is already in the right mode.
  if (preference === null) return null;
  return <ThemeContext.Provider value={value}>{children(scheme)}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
