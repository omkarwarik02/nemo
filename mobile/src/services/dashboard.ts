import { api } from '@/lib/api';
import type { Actuals } from '@/services/onboarding';
import type { Transaction } from '@/services/statements';
import type { BudgetStatus, Goal } from '@/services/money';

/* Mirrors server/src/controllers/dashboard.controller.ts */

export type MonthSummary = {
  key: string; // YYYY-MM
  income: number;
  spent: number;
  saved: number;
  left: number;
  byCategory: { category: string; total: number; count: number }[];
  count: number;
  partial: boolean;
};

export type Insight = {
  id: string;
  tone: 'positive' | 'neutral' | 'warning';
  expression: 'happy' | 'thinking' | 'concerned' | 'celebrating' | 'idle';
  title: string;
  body: string;
  basis: 'actual' | 'estimate';
  category?: string;
};

export type Dashboard = {
  state: 'new' | 'estimates' | 'actuals';
  onboardingStatus: 'not_started' | 'in_progress' | 'completed';
  months: MonthSummary[];
  balance: { amount: number; asOf: string; bank: string | null } | null;
  savings: { current: number | null };
  estimates: { incomeMonthly: number | null; spendingMonthly: number | null; leftMonthly: number | null } | null;
  actuals: Actuals | null;
  insights: Insight[];
  goals: {
    items: { id: string; label: string }[];
    purchase: { what: string; target: number | null; monthlyCapacity: number | null; months: number | null; basis: 'actual' | 'estimate' } | null;
  };
  challenges: { id: string; label: string }[];
  /** This month against the user's budget; null when no budget is set. */
  budget: BudgetStatus | null;
  savingsGoals: Goal[];
  recent: Transaction[];
  transactionCount: number;
};

export const dashboardService = {
  get: () => api<Dashboard>('/dashboard'),
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (key: string) => MONTHS[Number(key.slice(5, 7)) - 1];
export const monthShort = (key: string) => monthName(key).slice(0, 3);
