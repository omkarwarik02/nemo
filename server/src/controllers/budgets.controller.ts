import type { Request, Response } from 'express';
import { z } from 'zod';
import { isMonthKey, monthOf, todayIso } from '../lib/dates.js';
import { categoryById } from '../money/categories.js';
import { budgetStatus, budgetSuggestions } from '../money/budget.js';
import { BudgetModel } from '../models/Budget.js';

export async function getBudget(req: Request, res: Response) {
  const month = isMonthKey(req.query.month) ? req.query.month : monthOf(todayIso());
  const [status, suggestions] = await Promise.all([budgetStatus(req.userId!, month), budgetSuggestions(req.userId!, monthOf(todayIso()))]);
  res.json({ ...status, suggestions });
}

const limit = z.number().positive('Enter an amount above zero.').max(100_000_000, 'That’s too large.');
export const putBudgetSchema = z.object({
  monthly: limit.nullable(),
  categories: z
    .record(z.string(), limit)
    .refine((r) => Object.keys(r).every((k) => categoryById.get(k)?.kind === 'expense'), 'Budgets are for spending categories only.')
    .default({}),
});

export async function putBudget(req: Request, res: Response) {
  const body = req.body as z.infer<typeof putBudgetSchema>;
  await BudgetModel.updateOne({ user: req.userId }, { $set: { monthly: body.monthly, categories: body.categories } }, { upsert: true });
  const month = monthOf(todayIso());
  res.json({ ...(await budgetStatus(req.userId!, month)), suggestions: await budgetSuggestions(req.userId!, month) });
}
