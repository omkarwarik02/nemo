import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, setAuthToken, setUnauthorizedHandler } from '@/lib/api';
import { session } from '@/lib/session';
import { storage } from '@/lib/storage';
import { clearAllNotifications } from '@/lib/notifications';
import { authService, type User } from '@/services/auth';

type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: Status;
  user: User | null;
  /** True when we're showing the cached profile because the server couldn't be reached. */
  offline: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (name: string, email: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<User, 'name' | 'currency'>>) => Promise<User>;
  refresh: () => Promise<void>;
  /** Replace the user with a fresher copy from another endpoint (e.g. onboarding complete). */
  applyUser: (u: User) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Owns the session: restores it on launch, signs in/up/out, keeps the profile.
 *
 * On launch: token in secure storage → show the cached profile right away →
 * confirm with GET /me. A 401 signs out; a network error keeps you signed in
 * (offline) with the cached profile instead of kicking you out.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [offline, setOffline] = useState(false);

  const clearSession = useCallback(async () => {
    setAuthToken(null);
    await Promise.all([session.clear(), storage.clearAccountData(), clearAllNotifications()]);
    setUser(null);
    setOffline(false);
    setStatus('signedOut');
  }, []);

  const saveUser = useCallback(async (u: User) => {
    setUser(u);
    await storage.setCachedUser(u);
  }, []);

  const startSession = useCallback(
    async (token: string, u: User) => {
      await session.setToken(token);
      setAuthToken(token);
      await saveUser(u);
      setOffline(false);
      setStatus('signedIn');
      return u;
    },
    [saveUser],
  );

  // Restore on launch.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await session.getToken();
      if (!token) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      setAuthToken(token);
      const cached = await storage.getCachedUser<User>();
      try {
        const fresh = await authService.me();
        if (cancelled) return;
        await saveUser(fresh);
        setStatus('signedIn');
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.isNetwork && cached) {
          setUser(cached);
          setOffline(true);
          setStatus('signedIn');
        } else {
          await clearSession();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clearSession, saveUser]);

  // Any request that comes back 401 later (expired token) signs the user out.
  useEffect(() => {
    setUnauthorizedHandler(() => void clearSession());
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { token, user: u } = await authService.signIn({ email, password });
      return startSession(token, u);
    },
    [startSession],
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const { token, user: u } = await authService.signUp({ name, email, password });
      return startSession(token, u);
    },
    [startSession],
  );

  const updateProfile = useCallback(
    async (patch: Partial<Pick<User, 'name' | 'currency'>>) => {
      const u = await authService.updateMe(patch);
      await saveUser(u);
      setOffline(false);
      return u;
    },
    [saveUser],
  );

  const refresh = useCallback(async () => {
    try {
      await saveUser(await authService.me());
      setOffline(false);
    } catch (err) {
      if (err instanceof ApiError && err.isNetwork) setOffline(true);
    }
  }, [saveUser]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, offline, signIn, signUp, signOut: clearSession, updateProfile, refresh, applyUser: saveUser }),
    [status, user, offline, signIn, signUp, clearSession, updateProfile, refresh, saveUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
