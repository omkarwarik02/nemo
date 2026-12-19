import { router, type Href } from 'expo-router';
import type { User } from '@/services/auth';

/**
 * Where the app goes between its main areas. Kept in one place so later
 * modules only change these lines.
 */
export const flow = {
  intro: '/intro' as Href,
  afterIntro: '/sign-up' as Href,
  signUp: '/sign-up' as Href,
  signIn: '/sign-in' as Href,
  home: '/home' as Href,
  onboarding: '/onboarding' as Href,
  onboardingSummary: '/onboarding/summary' as Href,
  statements: '/statements' as Href,
  statement: (id: string) => ({ pathname: '/statements/[id]', params: { id } }) as Href,
  money: '/money' as Href,
  profile: '/profile' as Href,
  /** Add (no id) or edit a transaction. `type` preselects money in / out. */
  addTransaction: (params: { type?: 'debit' | 'credit'; date?: string } = {}) => ({ pathname: '/transaction', params }) as Href,
  editTransaction: (id: string) => ({ pathname: '/transaction', params: { id } }) as Href,
  budget: '/budget' as Href,
  newGoal: '/goals/new' as Href,
  /** New goal prefilled (e.g. the purchase from onboarding). */
  newGoalFor: (name: string, target: number | null) => ({ pathname: '/goals/new', params: { name, target: target ? String(target) : '' } }) as Href,
  editGoal: (id: string) => ({ pathname: '/goals/new', params: { id } }) as Href,
  nemo: '/nemo' as Href,
  /** Open a chat; 'new' starts one, optionally sending `q` straight away. */
  chat: (id: string, q?: string) => ({ pathname: '/chat/[id]', params: { id, ...(q && { q }) } }) as Href,
  moneyTab: (tab: 'activity' | 'budgets' | 'goals') => ({ pathname: '/money', params: { tab } }) as Href,
  goal: (id: string) => ({ pathname: '/goals/[id]', params: { id } }) as Href,

  /** Signed-in landing: finish onboarding first, then home. */
  homeFor(user: Pick<User, 'onboarding'> | null | undefined): Href {
    return user?.onboarding.status === 'completed' ? flow.home : flow.onboarding;
  },
};

/** Close a pushed screen; if it was opened directly (deep link), land somewhere sensible. */
export function goBack(fallback: Href = flow.home) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
