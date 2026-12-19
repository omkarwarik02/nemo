import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, me, signup, updateMe } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, signupSchema, updateProfileSchema } from '../schemas/auth.schemas.js';

/** Slows down password guessing: 20 attempts per 15 minutes per IP. */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: { code: 'rate_limited', message: 'Too many attempts. Please wait a few minutes and try again.' } });
  },
});

export const authRouter = Router();
authRouter.post('/auth/signup', authLimiter, validateBody(signupSchema), signup);
authRouter.post('/auth/login', authLimiter, validateBody(loginSchema), login);

export const meRouter = Router();
meRouter.get('/me', requireAuth, me);
meRouter.patch('/me', requireAuth, validateBody(updateProfileSchema), updateMe);
