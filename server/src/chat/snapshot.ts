import { FinancialProfileModel } from '../models/FinancialProfile.js';
import { GoalModel } from '../models/Goal.js';
import { StatementModel } from '../models/Statement.js';
import { TransactionModel } from '../models/Transaction.js';
import { UserModel } from '../models/User.js';
import { BudgetModel } from '../models/Budget.js';
import { summariseMonths, monthName, type MonthSummary } from '../dashboard/months.js';
import { statementActuals, type StatementActuals } from '../money/actuals.js';
import { budgetStatus } from '../money/budget.js';
import { categoryById } from '../money/categories.js';
import { monthOf, todayIso } from '../lib/dates.js';
import { questionById, type FinancialProfileData } from '../onboarding/questions.js';
import { toPublicGoal } from '../controllers/goals.controller.js';

const label = (id: string) => categoryById.get(id)?.label ?? id;
const optionLabel = (qid: string, id: string) => {
  const q = questionById.get(qid);
  return (q && 'options' in q ? q.options.find((o) => o.id === id)?.label : undefined) ?? id;
};
const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

export type Merchant = { name: string; category: string; count: number; total: number };

/**
 * Everything Nemo knows about the user's money, gathered once per message.
 * Every number here comes from their data: confirmed transactions (actual)
 * or their onboarding answers (estimate). Nothing is generated.
 */
export async function buildSnapshot(userId: string) {
  const today = todayIso();
  const [user, profileDoc, txs, latestStatement, actuals, goals, hasBudget] = await Promise.all([
    UserModel.findById(userId).lean(),
    FinancialProfileModel.findOne({ user: userId }).lean(),
    TransactionModel.find({ user: userId, status: 'confirmed', excluded: false }).sort({ date: -1, _id: -1 }).lean(),
    StatementModel.findOne({ user: userId, status: 'confirmed' }).sort({ periodTo: -1, createdAt: -1 }).lean(),
    statementActuals(userId),
    GoalModel.find({ user: userId }).sort({ completedAt: 1, createdAt: -1 }),
    BudgetModel.exists({ user: userId }),
  ]);
  const budget = hasBudget ? await budgetStatus(userId, monthOf(today)) : null;
  const profile = (profileDoc?.profile ?? null) as FinancialProfileData | null;

  const rows = txs.map((t) => ({ date: t.date, amount: t.amount, type: t.type, category: t.category, merchant: t.merchant ?? '' }));
  const months = summariseMonths(rows, new Date(), 6);

  // Who the money goes to, over the last ~90 days of data.
  const latest = txs[0]?.date;
  const since = latest ? new Date(Date.parse(latest) - 90 * 86400000).toISOString().slice(0, 10) : '';
  const merchants = new Map<string, Merchant>();
  for (const t of txs) {
    if (t.date < since || t.type !== 'debit' || categoryById.get(t.category)?.kind !== 'expense') continue;
    const name = t.merchant && t.merchant !== 'unknown' ? titleCase(t.merchant) : t.source === 'manual' ? t.description : '';
    if (!name) continue;
    const m = merchants.get(name) ?? { name, category: t.category, count: 0, total: 0 };
    m.count++;
    m.total = Math.round((m.total + t.amount) * 100) / 100;
    merchants.set(name, m);
  }
  const topMerchants = [...merchants.values()].sort((a, b) => b.total - a.total).slice(0, 12);
  const subscriptions = [...merchants.values()].filter((m) => m.category === 'subscriptions');

  let balance: { amount: number; asOf: string } | null = null;
  if (latestStatement?.closingBalance != null) balance = { amount: latestStatement.closingBalance, asOf: latestStatement.periodTo ?? '' };

  return {
    today,
    firstName: (user?.name ?? '').split(/\s+/)[0] ?? '',
    currency: 'INR',
    profile,
    profileLabels: profile
      ? {
          goals: profile.goals.map((g) => optionLabel('g.goals', g)),
          challenges: profile.challenges.filter((c) => c !== 'none').map((c) => optionLabel('c.challenges', c)),
          employment: profile.personal.employment ? optionLabel('p.employment', profile.personal.employment) : null,
        }
      : null,
    months,
    actuals,
    balance,
    budget: budget && (budget.monthly !== null || budget.categories.length) ? budget : null,
    goals: goals.map((g) => ({ ...toPublicGoal(g), contributions: [] })),
    topMerchants,
    subscriptions,
    recent: txs.slice(0, 12).map((t) => ({ date: t.date, amount: t.amount, type: t.type, category: t.category, name: t.merchant && t.merchant !== 'unknown' ? titleCase(t.merchant) : t.description })),
    transactionCount: txs.length,
  };
}

export type Snapshot = Awaited<ReturnType<typeof buildSnapshot>>;

