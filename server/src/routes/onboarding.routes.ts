import { Router } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { badRequest } from '../lib/errors.js';
import { completeOnboarding, getOnboarding, saveAnswers, saveAnswersSchema } from '../controllers/onboarding.controller.js';
import { voiceAnswer } from '../controllers/voice.controller.js';

/** Voice clips are short: 10 MB is generous; audio only. */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('audio/') || file.mimetype === 'application/octet-stream') cb(null, true);
    else cb(badRequest('Please send an audio recording.'));
  },
});

/** Each voice answer costs an AI call: keep it reasonable per user/IP. */
const voiceLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: { code: 'rate_limited', message: "That's a lot of voice answers in a row. Give me a minute." } });
  },
});

export const onboardingRouter = Router();
onboardingRouter.get('/onboarding', requireAuth, getOnboarding);
onboardingRouter.put('/onboarding/answers', requireAuth, validateBody(saveAnswersSchema), saveAnswers);
onboardingRouter.post('/onboarding/complete', requireAuth, completeOnboarding);
onboardingRouter.post('/voice/answer', requireAuth, voiceLimiter, upload.single('audio'), voiceAnswer);
