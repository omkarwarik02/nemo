import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ApiError } from '@/lib/api';

/**
 * Loads `fetcher` and reloads it whenever the screen comes back into focus
 * (e.g. after the add-transaction sheet closes) or `key` changes. The last
 * good data stays on screen while reloading or offline.
 */
export function useRemote<T>(key: string, fetcher: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<{ key: string; value: T } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const fetchRef = useRef(fetcher);
  useEffect(() => {
    fetchRef.current = fetcher;
  });
  const latest = useRef(key);

  const load = useCallback(async () => {
    const k = key;
    latest.current = k;
    try {
      const value = await fetchRef.current();
      if (latest.current !== k) return; // a newer request won
      setData({ key: k, value });
      setError(null);
      setOffline(false);
    } catch (e) {
      if (latest.current !== k) return;
      setOffline(e instanceof ApiError && e.isNetwork);
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
  }, [key]);

  useFocusEffect(
    useCallback(() => {
      if (enabled) void load();
    }, [load, enabled]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  /** Data for the current key; stale data from another key is still offered as `previous`. */
  return {
    data: data?.key === key ? data.value : null,
    previous: data?.value ?? null,
    error,
    offline,
    refreshing,
    refresh,
    setData: (value: T) => setData({ key, value }),
  };
}
