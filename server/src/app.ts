import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { authRouter, meRouter } from './routes/auth.routes.js';
import { onboardingRouter } from './routes/onboarding.routes.js';
import { statementsRouter } from './routes/statements.routes.js';
import { dashboardRouter } from './routes/dashboard.routes.js';
import { moneyRouter } from './routes/money.routes.js';
import { chatRouter } from './routes/chat.routes.js';
import { accountRouter } from './routes/account.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

export function createApp() {
  const app = express();

  // Behind a proxy (Render, Railway…) so rate limiting sees the real client IP.
  app.set('trust proxy', 1);
  app.use(helmet());
  // The mobile app isn't a browser, so CORS only matters for web previews.
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
  });

  app.use(authRouter);
  app.use(meRouter);
  app.use(onboardingRouter);
  app.use(statementsRouter);
  app.use(dashboardRouter);
  app.use(moneyRouter);
  app.use(chatRouter);
  app.use(accountRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
