import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ApiError } from '@/lib/api';
import { storage } from '@/lib/storage';
import { useAuth } from '@/providers/AuthProvider';
import { dashboardService, type Dashboard } from '@/services/dashboard';

type Cached = { userId: string; data: Dashboard; savedAt: string };

/**
 * Dashboard data: shows the cached copy instantly, refreshes from the server
 * whenever the screen comes into focus (e.g. back from importing a statement),
 * and keeps the cached copy visible when offline.
 */
export function useDashboard() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const [data, setData] = useState<Dashboard | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const hasData = useRef(false);

  useEffect(() => {
    hasData.current = data !== null;
  }, [data]);

  // Cached copy first.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void storage.getDashboardCache<Cached>().then((c) => {
      if (cancelled || !c || c.userId !== userId || hasData.current) return;
      // Copies saved by an older app version may lack newer fields.
      setData({ ...c.data, budget: c.data.budget ?? null, savingsGoals: c.data.savingsGoals ?? [] });
      setSavedAt(c.savedAt);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const fresh = await dashboardService.get();
      const now = new Date().toISOString();
      setData(fresh);
      setSavedAt(now);
      setError(null);
      setOffline(false);
      void storage.setDashboardCache({ userId, data: fresh, savedAt: now } satisfies Cached);
    } catch (e) {
      const err = e instanceof ApiError ? e : null;
      setOffline(!!err?.isNetwork);
      setError(err?.message ?? 'Something went wrong loading your dashboard.');
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return { data, error, offline, refreshing, refresh, savedAt };
}
