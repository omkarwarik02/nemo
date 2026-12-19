import { BudgetModel } from '../models/Budget.js';
import { GoalModel } from '../models/Goal.js';
import { TransactionModel } from '../models/Transaction.js';
import { UserModel } from '../models/User.js';
import { budgetStatus } from '../money/budget.js';
import { categoryById } from '../money/categories.js';
import { addMonths, daysInMonth, monthOf, todayIso } from '../lib/dates.js';

/**
 * What's worth telling the user right now, from their own data. Each alert
 * has a stable id (e.g. one per category per month) so the phone shows it
 * once. The phone turns these into local notifications.
 */
export type Alert = { id: string; kind: 'budget' | 'goals' | 'spending'; title: string; body: string; url: string };

const inr = (n: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(Math.abs(n)))}`;
const label = (id: string) => categoryById.get(id)?.label ?? id;

export async function currentAlerts(userId: string): Promise<Alert[]> {
  const user = await UserModel.findById(userId).lean();
  if (!user) return [];
  const prefs = { budget: true, goals: true, spending: true, ...(user.notifications ?? {}) };
  const today = todayIso();
  const month = monthOf(today);
  const out: Alert[] = [];

  if (prefs.budget && (await BudgetModel.exists({ user: userId }))) {
    const b = await budgetStatus(userId, month);
    if (b.monthly !== null && b.monthly > 0) {
      const ratio = b.spent / b.monthly;
      if (ratio > 1) out.push({ id: `budget-${month}-over`, kind: 'budget', title: 'You’ve gone over this month’s budget', body: `${inr(b.spent)} spent of ${inr(b.monthly)}, with ${b.daysLeft} days to go. Let’s keep the rest light.`, url: '/money?tab=budgets' });
      else if (ratio >= 0.85) out.push({ id: `budget-${month}-85`, kind: 'budget', title: `${inr(b.remaining ?? 0)} left in your budget`, body: `You’ve used ${Math.round(ratio * 100)}% of this month’s budget with ${b.daysLeft} days to go.`, url: '/money?tab=budgets' });
    }
    for (const c of b.categories) {
      if (c.limit <= 0) continue;
      const r = c.spent / c.limit;
      if (r > 1) out.push({ id: `cat-${c.category}-${month}-over`, kind: 'budget', title: `${label(c.category)} is over budget`, body: `${inr(c.spent)} spent of ${inr(c.limit)} this month.`, url: '/money?tab=budgets' });
      else if (r >= 0.85) out.push({ id: `cat-${c.category}-${month}-85`, kind: 'budget', title: `${label(c.category)} is nearly at its limit`, body: `${inr(c.limit - c.spent)} left of ${inr(c.limit)} this month.`, url: '/money?tab=budgets' });
    }
  }

  if (prefs.goals) {
    const goals = await GoalModel.find({ user: userId });
    for (const g of goals) {
      const p = g.saved / g.target;
      const milestone = p >= 1 ? 100 : p >= 0.75 ? 75 : p >= 0.5 ? 50 : 0;
      if (!milestone) continue;
      out.push({
        id: `goal-${g.id}-${milestone}`,
        kind: 'goals',
        title: milestone === 100 ? `You reached ${g.name}! 🎉`.replace(' 🎉', '') : `${g.name} is ${milestone}% there`,
        body: milestone === 100 ? `${inr(g.target)} saved. That took real discipline.` : `${inr(g.saved)} of ${inr(g.target)} saved. ${inr(g.target - g.saved)} to go.`,
        url: `/goals/${g.id}`,
      });
    }
  }

  // Spending running hot: this month so far vs a typical month up to the same day.
  if (prefs.spending) {
    const start = `${addMonths(month, -3)}-01`;
    const txs = await TransactionModel.find({ user: userId, status: 'confirmed', excluded: false, type: 'debit', date: { $gte: start } }).select('date amount category').lean();
    const spend = (from: string, to: string) => txs.filter((t) => t.date >= from && t.date <= to && categoryById.get(t.category)?.kind === 'expense').reduce((a, t) => a + t.amount, 0);
    const day = Number(today.slice(8, 10));
    const sofar = spend(`${month}-01`, today);
    const previous = [1, 2, 3]
      .map((i) => addMonths(month, -i))
      .map((m) => ({ m, total: spend(`${m}-01`, `${m}-31`) }))
      .filter((x) => x.total > 0);
    if (previous.length && day >= 5) {
      const typical = previous.reduce((a, x) => a + x.total, 0) / previous.length;
      const byNow = typical * (day / daysInMonth(month));
      if (sofar > byNow * 1.25 && sofar - byNow > 2000) {
        const week = Math.ceil(day / 7);
        out.push({ id: `spend-${month}-w${week}`, kind: 'spending', title: 'Spending is running ahead this month', body: `${inr(sofar)} so far, about ${inr(sofar - byNow)} more than usual by this point.`, url: '/money' });
      }
    }
  }
  return out;
}
