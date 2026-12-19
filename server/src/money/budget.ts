import { addMonths, daysInMonth, monthOf, todayIso } from '../lib/dates.js';
import { categoryById, type CategoryId } from './categories.js';
import { BudgetModel } from '../models/Budget.js';
import { FinancialProfileModel } from '../models/FinancialProfile.js';
import { TransactionModel } from '../models/Transaction.js';
import type { FinancialProfileData } from '../onboarding/questions.js';

/** Spending (not saving or transfers) per category for one month. */
export async function spendingByCategory(userId: string, month: string) {
  const txs = await TransactionModel.find({ user: userId, status: 'confirmed', excluded: false, type: 'debit', date: { $gte: `${month}-01`, $lte: `${month}-31` } })
    .select('amount category')
    .lean();
  const by = new Map<string, number>();
  for (const t of txs) {
    if (categoryById.get(t.category)?.kind !== 'expense') continue;
    by.set(t.category, (by.get(t.category) ?? 0) + t.amount);
  }
  return by;
}

const roundUp = (n: number) => (n >= 5000 ? Math.ceil(n / 1000) * 1000 : n >= 500 ? Math.ceil(n / 100) * 100 : Math.ceil(n / 50) * 50);

// Onboarding spending answers → categories.
const PROFILE_TO_CATEGORY: Record<string, CategoryId> = {
  housing: 'housing',
  groceries: 'groceries',
  transport: 'transport',
  utilities: 'bills',
  shopping: 'shopping',
  entertainment: 'food',
  subscriptions: 'subscriptions',
  healthcare: 'health',
  other: 'other',
};

/**
 * Starting points for limits: the average of the last full months with data
 * (up to 3), or the user's own onboarding estimates. Rounded up a little, and
 * always labelled with where they came from.
 */
export async function budgetSuggestions(userId: string, currentMonth: string) {
  const months: Map<string, number>[] = [];
  for (let i = 1; i <= 6 && months.length < 3; i++) {
    const m = await spendingByCategory(userId, addMonths(currentMonth, -i));
    if (m.size) months.push(m);
  }
  if (months.length) {
    const totals = new Map<string, number>();
    for (const m of months) for (const [k, v] of m) totals.set(k, (totals.get(k) ?? 0) + v);
    const categories = Object.fromEntries([...totals].map(([k, v]) => [k, roundUp(v / months.length)]).filter(([, v]) => (v as number) >= 100));
    const monthly = roundUp([...totals.values()].reduce((a, b) => a + b, 0) / months.length);
    return { source: 'statements' as const, months: months.length, monthly, categories };
  }
  const doc = await FinancialProfileModel.findOne({ user: userId }).lean();
  const p = doc?.profile as FinancialProfileData | undefined;
  if (p?.expenses.totalMonthly) {
    const categories: Record<string, number> = {};
    for (const [k, v] of Object.entries(p.expenses)) {
      const cat = PROFILE_TO_CATEGORY[k];
      if (cat && typeof v === 'number' && v > 0) categories[cat] = (categories[cat] ?? 0) + roundUp(v);
    }
    return { source: 'answers' as const, months: 0, monthly: roundUp(p.expenses.totalMonthly), categories };
  }
  return null;
}

/** Budget vs spending for a month, with what's left per day if it's the current month. */
export async function budgetStatus(userId: string, month: string) {
  const [budget, spent] = await Promise.all([BudgetModel.findOne({ user: userId }), spendingByCategory(userId, month)]);
  const limits = Object.fromEntries(budget?.categories ?? new Map()) as Record<string, number>;
  const totalSpent = Math.round([...spent.values()].reduce((a, b) => a + b, 0) * 100) / 100;
  const monthly = budget?.monthly ?? null;

  const today = todayIso();
  const isCurrent = monthOf(today) === month;
  const daysLeft = isCurrent ? daysInMonth(month) - Number(today.slice(8, 10)) + 1 : 0;
  const remaining = monthly !== null ? Math.round((monthly - totalSpent) * 100) / 100 : null;

  const categories = Object.entries(limits)
    .map(([category, limit]) => ({ category, limit, spent: Math.round((spent.get(category) ?? 0) * 100) / 100 }))
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit);

  return {
    month,
    isCurrent,
    daysLeft,
    monthly,
    spent: totalSpent,
    remaining,
    perDay: isCurrent && remaining !== null && remaining > 0 && daysLeft > 0 ? Math.floor(remaining / daysLeft) : null,
    categories,
    /** Spending in categories without a limit, so nothing goes unseen. */
    unbudgeted: [...spent.entries()].filter(([c]) => !(c in limits)).map(([category, s]) => ({ category, spent: Math.round(s * 100) / 100 })).sort((a, b) => b.spent - a.spent),
  };
}
