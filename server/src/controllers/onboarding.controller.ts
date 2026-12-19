import type { Request, Response } from 'express';
import { z } from 'zod';
import { FinancialProfileModel } from '../models/FinancialProfile.js';
import { UserModel, toPublicUser } from '../models/User.js';
import { badRequest, notFound } from '../lib/errors.js';
import { env } from '../config/env.js';
import { statementActuals } from '../money/actuals.js';
import {
  answerSchema,
  buildProfile,
  isApplicable,
  nextUnanswered,
  pruneAnswers,
  questionById,
  questions,
  sectionProgress,
  sections,
  type Answers,
} from '../onboarding/questions.js';

export const saveAnswersSchema = z.object({
  answers: z.record(z.string(), z.unknown()).default({}),
  cursor: z.string().nullable().optional(),
});

async function loadOrCreate(userId: string) {
  return (
    (await FinancialProfileModel.findOne({ user: userId })) ??
    (await FinancialProfileModel.create({ user: userId, answers: {}, cursor: null, profile: buildProfile({}) }))
  );
}

function stateOf(doc: { answers?: unknown; cursor?: string | null; profile?: unknown }, status: string) {
  const answers = (doc.answers ?? {}) as Answers;
  // Resume where they were, unless that question is answered or no longer applies.
  const saved = doc.cursor ? questionById.get(doc.cursor) : undefined;
  const resume = saved && isApplicable(saved, answers) && !(saved.id in answers) ? saved.id : nextUnanswered(answers);
  return { answers, progress: sectionProgress(answers), resumeAt: resume, profile: doc.profile, status };
}

export async function getOnboarding(req: Request, res: Response) {
  const [doc, user, actuals] = await Promise.all([loadOrCreate(req.userId!), UserModel.findById(req.userId), statementActuals(req.userId!)]);
  if (!user) throw notFound('Account not found.');
  res.json({
    sections,
    questions,
    voiceEnabled: Boolean(env.GROQ_API_KEY),
    ...stateOf(doc, user.onboarding?.status ?? 'not_started'),
    /** From confirmed bank statements (real numbers), shown beside the estimates. Null without one. */
    actuals,
  });
}

export async function saveAnswers(req: Request, res: Response) {
  const { answers: incoming, cursor } = req.body as z.infer<typeof saveAnswersSchema>;

  // Validate every answer against its question; report problems per question id.
  const fields: Record<string, string> = {};
  const clean: Answers = {};
  for (const [id, value] of Object.entries(incoming)) {
    const q = questionById.get(id);
    if (!q) {
      fields[id] = 'Unknown question.';
      continue;
    }
    const parsed = answerSchema(q).safeParse(value);
    if (parsed.success) clean[id] = parsed.data;
    else fields[id] = parsed.error.issues[0]?.message ?? 'Invalid answer.';
  }
  if (Object.keys(fields).length) throw badRequest("Some answers couldn't be saved.", fields);

  const doc = await loadOrCreate(req.userId!);
  const merged = pruneAnswers({ ...(doc.answers as Answers), ...clean });
  doc.set('answers', merged);
  doc.set('profile', buildProfile(merged));
  if (cursor !== undefined) doc.cursor = cursor && questionById.has(cursor) ? cursor : null;
  await doc.save();

  const user = await UserModel.findById(req.userId);
  if (!user) throw notFound('Account not found.');
  if (user.onboarding?.status === 'not_started') {
    user.set('onboarding.status', 'in_progress');
    await user.save();
  }
  res.json(stateOf(doc, user.onboarding?.status ?? 'in_progress'));
}

export async function completeOnboarding(req: Request, res: Response) {
  const doc = await loadOrCreate(req.userId!);
  const user = await UserModel.findById(req.userId);
  if (!user) throw notFound('Account not found.');
  if (user.onboarding?.status !== 'completed') {
    user.set('onboarding', { status: 'completed', completedAt: new Date() });
    await user.save();
  }
  // The structured profile: what they told us (estimates) + what their statement shows (actuals).
  res.json({ user: toPublicUser(user), profile: doc.profile ?? buildProfile({}), actuals: await statementActuals(req.userId!) });
}

/** Question count, for sanity checks and the app's progress copy. */
export const totalQuestions = questions.length;
