import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { changePasswordSchema, deleteAccountSchema, notificationPrefsSchema } from '../schemas/auth.schemas.js';
import { changePassword, deleteAccount, exportData, updateNotifications } from '../controllers/account.controller.js';
import { currentAlerts } from '../notifications/alerts.js';

/** Password checks here are guessable too: same pace as sign-in. */
const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: { code: 'rate_limited', message: 'Too many attempts. Please wait a few minutes and try again.' } });
  },
});

export const accountRouter = Router();
accountRouter.patch('/me/notifications', requireAuth, validateBody(notificationPrefsSchema), updateNotifications);
accountRouter.post('/me/password', requireAuth, sensitiveLimiter, validateBody(changePasswordSchema), changePassword);
accountRouter.get('/me/export', requireAuth, exportData);
accountRouter.delete('/me', requireAuth, sensitiveLimiter, validateBody(deleteAccountSchema), deleteAccount);
accountRouter.get('/notifications/alerts', requireAuth, async (req, res) => {
  res.json({ alerts: await currentAlerts(req.userId!) });
});
