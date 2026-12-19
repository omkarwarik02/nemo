import type { Request, Response } from 'express';
import { badRequest } from '../lib/errors.js';
import { transcribe } from '../services/groq.js';
import { questionById } from '../onboarding/questions.js';
import { extractAnswer } from '../onboarding/voice.js';

/** Words Whisper should spell our way. */
const VOCAB = 'Rupees, ₹, lakh, crore, EMI, rent, salary, freelance, groceries, subscriptions, Netflix, Swiggy, Zomato.';

/**
 * POST /voice/answer (multipart: audio, questionId)
 * → { transcript, understood, value?, clarification? }
 */
export async function voiceAnswer(req: Request, res: Response) {
  const questionId = String(req.body?.questionId ?? '');
  const q = questionById.get(questionId);
  if (!q) throw badRequest('Unknown question.');
  if (!req.file) throw badRequest('No recording received. Please try again.');

  const name = req.file.originalname?.includes('.') ? req.file.originalname : 'answer.m4a';
  const transcript = await transcribe(req.file.buffer, name, req.file.mimetype || 'audio/m4a', `${q.prompt} ${VOCAB}`);
  const result = await extractAnswer(q, transcript);
  res.json({ transcript, ...result });
}
