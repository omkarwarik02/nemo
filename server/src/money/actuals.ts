import { categoryById, type ProfileKey } from './categories.js';
import { TransactionModel } from '../models/Transaction.js';

const DAYS_PER_MONTH = 30.44;

/**
 * Monthly averages from the user's confirmed statement transactions: the
 * "actual" side of the profile, shown next to the self-reported estimates.
 * Returns null when there's no confirmed statement yet.
 */
export async function statementActuals(userId: string) {
  const txs = await TransactionModel.find({ user: userId, source: 'statement', status: 'confirmed', excluded: false })
    .select('date amount type category')
    .lean();
  if (!txs.length) return null;

  const dates = txs.map((t) => t.date).sort();
  const from = dates[0];
  const to = dates[dates.length - 1];
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  // Statements usually cover whole months; the last transaction rarely falls on the 30th.
  // Within ~6 days of a whole number of months, use it; otherwise use the exact fraction.
  const raw = days / DAYS_PER_MONTH;
  const whole = Math.round(raw);
  const months = whole >= 1 && Math.abs(raw - whole) <= 0.2 ? whole : Math.max(1, Math.round(raw * 10) / 10);

  let income = 0;
  let spending = 0;
  let saving = 0;
  const byKey: Partial<Record<ProfileKey, number>> = {};
  for (const t of txs) {
    const cat = categoryById.get(t.category);
    if (!cat || cat.kind === 'transfer') continue;
    if (t.type === 'credit') {
      if (cat.kind === 'income') income += t.amount;
      continue;
    }
    if (cat.kind === 'saving') {
      saving += t.amount;
      continue;
    }
    spending += t.amount;
    if (cat.profileKey) byKey[cat.profileKey] = (byKey[cat.profileKey] ?? 0) + t.amount;
  }

  const perMonth = (n: number) => Math.round(n / months);
  return {
    source: 'statement' as const,
    from,
    to,
    months,
    transactionCount: txs.length,
    incomeMonthly: perMonth(income),
    spendingMonthly: perMonth(spending),
    savingMonthly: perMonth(saving),
    /** Spending per onboarding category ("repayments" = loans & EMIs). */
    byCategory: Object.fromEntries(Object.entries(byKey).map(([k, v]) => [k, perMonth(v)])) as Partial<Record<ProfileKey, number>>,
    leftMonthly: perMonth(income - spending - saving),
  };
}

export type StatementActuals = NonNullable<Awaited<ReturnType<typeof statementActuals>>>;
