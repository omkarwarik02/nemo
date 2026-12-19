import type { Request, Response } from 'express';
import { notFound } from '../lib/errors.js';
import { FinancialProfileModel } from '../models/FinancialProfile.js';
import { StatementModel } from '../models/Statement.js';
import { TransactionModel, toPublicTransaction } from '../models/Transaction.js';
import { UserModel } from '../models/User.js';
import { statementActuals } from '../money/actuals.js';
import { questionById, type FinancialProfileData } from '../onboarding/questions.js';
import { actualInsights, estimateInsights, guessInsight } from '../dashboard/insights.js';
import { summariseMonths } from '../dashboard/months.js';
import { budgetStatus } from '../money/budget.js';
import { categoryById } from '../money/categories.js';
import { GoalModel } from '../models/Goal.js';
import { BudgetModel } from '../models/Budget.js';
import { monthOf, todayIso } from '../lib/dates.js';
import { toPublicGoal } from './goals.controller.js';
import type { Insight } from '../dashboard/insights.js';

const optionLabel = (qid: string, id: string) => {
  const q = questionById.get(qid);
  return (q && 'options' in q ? q.options.find((o) => o.id === id)?.label : undefined) ?? id;
};

/**
 * GET /dashboard: everything the home screen shows, computed from the user's
 * data. Actual figures come from confirmed transactions; estimates come from
 * onboarding answers and are labelled as such.
 */
export async function getDashboard(req: Request, res: Response) {
  const userId = req.userId!;
  const [user, profileDoc, txs, latestStatement, actuals, goalDocs, hasBudget] = await Promise.all([
    UserModel.findById(userId),
    FinancialProfileModel.findOne({ user: userId }).lean(),
    TransactionModel.find({ user: userId, status: 'confirmed', excluded: false }).sort({ date: -1, _id: -1 }),
    StatementModel.findOne({ user: userId, status: 'confirmed' }).sort({ periodTo: -1, createdAt: -1 }),
    statementActuals(userId),
    GoalModel.find({ user: userId }).sort({ completedAt: 1, createdAt: -1 }).limit(3),
    BudgetModel.exists({ user: userId }),
  ]);
  const budget = hasBudget ? await budgetStatus(userId, monthOf(todayIso())) : null;
  if (!user) throw notFound('Account not found.');

  const profile = (profileDoc?.profile ?? null) as FinancialProfileData | null;
  const rows = txs.map((t) => ({ date: t.date, amount: t.amount, type: t.type, category: t.category, merchant: t.merchant ?? '' }));
  const months = summariseMonths(rows);
  const hasActuals = months.length > 0;
  const answered = Object.keys((profileDoc?.answers as object) ?? {}).length > 0;

  const estimates =
    profile && (profile.income.totalMonthly !== null || profile.expenses.totalMonthly !== null)
      ? { incomeMonthly: profile.income.totalMonthly, spendingMonthly: profile.expenses.totalMonthly, leftMonthly: profile.estimatedLeftMonthly }
      : null;

  const insights = [...budgetInsights(budget), ...(hasActuals ? [...actualInsights(months, rows), guessInsight(profile, actuals)].filter((i) => i !== null) : estimateInsights(profile))];
  // Keep the guess-vs-reality one near the top: it's the most personal.
  insights.sort((a, b) => rank(a.id) - rank(b.id));

  // Bank balance: the latest statement's closing balance (or its last running balance).
  let balance: { amount: number; asOf: string; bank: string | null } | null = null;
  if (latestStatement) {
    const lastWithBalance = txs.find((t) => String(t.statement) === latestStatement.id && t.balance !== null);
    const amount = latestStatement.closingBalance ?? lastWithBalance?.balance ?? null;
    if (amount !== null) balance = { amount, asOf: latestStatement.periodTo ?? lastWithBalance?.date ?? '', bank: latestStatement.bank ?? null };
  }

  // Goals, with an honest "how long" for a purchase goal.
  const monthlyCapacity = actuals ? actuals.leftMonthly : (profile?.estimatedLeftMonthly ?? null);
  const purchase = profile?.purchaseGoal ?? null;
  const goals = {
    items: (profile?.goals ?? []).map((id) => ({ id, label: optionLabel('g.goals', id) })),
    purchase: purchase
      ? {
          what: purchase.what,
          target: purchase.target,
          monthlyCapacity,
          months: purchase.target && monthlyCapacity && monthlyCapacity > 0 ? Math.ceil(purchase.target / monthlyCapacity) : null,
          basis: actuals ? ('actual' as const) : ('estimate' as const),
        }
      : null,
  };

  res.json({
    state: hasActuals ? 'actuals' : answered ? 'estimates' : 'new',
    onboardingStatus: user.onboarding?.status ?? 'not_started',
    months,
    balance,
    savings: { current: profile?.savings.current ?? null },
    estimates,
    actuals,
    insights,
    goals,
    challenges: (profile?.challenges ?? []).filter((c) => c !== 'none').map((id) => ({ id, label: optionLabel('c.challenges', id) })),
    budget: budget && (budget.monthly !== null || budget.categories.length) ? budget : null,
    savingsGoals: goalDocs.map((g) => ({ ...toPublicGoal(g), contributions: [] })),
    recent: txs.slice(0, 6).map(toPublicTransaction),
    transactionCount: txs.length,
  });
}

const ORDER = ['budget-over', 'overspend', 'budget-cat-over', 'budget-near', 'est-short', 'guess', 'jump', 'kept', 'est-left', 'top', 'est-top', 'subs', 'food', 'cash', 'drop', 'est-save-first'];
const rank = (id: string) => (ORDER.indexOf(id) === -1 ? 99 : ORDER.indexOf(id));

const inr = (n: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(Math.abs(n)))}`;

/** This month against the user's own budget. */
function budgetInsights(b: Awaited<ReturnType<typeof budgetStatus>> | null): Insight[] {
  if (!b) return [];
  const out: Insight[] = [];
  if (b.monthly !== null && b.spent > b.monthly) {
    out.push({ id: 'budget-over', tone: 'warning', expression: 'concerned', title: `You're ${inr(b.spent - b.monthly)} over this month's budget`, body: `${inr(b.spent)} spent of ${inr(b.monthly)}. Let's see what can wait until next month.`, basis: 'actual' });
  } else if (b.monthly !== null && b.spent >= b.monthly * 0.85) {
    out.push({ id: 'budget-near', tone: 'warning', expression: 'thinking', title: `${inr(b.remaining ?? 0)} left in this month's budget`, body: `You've used ${Math.round((b.spent / b.monthly) * 100)}% with ${b.daysLeft} ${b.daysLeft === 1 ? 'day' : 'days'} to go.`, basis: 'actual' });
  }
  const over = b.categories.filter((c) => c.spent > c.limit);
  if (over.length) {
    const c = over[0];
    out.push({ id: 'budget-cat-over', tone: 'warning', expression: 'thinking', title: `${categoryById.get(c.category)?.label ?? c.category} is over budget`, body: `${inr(c.spent)} spent of ${inr(c.limit)} this month${over.length > 1 ? `, and ${over.length - 1} more ${over.length === 2 ? 'category is' : 'categories are'} over too` : ''}.`, basis: 'actual', category: c.category });
  }
  return out;
}
