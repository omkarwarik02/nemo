import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { deleteConversation, getConversation, listConversations, renameConversation, renameSchema, sendMessage, sendSchema } from '../controllers/chat.controller.js';

export const chatRouter = Router();

// Each message may call the AI service: keep it friendly but bounded.
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Whoa, lots of questions! Give me a few seconds to catch up.' } },
});

chatRouter.use('/chat', requireAuth);
chatRouter.get('/chat', listConversations);
chatRouter.post('/chat/messages', chatLimiter, validateBody(sendSchema), sendMessage);
chatRouter.get('/chat/:id', getConversation);
chatRouter.patch('/chat/:id', validateBody(renameSchema), renameConversation);
chatRouter.delete('/chat/:id', deleteConversation);