const inr = (n: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n))}`;

function monthLine(m: MonthSummary) {
  const cats = m.byCategory
    .slice(0, 8)
    .map((c) => `${label(c.category)} ${inr(c.total)}`)
    .join(', ');
  return `- ${monthName(m.key)} ${m.key.slice(0, 4)}${m.partial ? ' (partial month)' : ''}: in ${inr(m.income)}, spent ${inr(m.spent)}, saved/invested ${inr(m.saved)}, left ${inr(m.left)}. Top spending: ${cats || 'none'}.`;
}

function actualsLines(a: StatementActuals) {
  return `Monthly averages from bank statements (${a.from} to ${a.to}, ${a.months} months, ${a.transactionCount} transactions): income ${inr(a.incomeMonthly)}, spending ${inr(a.spendingMonthly)}, saving ${inr(a.savingMonthly)}, left over ${inr(a.leftMonthly)}.`;
}

/** The snapshot as compact text for the model. Labelled ACTUAL vs ESTIMATE throughout. */
export function snapshotText(s: Snapshot) {
  const out: string[] = [`Today: ${s.today}. User's first name: ${s.firstName || 'unknown'}. Currency: Indian rupees (₹).`];

  if (s.months.length) {
    out.push('', 'ACTUAL MONTHS (from confirmed bank statements and manual entries):', ...s.months.map(monthLine));
  } else out.push('', 'No actual transactions yet (no statement imported, nothing added manually).');
  if (s.actuals) out.push(actualsLines(s.actuals));
  if (s.balance) out.push(`Bank balance: ${inr(s.balance.amount)} as of ${s.balance.asOf} (closing balance of the latest statement; it may have changed since).`);

  if (s.topMerchants.length) out.push('', 'TOP PLACES MONEY WENT (last 90 days of data, ACTUAL):', ...s.topMerchants.map((m) => `- ${m.name} (${label(m.category)}): ${inr(m.total)} over ${m.count} payment${m.count === 1 ? '' : 's'}`));
  if (s.subscriptions.length) out.push(`Subscriptions seen: ${s.subscriptions.map((m) => `${m.name} ${inr(m.total)}`).join(', ')}.`);

  if (s.budget) {
    const b = s.budget;
    out.push('', `BUDGET THIS MONTH (${monthName(b.month)}, ${b.daysLeft} days left):`);
    if (b.monthly !== null) out.push(`- Monthly budget ${inr(b.monthly)}, spent ${inr(b.spent)}, remaining ${inr(b.remaining ?? 0)}${b.perDay !== null ? `, about ${inr(b.perDay)} a day` : ''}.`);
    for (const c of b.categories) out.push(`- ${label(c.category)}: limit ${inr(c.limit)}, spent ${inr(c.spent)}.`);
  } else out.push('', 'No budget set.');

  if (s.goals.length) {
    out.push('', 'SAVINGS GOALS:');
    for (const g of s.goals) out.push(`- ${g.name}: saved ${inr(g.saved)} of ${inr(g.target)} (${Math.floor(g.progress * 100)}%)${g.targetDate ? `, target date ${g.targetDate}` : ''}${g.perMonthNeeded ? `, needs about ${inr(g.perMonthNeeded)}/month` : ''}${g.completedAt ? ', REACHED' : ''}.`);
  }

  const p = s.profile;
  if (p) {
    out.push('', 'SELF-REPORTED PROFILE (ESTIMATES the user gave during setup, not verified):');
    if (s.profileLabels?.employment) out.push(`- Work: ${s.profileLabels.employment}${p.personal.occupation ? ` (${p.personal.occupation})` : ''}; age ${p.personal.ageRange ?? 'unknown'}.`);
    if (p.income.totalMonthly !== null) out.push(`- Income about ${inr(p.income.totalMonthly)}/month.`);
    if (p.expenses.totalMonthly !== null) {
      const parts = Object.entries(p.expenses)
        .filter(([k, v]) => k !== 'totalMonthly' && typeof v === 'number' && v > 0)
        .map(([k, v]) => `${k} ${inr(v as number)}`);
      out.push(`- Spending about ${inr(p.expenses.totalMonthly)}/month: ${parts.join(', ')}.`);
    }
    if (p.savings.current !== null) out.push(`- Savings: about ${inr(p.savings.current)}.`);
    if (p.savings.debt.has) out.push(`- Debt: ${p.savings.debt.total !== null ? inr(p.savings.debt.total) : 'amount unknown'} total, ${p.savings.debt.monthlyRepayments !== null ? inr(p.savings.debt.monthlyRepayments) : 'unknown'}/month repayments.`);
    if (p.estimatedLeftMonthly !== null) out.push(`- Estimated left each month: ${inr(p.estimatedLeftMonthly)}.`);
    if (s.profileLabels?.goals.length) out.push(`- Goals: ${s.profileLabels.goals.join(', ')}.`);
    if (p.purchaseGoal) out.push(`- Saving for: ${p.purchaseGoal.what}${p.purchaseGoal.target ? ` (${inr(p.purchaseGoal.target)})` : ''}.`);
    if (s.profileLabels?.challenges.length) out.push(`- Says they struggle with: ${s.profileLabels.challenges.join(', ')}.`);
  } else out.push('', 'No money profile yet.');

  if (s.recent.length) out.push('', 'MOST RECENT TRANSACTIONS:', ...s.recent.map((t) => `- ${t.date} ${t.type === 'credit' ? '+' : '-'}${inr(t.amount)} ${t.name} (${label(t.category)})`));
  return out.join('\n');
}

/** Every amount in the snapshot text, for checking that figures the model shows are real. */
export function knownAmounts(text: string) {
  const set = new Set<number>();
  for (const m of text.matchAll(/₹([\d,]+)/g)) set.add(Number(m[1].replace(/,/g, '')));
  return set;
}
