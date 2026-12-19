import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { storage } from '@/lib/storage';
import { useAuth } from '@/providers/AuthProvider';
import {
  computeProgress,
  firstUnanswered,
  onboardingService,
  pruneAnswers,
  type Actuals,
  type Answers,
  type OnboardingData,
  type Profile,
  type Progress,
  type Question,
  type Section,
  type SectionId,
} from '@/services/onboarding';

type SyncState = 'saved' | 'saving' | 'offline';
type Mode = 'type' | 'talk';

type OnboardingContextValue = {
  loading: boolean;
  /** Couldn't load at all (no cache either). */
  loadError: string | null;
  reload: () => void;

  sections: Section[];
  questions: Question[];
  voiceEnabled: boolean;
  answers: Answers;
  progress: Progress;
  /** Derived by the server from the answers; null until first sync. */
  profile: Profile | null;
  /** Real monthly numbers from confirmed bank statements, if any. */
  actuals: Actuals | null;
  /** Quietly re-fetch actuals (e.g. after a statement is imported). */
  refreshActuals: () => Promise<void>;
  /** Where "Continue" should go. */
  resumeAt: string | null;
  sync: SyncState;

  mode: Mode;
  setMode: (m: Mode) => void;

  answer: (questionId: string, value: unknown) => void;
  /** Remember where the user is, so they can resume there. */
  setCursor: (questionId: string | null) => void;
  firstUnansweredIn: (section?: SectionId) => string | null;
  complete: () => Promise<void>;
};

const Ctx = createContext<OnboardingContextValue | null>(null);

type Tagged<T> = { userId: string; data: T };

