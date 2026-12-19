import type { Request, Response } from 'express';
import { UserModel, toPublicUser } from '../models/User.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { signToken } from '../lib/jwt.js';
import { conflict, notFound, unauthorized } from '../lib/errors.js';
import type { LoginInput, SignupInput, UpdateProfileInput } from '../schemas/auth.schemas.js';

// Used when the email doesn't exist, so a failed login takes the same time
// either way and doesn't reveal which emails have accounts.
const DUMMY_HASH = await hashPassword('not-a-real-password');

export async function signup(req: Request, res: Response) {
  const { name, email, password } = req.body as SignupInput;

  if (await UserModel.exists({ email })) {
    throw conflict('An account with this email already exists.', { email: 'This email already has an account. Try signing in.' });
  }

  try {
    const user = await UserModel.create({ name, email, passwordHash: await hashPassword(password) });
    res.status(201).json({ token: signToken(user.id), user: toPublicUser(user) });
  } catch (err) {
    // Two sign-ups racing with the same email: the unique index catches it.
    if ((err as { code?: number }).code === 11000) {
      throw conflict('An account with this email already exists.', { email: 'This email already has an account. Try signing in.' });
    }
    throw err;
  }
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as LoginInput;
  const user = await UserModel.findOne({ email }).select('+passwordHash');

  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw unauthorized("That email and password don't match. Try again?");

  res.json({ token: signToken(user.id), user: toPublicUser(user) });
}

export async function me(req: Request, res: Response) {
  const user = await UserModel.findById(req.userId);
  // Token is valid but the account is gone: treat as signed out.
  if (!user) throw unauthorized('This account no longer exists.');
  res.json({ user: toPublicUser(user) });
}

export async function updateMe(req: Request, res: Response) {
  const updates = req.body as UpdateProfileInput;
  const user = await UserModel.findByIdAndUpdate(req.userId, { $set: updates }, { returnDocument: 'after', runValidators: true });
  if (!user) throw notFound('Account not found.');
  res.json({ user: toPublicUser(user) });
}
