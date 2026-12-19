import { categoryById } from '../money/categories.js';
import type { FinancialProfileData } from '../onboarding/questions.js';
import type { StatementActuals } from '../money/actuals.js';
import { monthName, type MonthSummary, type TxRow } from './months.js';

/**
 * Things Nemo noticed. Deterministic and built only from the user's own
 * numbers: no AI writes a figure here. Each comes with the mood Nemo shows
 * while saying it. Ordered by how much it matters.
 */
export type Insight = {
  id: string;
  tone: 'positive' | 'neutral' | 'warning';
  expression: 'happy' | 'thinking' | 'concerned' | 'celebrating' | 'idle';
  title: string;
  body: string;
  /** Whether the figures come from real transactions or from onboarding answers. */
  basis: 'actual' | 'estimate';
  category?: string;
};

const inr = (n: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(Math.abs(n)))}`;
const label = (id: string) => categoryById.get(id)?.label ?? id;
const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
const pct = (n: number) => `${Math.round(n * 100)}%`;

export function actualInsights(months: MonthSummary[], txs: TxRow[]): Insight[] {
  const out: Insight[] = [];
  const latest = [...months].reverse().find((m) => m.count > 0);
  if (!latest) return out;
  const name = monthName(latest.key);
  const so = latest.partial ? ' so far' : '';
  const prev = months[months.indexOf(latest) - 1];
  const monthTxs = txs.filter((t) => t.date.startsWith(latest.key));

  // 1) More going out than coming in.
  if (latest.income > 0 && latest.spent + latest.saved > latest.income * 1.02) {
    out.push({
      id: 'overspend',
      tone: 'warning',
      expression: 'concerned',
      title: `More went out than came in during ${name}`,
      body: `${inr(latest.spent + latest.saved)} out vs ${inr(latest.income)} in${so}. Let’s find one thing to trim.`,
      basis: 'actual',
    });
  }

  // 2) A category that jumped vs the month before.
  if (prev && !prev.partial && prev.count > 0) {
    let jump: { category: string; now: number; before: number } | null = null;
    for (const c of latest.byCategory) {
      const before = prev.byCategory.find((p) => p.category === c.category)?.total ?? 0;
      const rise = c.total - before;
      if (before > 0 && rise >= 500 && rise / before >= 0.3 && (!jump || rise > jump.now - jump.before)) jump = { category: c.category, now: c.total, before };
    }
    if (jump) {
      out.push({
        id: 'jump',
        tone: 'warning',
        expression: 'thinking',
        title: `${label(jump.category)} is up ${pct((jump.now - jump.before) / jump.before)} on ${monthName(prev.key)}`,
        body: `${inr(jump.now)} in ${name}${so}, up from ${inr(jump.before)}.`,
        basis: 'actual',
        category: jump.category,
      });
    }
  }

  // 3) Kept a healthy share of income (only for a finished month: early on, everything looks "kept").
  if (latest.income > 0 && !latest.partial) {
    const kept = latest.income - latest.spent;
    const rate = kept / latest.income;
    if (rate >= 0.2) {
      out.push({
        id: 'kept',
        tone: 'positive',
        expression: rate >= 0.35 ? 'celebrating' : 'happy',
        title: `You kept ${pct(rate)} of what came in during ${name}`,
        body: `${inr(kept)} didn’t get spent${latest.saved > 0 ? `, and ${inr(latest.saved)} of it went into savings or investments` : ''}.`,
        basis: 'actual',
      });
    }
  }

  // 4) The biggest cost.
  const top = latest.byCategory[0];
  if (top && latest.spent > 0 && (!latest.partial || latest.count >= 5)) {
    out.push({
      id: 'top',
      tone: 'neutral',
      expression: 'idle',
      title: `${label(top.category)} is your biggest cost`,
      body: `${inr(top.total)}, or ${pct(top.total / latest.spent)} of ${name}’s spending${so}.`,
      basis: 'actual',
      category: top.category,
    });
  }

  // 5) Subscriptions.
  const subs = monthTxs.filter((t) => t.category === 'subscriptions' && t.type === 'debit');
  if (subs.length) {
    const names = [...new Set(subs.map((s) => titleCase(s.merchant)).filter((m) => m && m !== 'Unknown'))];
    const total = subs.reduce((s, t) => s + t.amount, 0);
    out.push({
      id: 'subs',
      tone: 'neutral',
      expression: 'thinking',
      title: `${inr(total)} on subscriptions in ${name}`,
      body: names.length ? `${names.slice(0, 4).join(', ')}. Still using all of them?` : 'Worth a quick check that you still use them all.',
      basis: 'actual',
      category: 'subscriptions',
    });
  }

  // 6) Eating out / ordering in.
  const food = monthTxs.filter((t) => t.category === 'food' && t.type === 'debit');
  if (food.length >= 5) {
    const total = food.reduce((s, t) => s + t.amount, 0);
    out.push({
      id: 'food',
      tone: 'neutral',
      expression: 'happy',
      title: `You ate out or ordered in ${food.length} times`,
      body: `${inr(total)} in ${name}${so}, about ${inr(total / food.length)} each time.`,
      basis: 'actual',
      category: 'food',
    });
  }

  // 7) Cash is invisible.
  const cash = latest.byCategory.find((c) => c.category === 'cash');
  if (cash && latest.spent > 0 && cash.total / latest.spent >= 0.08) {
    out.push({
      id: 'cash',
      tone: 'neutral',
      expression: 'thinking',
      title: `${inr(cash.total)} went out as cash`,
      body: 'I can’t see where cash goes. If it’s regular, adding a note helps me give better advice.',
      basis: 'actual',
      category: 'cash',
    });
  }

  // 8) A category that dropped: worth celebrating.
  if (prev && !prev.partial && !latest.partial) {
    let drop: { category: string; now: number; before: number } | null = null;
    for (const p of prev.byCategory) {
      const now = latest.byCategory.find((c) => c.category === p.category)?.total ?? 0;
      const fall = p.total - now;
      if (fall >= 500 && fall / p.total >= 0.3 && (!drop || fall > drop.before - drop.now)) drop = { category: p.category, now, before: p.total };
    }
    if (drop) {
      out.push({
        id: 'drop',
        tone: 'positive',
        expression: 'celebrating',
        title: `${label(drop.category)} is down ${pct((drop.before - drop.now) / drop.before)}`,
        body: `${inr(drop.now)} in ${name}, down from ${inr(drop.before)} in ${monthName(prev.key)}. Nice.`,
        basis: 'actual',
        category: drop.category,
      });
    }
  }
  return out;
}

const GUESS_LABEL: Record<string, string> = {
  housing: 'Rent & home',
  groceries: 'Groceries',
  transport: 'Transport',
  utilities: 'Bills',
  shopping: 'Shopping',
  entertainment: 'Eating & going out',
  subscriptions: 'Subscriptions',
  healthcare: 'Health',
  repayments: 'Loan repayments',
};

/** Where the user's guess and their statement disagree most. */
export function guessInsight(profile: FinancialProfileData | null, actuals: StatementActuals | null): Insight | null {
  if (!profile || !actuals) return null;
  const est: Record<string, number | null> = { ...profile.expenses, repayments: profile.savings.debt.monthlyRepayments };
  let best: { key: string; guess: number; real: number } | null = null;
  for (const [key, real] of Object.entries(actuals.byCategory)) {
    const guess = est[key];
    if (key === 'other' || typeof guess !== 'number' || typeof real !== 'number') continue;
    if (!best || Math.abs(real - guess) > Math.abs(best.real - best.guess)) best = { key, guess, real };
  }
  if (!best || Math.abs(best.real - best.guess) < Math.max(500, best.guess * 0.2)) return null;
  const higher = best.real > best.guess;
  return {
    id: 'guess',
    tone: higher ? 'warning' : 'positive',
    expression: higher ? 'thinking' : 'happy',
    title: `${GUESS_LABEL[best.key] ?? best.key} costs ${higher ? 'more' : 'less'} than you thought`,
    body: `You guessed ${inr(best.guess)} a month; your statements average ${inr(best.real)}.`,
    basis: 'actual',
  };
}

/** Before any statement: gentle observations from onboarding answers, clearly estimates. */
export function estimateInsights(profile: FinancialProfileData | null): Insight[] {
  if (!profile) return [];
  const out: Insight[] = [];
  const income = profile.income.totalMonthly;
  const left = profile.estimatedLeftMonthly;

  if (left !== null && income) {
    if (left < 0) {
      out.push({
        id: 'est-short',
        tone: 'warning',
        expression: 'concerned',
        title: 'Your numbers suggest a monthly shortfall',
        body: `From what you told me, about ${inr(left)} more goes out than comes in each month. A statement would show us exactly where.`,
        basis: 'estimate',
      });
    } else {
      out.push({
        id: 'est-left',
        tone: left / income >= 0.2 ? 'positive' : 'neutral',
        expression: left / income >= 0.2 ? 'happy' : 'idle',
        title: `Roughly ${inr(left)} could be left each month`,
        body: `That’s about ${pct(left / income)} of your income, based on your answers. Real numbers might surprise us both.`,
        basis: 'estimate',
      });
    }
  }
  const exp = Object.entries(profile.expenses).filter(([k, v]) => k !== 'totalMonthly' && typeof v === 'number' && v > 0) as [string, number][];
  const total = profile.expenses.totalMonthly;
  if (exp.length && total) {
    const [key, value] = exp.sort((a, b) => b[1] - a[1])[0];
    out.push({
      id: 'est-top',
      tone: 'neutral',
      expression: 'idle',
      title: `${GUESS_LABEL[key] ?? key} is your biggest cost`,
      body: `About ${inr(value)} a month by your estimate, ${pct(value / total)} of your spending.`,
      basis: 'estimate',
    });
  }
  if (profile.challenges.includes('saving') && income && (left === null || left > 0)) {
    const tenth = Math.round(income * 0.1 / 100) * 100;
    out.push({
      id: 'est-save-first',
      tone: 'neutral',
      expression: 'happy',
      title: 'Try saving first, not last',
      body: `Moving ${inr(tenth)} (10% of your pay) on payday, before spending, makes saving automatic.`,
      basis: 'estimate',
    });
  }
  return out;
}
