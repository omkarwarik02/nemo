import { api } from '@/lib/api';
import type { User } from '@/services/auth';

/* Types mirror server/src/onboarding/questions.ts (the server owns the definitions). */

export type SectionId = 'personal' | 'income' | 'spending' | 'savings' | 'goals' | 'challenges';
export type Section = { id: SectionId; title: string; intro: string; done: string };
export type Option = { id: string; label: string };
export type AmountFieldDef = { id: string; label: string; hint?: string; perMonth?: boolean };

type Base = {
  id: string;
  section: SectionId;
  label: string;
  prompt: string;
  help?: string;
  when?: { q: string; in?: string[]; notIn?: string[]; includes?: string };
  skipLabel?: string;
};

export type Question =
  | (Base & { kind: 'choice'; options: Option[] })
  | (Base & { kind: 'multi'; options: Option[]; exclusive?: string })
  | (Base & { kind: 'amount'; placeholder?: string; periods?: boolean; zeroOption?: string })
  | (Base & { kind: 'amounts'; fields: AmountFieldDef[] })
  | (Base & { kind: 'text'; placeholder?: string })
  | (Base & { kind: 'toggleAmounts'; yesLabel: string; noLabel: string; fields: AmountFieldDef[] })
  | (Base & { kind: 'textAmount'; placeholder?: string; amountLabel: string });

export type Answers = Record<string, unknown>;
export type SectionStatus = 'not_started' | 'in_progress' | 'done';
export type Progress = { id: SectionId; answered: number; total: number; status: SectionStatus }[];

export type Profile = {
  source: 'self_reported';
  personal: { ageRange: string | null; employment: string | null; occupation: string | null };
  income: {
    primaryMonthly: number | null;
    enteredAs: { amount: number; period: 'month' | 'year' } | null;
    frequency: string | null;
    primarySource: string | null;
    additional: { source: string; monthly: number }[];
    totalMonthly: number | null;
  };
  expenses: Record<'housing' | 'groceries' | 'transport' | 'utilities' | 'shopping' | 'entertainment' | 'subscriptions' | 'healthcare' | 'other' | 'totalMonthly', number | null>;
  savings: {
    current: number | null;
    debt: { has: boolean | null; total: number | null; monthlyRepayments: number | null };
    commitments: { has: boolean | null; monthly: number | null; breakdown: Record<string, number> };
  };
  goals: string[];
  purchaseGoal: { what: string; target: number | null } | null;
  challenges: string[];
  estimatedLeftMonthly: number | null;
};

export type OnboardingState = {
  answers: Answers;
  progress: Progress;
  resumeAt: string | null;
  profile: Profile | null;
  status: User['onboarding']['status'];
};

/** Monthly averages from confirmed bank statements: real numbers, shown beside the estimates. */
export type Actuals = {
  source: 'statement';
  from: string;
  to: string;
  months: number;
  transactionCount: number;
  incomeMonthly: number;
  spendingMonthly: number;
  savingMonthly: number;
  byCategory: Partial<Record<'housing' | 'groceries' | 'transport' | 'utilities' | 'shopping' | 'entertainment' | 'subscriptions' | 'healthcare' | 'other' | 'repayments', number>>;
  leftMonthly: number;
};

export type OnboardingData = OnboardingState & { sections: Section[]; questions: Question[]; voiceEnabled: boolean; actuals: Actuals | null };

export type VoiceResult = { transcript: string } & ({ understood: true; value: unknown } | { understood: false; clarification: string });

export const onboardingService = {
  get: () => api<OnboardingData>('/onboarding'),
  save: (answers: Answers, cursor?: string | null) => api<OnboardingState>('/onboarding/answers', { method: 'PUT', body: { answers, cursor } }),
  complete: () => api<{ user: User; profile: Profile; actuals: Actuals | null }>('/onboarding/complete', { method: 'POST' }),

  voiceAnswer(questionId: string, uri: string) {
    const form = new FormData();
    form.append('questionId', questionId);
    // React Native's FormData accepts a file descriptor object for uploads.
    form.append('audio', { uri, name: 'answer.m4a', type: 'audio/m4a' } as unknown as Blob);
    return api<VoiceResult>('/voice/answer', { method: 'POST', body: form });
  },
};

/* ---------- Flow rules (same logic as the server, for instant UI) ---------- */

export function isApplicable(q: Question, answers: Answers): boolean {
  if (!q.when) return true;
  const other = answers[q.when.q];
  if (q.when.includes) return Array.isArray(other) && other.includes(q.when.includes);
  if (typeof other !== 'string') return !q.when.in;
  if (q.when.in) return q.when.in.includes(other);
  if (q.when.notIn) return !q.when.notIn.includes(other);
  return true;
}

export function pruneAnswers(questions: Question[], answers: Answers): Answers {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const out: Answers = {};
  for (const [id, v] of Object.entries(answers)) {
    const q = byId.get(id);
    if (q && isApplicable(q, answers)) out[id] = v;
  }
  return out;
}

export function computeProgress(sections: Section[], questions: Question[], answers: Answers): Progress {
  return sections.map((s) => {
    const qs = questions.filter((q) => q.section === s.id && isApplicable(q, answers));
    const answered = qs.filter((q) => q.id in answers).length;
    const status: SectionStatus = answered === 0 ? 'not_started' : answered >= qs.length ? 'done' : 'in_progress';
    return { id: s.id, answered, total: qs.length, status };
  });
}

export function firstUnanswered(questions: Question[], answers: Answers, section?: SectionId): string | null {
  return questions.find((q) => (!section || q.section === section) && isApplicable(q, answers) && !(q.id in answers))?.id ?? null;
}
