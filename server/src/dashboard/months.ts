import { categoryById } from '../money/categories.js';

/**
 * Month-by-month totals from confirmed transactions. Pure functions so the
 * same numbers can feed the dashboard, insights and (later) Nemo's chat.
 */

export type TxRow = { date: string; amount: number; type: 'debit' | 'credit'; category: string; merchant: string };

export type MonthSummary = {
  key: string; // YYYY-MM
  income: number;
  spent: number;
  saved: number;
  /** Income − spending − saving. Can be negative. */
  left: number;
  byCategory: { category: string; total: number; count: number }[];
  count: number;
  /** Not a full month of data (in progress, or the statement starts/ends partway). */
  partial: boolean;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const monthKey = (iso: string) => iso.slice(0, 7);
const daysIn = (key: string) => new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate();

function nextKey(key: string) {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

export function summariseMonths(txs: TxRow[], today = new Date(), maxMonths = 6): MonthSummary[] {
  if (!txs.length) return [];
  const dates = txs.map((t) => t.date).sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  const currentKey = today.toISOString().slice(0, 7);

  // Every month from first to last, including empty ones (a gap is information too).
  const keys: string[] = [];
  for (let k = monthKey(first); k <= monthKey(last); k = nextKey(k)) keys.push(k);

  const byMonth = new Map(keys.map((k) => [k, [] as TxRow[]]));
  for (const t of txs) byMonth.get(monthKey(t.date))?.push(t);

  return keys.slice(-maxMonths).map((key) => {
    let income = 0;
    let spent = 0;
    let saved = 0;
    const cats = new Map<string, { total: number; count: number }>();
    const rows = byMonth.get(key) ?? [];
    for (const t of rows) {
      const kind = categoryById.get(t.category)?.kind ?? 'expense';
      if (kind === 'transfer') continue;
      if (t.type === 'credit') {
        if (kind === 'income') income += t.amount;
        continue;
      }
      if (kind === 'saving') saved += t.amount;
      else {
        spent += t.amount;
        const c = cats.get(t.category) ?? { total: 0, count: 0 };
        c.total += t.amount;
        c.count++;
        cats.set(t.category, c);
      }
    }
    // Data that starts after the 7th or stops before the 25th isn't a whole month.
    const startsLate = key === monthKey(first) && Number(first.slice(8, 10)) > 7;
    const endsEarly = key === monthKey(last) && Number(last.slice(8, 10)) < Math.min(25, daysIn(key));
    return {
      key,
      income: r2(income),
      spent: r2(spent),
      saved: r2(saved),
      left: r2(income - spent - saved),
      byCategory: [...cats.entries()].map(([category, v]) => ({ category, total: r2(v.total), count: v.count })).sort((a, b) => b.total - a.total),
      count: rows.length,
      partial: key === currentKey || startsLate || endsEarly,
    };
  });
}

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (key: string) => MONTH_NAMES[Number(key.slice(5, 7)) - 1];
