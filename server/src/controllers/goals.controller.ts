import type { Request, Response } from 'express';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/errors.js';
import { isValidDate, todayIso } from '../lib/dates.js';
import { GoalModel, type GoalDoc } from '../models/Goal.js';
import { isObjectId } from '../statements/service.js';

const GOAL_COLORS = ['#1A8F7B', '#E2572B', '#C99A2E', '#3D6B7A', '#9C5B7B', '#2E7A4F'];

/** Whole months from today until a date (at least 1 if it's in the future). */
function monthsUntil(date: string) {
  const t = todayIso();
  const months = (Number(date.slice(0, 4)) - Number(t.slice(0, 4))) * 12 + (Number(date.slice(5, 7)) - Number(t.slice(5, 7)));
  return date <= t ? 0 : Math.max(1, months);
}

export function toPublicGoal(g: GoalDoc) {
  const remaining = Math.max(0, g.target - g.saved);
  const months = g.targetDate ? monthsUntil(g.targetDate) : null;
  return {
    id: g.id as string,
    name: g.name,
    target: g.target,
    saved: Math.round(g.saved * 100) / 100,
    remaining: Math.round(remaining * 100) / 100,
    progress: Math.min(1, g.saved / g.target),
    targetDate: g.targetDate,
    color: g.color,
    /** To hit the date: how much a month from now on. Null without a date, or once it's reached. */
    perMonthNeeded: months && remaining > 0 ? Math.ceil(remaining / months) : null,
    monthsLeft: months,
    completedAt: g.completedAt,
    createdAt: g.get('createdAt') as Date,
    contributions: [...g.contributions]
      .reverse()
      .map((c) => ({ id: String(c._id), amount: c.amount, date: c.date, note: c.note })),
  };
}

const name = z.string().trim().min(1, 'Give your goal a name.').max(60, 'Keep the name under 60 characters.');
const target = z.number({ error: 'Enter a target amount.' }).positive('Enter an amount above zero.').max(1_000_000_000, 'That’s too large.');
const targetDate = z
  .string()
  .refine(isValidDate, 'Pick a valid date.')
  .refine((d) => d > todayIso(), 'Pick a date in the future.')
  .nullable();

export const createGoalSchema = z.object({ name, target, targetDate: targetDate.default(null), saved: z.number().min(0).max(1_000_000_000).default(0) });
export const updateGoalSchema = z.object({ name, target, targetDate }).partial().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to change.' });
export const contributionSchema = z.object({
  amount: z.number({ error: 'Enter an amount.' }).refine((n) => n !== 0, 'Enter an amount.').refine((n) => Math.abs(n) <= 1_000_000_000, 'That’s too large.'),
  note: z.string().trim().max(120).default(''),
});

function syncCompletion(g: GoalDoc) {
  if (g.saved >= g.target && !g.completedAt) g.completedAt = new Date();
  if (g.saved < g.target) g.completedAt = null;
}

export async function listGoals(req: Request, res: Response) {
  const goals = await GoalModel.find({ user: req.userId }).sort({ completedAt: 1, createdAt: -1 });
  res.json({ goals: goals.map(toPublicGoal) });
}

export async function createGoal(req: Request, res: Response) {
  const body = req.body as z.infer<typeof createGoalSchema>;
  const count = await GoalModel.countDocuments({ user: req.userId });
  if (count >= 20) throw badRequest('That’s a lot of goals! Finish or remove one first.');
  const g = await GoalModel.create({
    user: req.userId,
    name: body.name,
    target: body.target,
    targetDate: body.targetDate,
    color: GOAL_COLORS[count % GOAL_COLORS.length],
    saved: body.saved,
    contributions: body.saved > 0 ? [{ amount: body.saved, date: todayIso(), note: 'Starting amount' }] : [],
  });
  syncCompletion(g);
  await g.save();
  res.status(201).json({ goal: toPublicGoal(g) });
}

async function own(req: Request) {
  const id = String(req.params.id);
  const g = isObjectId(id) ? await GoalModel.findOne({ _id: id, user: req.userId }) : null;
  if (!g) throw notFound('That goal no longer exists.');
  return g;
}

export async function getGoal(req: Request, res: Response) {
  res.json({ goal: toPublicGoal(await own(req)) });
}

export async function updateGoal(req: Request, res: Response) {
  const g = await own(req);
  Object.assign(g, req.body as z.infer<typeof updateGoalSchema>);
  syncCompletion(g);
  await g.save();
  res.json({ goal: toPublicGoal(g) });
}

export async function deleteGoal(req: Request, res: Response) {
  const g = await own(req);
  await g.deleteOne();
  res.status(204).end();
}

/** Add money (positive) or take some out (negative). Returns whether this just completed the goal. */
export async function addContribution(req: Request, res: Response) {
  const g = await own(req);
  const { amount, note } = req.body as z.infer<typeof contributionSchema>;
  if (amount < 0 && -amount > g.saved) throw badRequest(`You can take out at most ₹${Math.floor(g.saved).toLocaleString('en-IN')}.`, { amount: 'More than what’s saved.' });
  const wasComplete = Boolean(g.completedAt);
  g.saved = Math.round((g.saved + amount) * 100) / 100;
  g.contributions.push({ amount, date: todayIso(), note });
  syncCompletion(g);
  await g.save();
  res.json({ goal: toPublicGoal(g), justCompleted: !wasComplete && Boolean(g.completedAt) });
}
