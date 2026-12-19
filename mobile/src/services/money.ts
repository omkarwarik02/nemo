import { api } from '@/lib/api';
import type { StatementSummary, Transaction, TxType } from '@/services/statements';

/* Mirrors server/src/controllers/{transactions,budgets,goals}.controller.ts */

export type Recurrence = 'once' | 'weekly' | 'monthly' | 'yearly';
export type MoneyTransaction = Transaction & { recurrence: Recurrence };

export type TransactionInput = {
  type: TxType;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  description: string;
  recurrence: Recurrence;
};

export type MonthTransactions = { month: string; months: string[]; summary: StatementSummary; transactions: MoneyTransaction[] };

export type BudgetSuggestions = { source: 'statements' | 'answers'; months: number; monthly: number; categories: Record<string, number> } | null;
export type BudgetStatus = {
  month: string;
  isCurrent: boolean;
  daysLeft: number;
  monthly: number | null;
  spent: number;
  remaining: number | null;
  perDay: number | null;
  categories: { category: string; limit: number; spent: number }[];
  unbudgeted: { category: string; spent: number }[];
  suggestions?: BudgetSuggestions;
};
export type BudgetInput = { monthly: number | null; categories: Record<string, number> };

export type Contribution = { id: string; amount: number; date: string; note: string };
export type Goal = {
  id: string;
  name: string;
  target: number;
  saved: number;
  remaining: number;
  progress: number;
  targetDate: string | null;
  color: string;
  perMonthNeeded: number | null;
  monthsLeft: number | null;
  completedAt: string | null;
  createdAt: string;
  contributions: Contribution[];
};
export type GoalInput = { name: string; target: number; targetDate: string | null; saved?: number };

export const moneyService = {
  month: (month: string) => api<MonthTransactions>(`/transactions?month=${month}`),
  create: (input: TransactionInput) => api<{ transaction: MoneyTransaction }>('/transactions', { method: 'POST', body: input }).then((r) => r.transaction),
  update: (id: string, input: Partial<TransactionInput>) => api<{ transaction: MoneyTransaction }>(`/transactions/${id}`, { method: 'PATCH', body: input }).then((r) => r.transaction),
  get: (id: string) => api<{ transaction: MoneyTransaction }>(`/transactions/${id}`).then((r) => r.transaction),
  remove: (id: string) => api<void>(`/transactions/${id}`, { method: 'DELETE' }),

  budget: (month?: string) => api<BudgetStatus>(`/budget${month ? `?month=${month}` : ''}`),
  saveBudget: (input: BudgetInput) => api<BudgetStatus>('/budget', { method: 'PUT', body: input }),

  goals: () => api<{ goals: Goal[] }>('/goals').then((r) => r.goals),
  goal: (id: string) => api<{ goal: Goal }>(`/goals/${id}`).then((r) => r.goal),
  createGoal: (input: GoalInput) => api<{ goal: Goal }>('/goals', { method: 'POST', body: input }).then((r) => r.goal),
  updateGoal: (id: string, input: Partial<GoalInput>) => api<{ goal: Goal }>(`/goals/${id}`, { method: 'PATCH', body: input }).then((r) => r.goal),
  removeGoal: (id: string) => api<void>(`/goals/${id}`, { method: 'DELETE' }),
  contribute: (id: string, amount: number, note = '') =>
    api<{ goal: Goal; justCompleted: boolean }>(`/goals/${id}/contributions`, { method: 'POST', body: { amount, note } }),
};

/** Local calendar helpers (dates are plain YYYY-MM-DD strings, no timezones). */
const pad = (n: number) => String(n).padStart(2, '0');
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const currentMonth = () => todayIso().slice(0, 7);
export function shiftMonth(key: string, n: number) {
  const d = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function shiftDay(iso: string, n: number) {
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function dayLabel(iso: string) {
  const t = todayIso();
  if (iso === t) return 'Today';
  if (iso === shiftDay(t, -1)) return 'Yesterday';
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== t.slice(0, 4) ? { year: 'numeric' } : {}) });
}
export const recurrenceLabel: Record<Recurrence, string> = { once: 'Just once', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' };
