import type { Request, Response } from 'express';
import type { z } from 'zod';
import { UserModel, toPublicUser } from '../models/User.js';
import { FinancialProfileModel } from '../models/FinancialProfile.js';
import { TransactionModel } from '../models/Transaction.js';
import { StatementModel } from '../models/Statement.js';
import { CategoryRuleModel } from '../models/CategoryRule.js';
import { BudgetModel } from '../models/Budget.js';
import { GoalModel } from '../models/Goal.js';
import { ConversationModel } from '../models/Conversation.js';
import { MessageModel } from '../models/Message.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { badRequest, notFound } from '../lib/errors.js';
import type { changePasswordSchema, deleteAccountSchema, notificationPrefsSchema } from '../schemas/auth.schemas.js';

export async function updateNotifications(req: Request, res: Response) {
  const prefs = req.body as z.infer<typeof notificationPrefsSchema>;
  const set = Object.fromEntries(Object.entries(prefs).map(([k, v]) => [`notifications.${k}`, v]));
  const user = await UserModel.findByIdAndUpdate(req.userId, { $set: set }, { returnDocument: 'after', runValidators: true });
  if (!user) throw notFound('Account not found.');
  res.json({ user: toPublicUser(user) });
}

export async function changePassword(req: Request, res: Response) {
  const { current, next } = req.body as z.infer<typeof changePasswordSchema>;
  const user = await UserModel.findById(req.userId).select('+passwordHash');
  if (!user) throw notFound('Account not found.');
  if (!(await verifyPassword(current, user.passwordHash))) throw badRequest('That’s not your current password.', { current: 'That’s not your current password.' });
  if (current === next) throw badRequest('Pick a password you haven’t used here.', { next: 'Pick a different password.' });
  user.passwordHash = await hashPassword(next);
  await user.save();
  res.json({ ok: true });
}

/** Everything Nemo stores about the user, as JSON. */
export async function exportData(req: Request, res: Response) {
  const user = req.userId!;
  const [account, profile, transactions, statements, rules, budget, goals, conversations, messages] = await Promise.all([
    UserModel.findById(user).lean(),
    FinancialProfileModel.findOne({ user }).lean(),
    TransactionModel.find({ user }).lean(),
    StatementModel.find({ user }).lean(),
    CategoryRuleModel.find({ user }).lean(),
    BudgetModel.findOne({ user }).lean(),
    GoalModel.find({ user }).lean(),
    ConversationModel.find({ user }).lean(),
    MessageModel.find({ user }).lean(),
  ]);
  res.setHeader('Content-Disposition', 'attachment; filename="nemo-data.json"');
  res.json({ exportedAt: new Date().toISOString(), account, profile, transactions, statements, categoryRules: rules, budget, goals, conversations, messages });
}

/** Deletes the account and every piece of data linked to it. Needs the password. */
export async function deleteAccount(req: Request, res: Response) {
  const { password } = req.body as z.infer<typeof deleteAccountSchema>;
  const user = await UserModel.findById(req.userId).select('+passwordHash');
  if (!user) throw notFound('Account not found.');
  if (!(await verifyPassword(password, user.passwordHash))) throw badRequest('That password isn’t right.', { password: 'That password isn’t right.' });
  const filter = { user: user._id };
  await Promise.all([
    FinancialProfileModel.deleteMany(filter),
    TransactionModel.deleteMany(filter),
    StatementModel.deleteMany(filter),
    CategoryRuleModel.deleteMany(filter),
    BudgetModel.deleteMany(filter),
    GoalModel.deleteMany(filter),
    MessageModel.deleteMany(filter),
    ConversationModel.deleteMany(filter),
  ]);
  await user.deleteOne();
  res.status(204).end();
}
