import { Types } from 'mongoose';
import { categoryById, type CategoryId } from '../money/categories.js';
import { CategoryRuleModel } from '../models/CategoryRule.js';
import { StatementModel, type StatementDoc } from '../models/Statement.js';
import { TransactionModel, toPublicTransaction, type TransactionDoc } from '../models/Transaction.js';
import { aiAvailable } from '../services/groq.js';
import { extractWithAi } from './ai.js';
import { categoriseByRules, categoriseWithAi, merchantKey, type Categorised } from './categorise.js';
import { parseStatement, type ParsedTx } from './parse.js';
import { readPdfLines, statementError } from './pdf.js';

const MAX_TRANSACTIONS = 3000;

export async function userRules(userId: string) {
  const rules = await CategoryRuleModel.find({ user: userId }).lean();
  return new Map(rules.map((r) => [r.key, r.category as CategoryId]));
}

/**
 * PDF in → statement + pending transactions out, ready for review.
 * Throws friendly HttpErrors the app shows as-is.
 */
export async function importStatement(opts: { userId: string; data: Uint8Array; fileName: string; fileSize: number; password?: string }) {
  const { pages, lines } = await readPdfLines(opts.data, opts.password);

  // 1) Read the table with rules; fall back to AI for layouts the rules can't follow.
  const parsed = parseStatement(lines);
  let txs: ParsedTx[] = parsed.transactions;
  let method: 'rules' | 'ai' = 'rules';
  if (txs.length === 0) {
    txs = await extractWithAi(lines);
    method = 'ai';
  }
  if (txs.length === 0) {
    throw statementError(
      'no_transactions',
      aiAvailable()
        ? "I couldn't find any transactions in this PDF. Is it a bank account statement? Credit card and loan statements aren't supported yet."
        : "I couldn't find a transaction table in this PDF. Is it a savings or current account statement from your bank? Credit card and loan statements aren't supported yet.",
    );
  }
  txs = txs.slice(0, MAX_TRANSACTIONS);

  // 2) Categorise: your past corrections → merchant rules → AI for the unsure ones.
  const rules = await userRules(opts.userId);
  const cats: Categorised[] = txs.map((t) => categoriseByRules(t.description, t.type, rules));
  const unsure = new Map<string, number[]>(); // one AI question per merchant+direction
  txs.forEach((t, i) => {
    if (cats[i].confidence === 'high') return;
    const key = `${t.type}:${merchantKey(t.description)}`;
    unsure.set(key, [...(unsure.get(key) ?? []), i]);
  });
  const groups = [...unsure.values()];
  const aiResults = await categoriseWithAi(groups.map((idx) => ({ description: txs[idx[0]].description, type: txs[idx[0]].type })));
  let aiCategorised = false;
  aiResults.forEach((r, g) => {
    if (!r) return;
    aiCategorised = true;
    for (const i of groups[g]) cats[i] = r;
  });

  // 3) Duplicates of transactions you've already confirmed from another statement.
  const dates = txs.map((t) => t.date).sort();
  const existing = await TransactionModel.find({
    user: opts.userId,
    status: 'confirmed',
    date: { $gte: dates[0], $lte: dates[dates.length - 1] },
  })
    .select('date amount type merchant')
    .lean();
  const seen = new Set(existing.map((e) => `${e.date}|${e.amount}|${e.type}|${e.merchant}`));

  // Only one statement is under review at a time: a new upload replaces an unfinished one.
  await discardUnfinished(opts.userId);

  const statement = await StatementModel.create({
    user: opts.userId,
    fileName: opts.fileName.slice(0, 200),
    fileSize: opts.fileSize,
    pages,
    bank: parsed.bank,
    periodFrom: dates[0],
    periodTo: dates[dates.length - 1],
    openingBalance: parsed.openingBalance,
    closingBalance: parsed.closingBalance,
    reconciliation: parsed.reconciliation,
    method,
    aiCategorised,
  });

  await TransactionModel.insertMany(
    txs.map((t, i) => {
      const merchant = merchantKey(t.description);
      const duplicate = seen.has(`${t.date}|${t.amount}|${t.type}|${merchant}`);
      return {
        user: opts.userId,
        statement: statement._id,
        source: 'statement',
        status: 'pending',
        date: t.date,
        description: t.description,
        merchant,
        reference: t.reference,
        amount: t.amount,
        type: t.type,
        balance: t.balance,
        ...cats[i],
        directionSource: t.directionSource,
        needsReview: !duplicate && (cats[i].confidence === 'low' || t.directionSource === 'keyword' || t.directionSource === 'ai'),
        duplicate,
        excluded: duplicate,
      };
    }),
  );
  return statement;
}

export async function discardUnfinished(userId: string) {
  const old = await StatementModel.find({ user: userId, status: 'review' }).select('_id').lean();
  if (!old.length) return;
  const ids = old.map((o) => o._id);
  await TransactionModel.deleteMany({ statement: { $in: ids } });
  await StatementModel.deleteMany({ _id: { $in: ids } });
}

/* ---------- Summary ---------- */

type TxLike = Pick<TransactionDoc, 'amount' | 'type' | 'category' | 'excluded' | 'needsReview' | 'duplicate'>;

/** Totals from real transactions. Savings and transfers between own accounts are not spending. */
export function summarise(txs: TxLike[]) {
  let moneyIn = 0;
  let moneyOut = 0;
  let saved = 0;
  const byCat = new Map<string, { total: number; count: number }>();
  for (const t of txs) {
    if (t.excluded) continue;
    const kind = categoryById.get(t.category)?.kind ?? 'expense';
    if (kind === 'transfer') continue;
    if (t.type === 'credit') {
      if (kind === 'income') moneyIn += t.amount;
      continue;
    }
    if (kind === 'saving') saved += t.amount;
    else moneyOut += t.amount;
    const c = byCat.get(t.category) ?? { total: 0, count: 0 };
    c.total += t.amount;
    c.count++;
    byCat.set(t.category, c);
  }
  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    moneyIn: r(moneyIn),
    moneyOut: r(moneyOut),
    saved: r(saved),
    net: r(moneyIn - moneyOut - saved),
    byCategory: [...byCat.entries()].map(([category, v]) => ({ category, total: r(v.total), count: v.count })).sort((a, b) => b.total - a.total),
    counts: {
      total: txs.length,
      included: txs.filter((t) => !t.excluded).length,
      needsReview: txs.filter((t) => t.needsReview && !t.excluded).length,
      duplicates: txs.filter((t) => t.duplicate).length,
    },
  };
}

export function toPublicStatement(s: StatementDoc) {
  return {
    id: s.id as string,
    status: s.status,
    fileName: s.fileName,
    fileSize: s.fileSize,
    pages: s.pages,
    bank: s.bank,
    period: s.periodFrom && s.periodTo ? { from: s.periodFrom, to: s.periodTo } : null,
    openingBalance: s.openingBalance,
    closingBalance: s.closingBalance,
    reconciliation: { checked: s.reconciliation?.checked ?? 0, matched: s.reconciliation?.matched ?? 0 },
    method: s.method,
    aiCategorised: s.aiCategorised,
    createdAt: s.get('createdAt') as Date,
    confirmedAt: s.confirmedAt,
  };
}

export async function statementPayload(statement: StatementDoc) {
  const txs = await TransactionModel.find({ statement: statement._id }).sort({ date: 1, _id: 1 });
  return { statement: toPublicStatement(statement), summary: summarise(txs), transactions: txs.map(toPublicTransaction) };
}

export const isObjectId = (id: string) => Types.ObjectId.isValid(id);
