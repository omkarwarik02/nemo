import type { Request, Response } from 'express';
import { z } from 'zod';
import { categories, categoriesFor, categoryIds, type CategoryId } from '../money/categories.js';
import { badRequest, notFound } from '../lib/errors.js';
import { CategoryRuleModel } from '../models/CategoryRule.js';
import { StatementModel } from '../models/Statement.js';
import { TransactionModel, toPublicTransaction } from '../models/Transaction.js';
import { categoriseByRules } from '../statements/categorise.js';
import { importStatement, isObjectId, statementPayload, summarise, toPublicStatement, userRules } from '../statements/service.js';

export function listCategories(_req: Request, res: Response) {
  res.json({ categories });
}

/** POST /statements: multipart `file` (PDF) + optional `password`. */
export async function uploadStatement(req: Request, res: Response) {
  const file = req.file;
  if (!file) throw badRequest('Please choose a PDF statement to upload.');
  const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 128) : undefined;

  const statement = await importStatement({
    userId: req.userId!,
    data: new Uint8Array(file.buffer),
    fileName: file.originalname || 'statement.pdf',
    fileSize: file.size,
    password,
  });
  res.status(201).json(await statementPayload(statement));
}

export async function listStatements(req: Request, res: Response) {
  const statements = await StatementModel.find({ user: req.userId }).sort({ createdAt: -1 }).limit(24);
  const result = await Promise.all(
    statements.map(async (s) => {
      const txs = await TransactionModel.find({ statement: s._id }).select('amount type category excluded needsReview duplicate').lean();
      return { ...toPublicStatement(s), summary: summarise(txs) };
    }),
  );
  res.json({ statements: result });
}

async function ownStatement(req: Request) {
  const id = String(req.params.id);
  const statement = isObjectId(id) ? await StatementModel.findOne({ _id: id, user: req.userId }) : null;
  if (!statement) throw notFound('That statement no longer exists.');
  return statement;
}

export async function getStatement(req: Request, res: Response) {
  res.json(await statementPayload(await ownStatement(req)));
}

export const updateTransactionSchema = z
  .object({
    category: z.enum(categoryIds).optional(),
    type: z.enum(['debit', 'credit']).optional(),
    excluded: z.boolean().optional(),
    /** Also apply the category to other rows from the same merchant in this statement. */
    applyToSimilar: z.boolean().optional(),
  })
  .refine((b) => b.category !== undefined || b.type !== undefined || b.excluded !== undefined, { message: 'Nothing to change.' });

/** PATCH /statements/:id/transactions/:txId: the user's corrections. */
export async function updateTransaction(req: Request, res: Response) {
  const statement = await ownStatement(req);
  const txId = String(req.params.txId);
  const tx = isObjectId(txId) ? await TransactionModel.findOne({ _id: txId, statement: statement._id }) : null;
  if (!tx) throw notFound('That transaction no longer exists.');
  const body = req.body as z.infer<typeof updateTransactionSchema>;

  if (body.category && !categoriesFor(body.type ?? tx.type).includes(body.category)) {
    throw badRequest(body.type === 'credit' || tx.type === 'credit' ? 'Pick an income category for money coming in.' : 'Pick a spending category for money going out.');
  }

  const changed = [tx];
  if (body.type && body.type !== tx.type) {
    tx.type = body.type;
    tx.directionSource = 'user';
    // The old category may not fit the new direction: re-guess unless one was given.
    if (!body.category && !categoriesFor(tx.type).includes(tx.category as CategoryId)) {
      Object.assign(tx, categoriseByRules(tx.description, tx.type, await userRules(req.userId!)));
    }
  }
  if (body.excluded !== undefined) tx.excluded = body.excluded;
  if (body.category) {
    tx.category = body.category;
    tx.categorySource = 'user';
    // Learn it, so future statements get this merchant right.
    if (tx.merchant && tx.merchant !== 'unknown') {
      await CategoryRuleModel.updateOne({ user: req.userId, key: `${tx.type}:${tx.merchant}` }, { $set: { category: body.category } }, { upsert: true });
    }
    if (body.applyToSimilar && tx.merchant && tx.merchant !== 'unknown') {
      const similar = await TransactionModel.find({ statement: statement._id, merchant: tx.merchant, type: tx.type, _id: { $ne: tx._id } });
      for (const s of similar) {
        s.category = body.category;
        s.categorySource = 'user';
        s.needsReview = false;
        changed.push(s);
      }
    }
  }
  tx.needsReview = false;
  await Promise.all(changed.map((t) => t.save()));

  const all = await TransactionModel.find({ statement: statement._id }).select('amount type category excluded needsReview duplicate').lean();
  res.json({ transactions: changed.map(toPublicTransaction), summary: summarise(all) });
}

/** POST /statements/:id/confirm: the reviewed transactions become real. Excluded rows are dropped. */
export async function confirmStatement(req: Request, res: Response) {
  const statement = await ownStatement(req);
  if (statement.status !== 'confirmed') {
    await TransactionModel.deleteMany({ statement: statement._id, excluded: true });
    await TransactionModel.updateMany({ statement: statement._id }, { $set: { status: 'confirmed', needsReview: false } });
    statement.status = 'confirmed';
    statement.confirmedAt = new Date();
    await statement.save();
  }
  res.json(await statementPayload(statement));
}

/** DELETE /statements/:id: discard a review, or undo a confirmed import (its transactions go too). */
export async function deleteStatement(req: Request, res: Response) {
  const statement = await ownStatement(req);
  await TransactionModel.deleteMany({ statement: statement._id });
  await statement.deleteOne();
  res.status(204).end();
}
