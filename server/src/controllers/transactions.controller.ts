import type { Request, Response } from 'express';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/errors.js';
import { isMonthKey, isValidDate, monthOf, todayIso } from '../lib/dates.js';
import { categoriesFor, categoryById, categoryIds, type CategoryId } from '../money/categories.js';
import { TransactionModel, toPublicTransaction } from '../models/Transaction.js';
import { isObjectId, summarise } from '../statements/service.js';

const amount = z.number({ error: 'Enter an amount.' }).positive('Enter an amount above zero.').max(1_000_000_000, 'That amount is too large.');
const date = z.string().refine(isValidDate, 'Pick a valid date.');

export const createTransactionSchema = z.object({
  type: z.enum(['debit', 'credit']),
  amount,
  category: z.enum(categoryIds, { error: 'Pick a category.' }),
  date,
  description: z.string().trim().max(120, 'Keep the description under 120 characters.').default(''),
  recurrence: z.enum(['once', 'weekly', 'monthly', 'yearly']).default('once'),
});

export const updateTransactionSchema = createTransactionSchema.partial().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to change.' });

function checkFits(type: 'debit' | 'credit', category: string, txDate: string | undefined) {
  if (!categoriesFor(type).includes(category as CategoryId)) {
    throw badRequest(type === 'credit' ? 'Pick an income source.' : 'Pick a spending category.', { category: type === 'credit' ? 'Pick an income source.' : 'Pick a spending category.' });
  }
  if (txDate && txDate > todayIso()) throw badRequest('That date is in the future.', { date: 'Pick today or an earlier date.' });
}

/** GET /transactions?month=YYYY-MM: every confirmed transaction in that month, newest first, with totals. */
export async function listTransactions(req: Request, res: Response) {
  const month = isMonthKey(req.query.month) ? req.query.month : monthOf(todayIso());
  const [txs, keys] = await Promise.all([
    TransactionModel.find({ user: req.userId, status: 'confirmed', excluded: false, date: { $gte: `${month}-01`, $lte: `${month}-31` } }).sort({ date: -1, createdAt: -1 }),
    TransactionModel.distinct('date', { user: req.userId, status: 'confirmed' }),
  ]);
  const months = [...new Set([...keys.map((d: string) => d.slice(0, 7)), monthOf(todayIso())])].sort();
  res.json({ month, months, summary: summarise(txs), transactions: txs.map(toPublicTransaction) });
}

export async function createTransaction(req: Request, res: Response) {
  const body = req.body as z.infer<typeof createTransactionSchema>;
  checkFits(body.type, body.category, body.date);
  const tx = await TransactionModel.create({
    user: req.userId,
    source: 'manual',
    status: 'confirmed',
    ...body,
    description: body.description || categoryById.get(body.category)?.label || 'Transaction',
    merchant: '',
    recurrence: body.type === 'credit' ? body.recurrence : 'once',
    categorySource: 'user',
  });
  res.status(201).json({ transaction: toPublicTransaction(tx) });
}

async function own(req: Request) {
  const id = String(req.params.id);
  const tx = isObjectId(id) ? await TransactionModel.findOne({ _id: id, user: req.userId, status: 'confirmed', excluded: false }) : null;
  if (!tx) throw notFound('That transaction no longer exists.');
  return tx;
}

export async function getTransaction(req: Request, res: Response) {
  res.json({ transaction: toPublicTransaction(await own(req)) });
}

/** Manual entries can change anything. Statement rows keep the bank's amount and date. */
export async function updateTransaction(req: Request, res: Response) {
  const tx = await own(req);
  const body = req.body as z.infer<typeof updateTransactionSchema>;
  if (tx.source === 'statement' && (body.amount !== undefined || body.date !== undefined)) {
    throw badRequest('Amounts and dates from your bank statement can’t be changed. You can change the category or remove it.');
  }
  const type = body.type ?? tx.type;
  const category = body.category ?? (categoriesFor(type).includes(tx.category as CategoryId) ? tx.category : null);
  if (!category) throw badRequest('Pick a category that fits.', { category: 'Pick a category that fits.' });
  checkFits(type, category, body.date);

  Object.assign(tx, body, { type, category, categorySource: 'user', needsReview: false });
  if (type === 'debit') tx.recurrence = 'once';
  if (body.description !== undefined && !body.description) tx.description = categoryById.get(category)?.label ?? 'Transaction';
  await tx.save();
  res.json({ transaction: toPublicTransaction(tx) });
}

/** Manual entries are deleted; statement rows are left out of totals (so a re-import won't bring them back). */
export async function deleteTransaction(req: Request, res: Response) {
  const tx = await own(req);
  if (tx.source === 'manual') await tx.deleteOne();
  else {
    tx.excluded = true;
    await tx.save();
  }
  res.status(204).end();
}