/**
 * Onboarding state for the hub, question flow and summary.
 * Answers apply locally first (instant UI), are kept on the phone until the
 * server confirms them, and sync in the background one request at a time.
 */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { user, applyUser } = useAuth();
  const userId = user?.id ?? '';

  const [data, setData] = useState<Pick<OnboardingData, 'sections' | 'questions' | 'voiceEnabled'> | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [profile, setProfile] = useState<Profile | null>(null);
  const [actuals, setActuals] = useState<Actuals | null>(null);
  const [serverResume, setServerResume] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sync, setSync] = useState<SyncState>('saved');
  const [mode, setModeState] = useState<Mode>('type');
  const [reloadKey, setReloadKey] = useState(0);

  const pending = useRef<Answers>({});
  const cursor = useRef<string | null | undefined>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);
  const questionsRef = useRef<Question[]>([]);

  const persistPending = useCallback(() => storage.setPendingAnswers({ userId, data: pending.current } satisfies Tagged<Answers>), [userId]);

  /** One save request. Returns true if more is waiting and it's worth sending again. */
  const sendOnce = useCallback(async (): Promise<boolean> => {
    const batch = { ...pending.current };
    const cur = cursor.current;
    if (!Object.keys(batch).length && cur === undefined) return false;
    setSync('saving');
    try {
      const state = await onboardingService.save(batch, cur);
      // Clear only what we sent and hasn't changed since.
      for (const [id, v] of Object.entries(batch)) if (pending.current[id] === v) delete pending.current[id];
      if (cursor.current === cur) cursor.current = undefined;
      await persistPending();
      setAnswers(pruneAnswers(questionsRef.current, { ...state.answers, ...pending.current }));
      setProfile(state.profile);
      setServerResume(state.resumeAt);
      const more = Object.keys(pending.current).length > 0 || cursor.current !== undefined;
      setSync(more ? 'saving' : 'saved');
      return more;
    } catch (err) {
      if (err instanceof ApiError && !err.isNetwork && err.status === 400) {
        // The server rejected specific answers: drop them so the queue can't get stuck.
        for (const id of Object.keys(err.fields)) delete pending.current[id];
        await persistPending();
        setSync('saved');
        return Object.keys(pending.current).length > 0;
      }
      setSync('offline');
      return false;
    }
  }, [persistPending]);

  /** Send queued answers. Safe to call often: only one request runs at a time. */
  const flush = useCallback((): Promise<void> => {
    // Callers that arrive mid-save wait for the same run (it picks up their answers too).
    if (inFlight.current) return inFlight.current;
    const run = (async () => {
      try {
        // Keep going while answers arrive mid-save; stop on failure (retried on the next answer or reload).
        while (await sendOnce());
      } finally {
        inFlight.current = null;
      }
    })();
    inFlight.current = run;
    return run;
  }, [sendOnce]);

  // Load: server first; fall back to the cached copy when offline.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      const [cache, saved, savedMode] = await Promise.all([
        storage.getOnboardingCache<Tagged<OnboardingData>>(),
        storage.getPendingAnswers<Tagged<Answers>>(),
        storage.getAnswerMode(),
      ]);
      if (savedMode) setModeState(savedMode);
      pending.current = saved?.userId === userId ? saved.data : {};

      let base: OnboardingData | null = null;
      try {
        base = await onboardingService.get();
        await storage.setOnboardingCache({ userId, data: base } satisfies Tagged<OnboardingData>);
      } catch (err) {
        if (cache?.userId === userId) {
          base = cache.data;
          setSync('offline');
        } else if (!cancelled) {
          setLoadError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
        }
      }
      if (cancelled || !base) {
        if (!cancelled) setLoading(false);
        return;
      }
      questionsRef.current = base.questions;
      setData({ sections: base.sections, questions: base.questions, voiceEnabled: base.voiceEnabled });
      setAnswers(pruneAnswers(base.questions, { ...base.answers, ...pending.current }));
      setProfile(base.profile);
      setActuals(base.actuals ?? null);
      setServerResume(base.resumeAt);
      setLoading(false);
      if (Object.keys(pending.current).length) void flush();
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey, flush]);

  const answer = useCallback(
    (questionId: string, value: unknown) => {
      pending.current[questionId] = value;
      setAnswers((prev) => pruneAnswers(questionsRef.current, { ...prev, [questionId]: value }));
      void persistPending();
      void flush();
    },
    [flush, persistPending],
  );

  const setCursor = useCallback(
    (questionId: string | null) => {
      cursor.current = questionId;
      void flush();
    },
    [flush],
  );

  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    void storage.setAnswerMode(m);
  }, []);

  const complete = useCallback(async () => {
    await flush();
    if (Object.keys(pending.current).length) {
      throw new ApiError("Some answers haven't been saved yet. Check your connection and try again.", 0, 'network');
    }
    const { user: updated, profile: p, actuals: a } = await onboardingService.complete();
    setProfile(p);
    setActuals(a);
    await applyUser(updated);
  }, [flush, applyUser]);

  const refreshActuals = useCallback(async () => {
    try {
      const fresh = await onboardingService.get();
      setActuals(fresh.actuals ?? null);
    } catch {
      // Offline: keep what we have.
    }
  }, []);

  const sections = useMemo(() => data?.sections ?? [], [data]);
  const questions = useMemo(() => data?.questions ?? [], [data]);
  const progress = useMemo(() => computeProgress(sections, questions, answers), [sections, questions, answers]);
  const firstUnansweredIn = useCallback((section?: SectionId) => firstUnanswered(questions, answers, section), [questions, answers]);
  // Prefer the server's remembered spot if it's still unanswered; otherwise the first gap.
  const resumeAt = serverResume && !(serverResume in answers) ? serverResume : firstUnanswered(questions, answers);

  const value: OnboardingContextValue = {
    loading,
    loadError,
    reload: () => setReloadKey((k) => k + 1),
    sections,
    questions,
    voiceEnabled: data?.voiceEnabled ?? false,
    answers,
    progress,
    profile,
    actuals,
    refreshActuals,
    resumeAt,
    sync,
    mode,
    setMode,
    answer,
    setCursor,
    firstUnansweredIn,
    complete,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOnboarding() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useOnboarding must be used inside <OnboardingProvider>');
  return ctx;
}
