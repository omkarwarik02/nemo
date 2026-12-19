import type { RequestHandler } from 'express';
import { unauthorized } from '../lib/errors.js';
import { verifyToken } from '../lib/jwt.js';

/** Requires `Authorization: Bearer <token>`; sets req.userId. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized('Please sign in to continue.'));

  const userId = verifyToken(token);
  if (!userId) return next(unauthorized('Your session has expired. Please sign in again.'));

  req.userId = userId;
  next();
};
