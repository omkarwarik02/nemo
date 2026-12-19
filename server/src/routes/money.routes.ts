import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createTransaction, createTransactionSchema, deleteTransaction, getTransaction, listTransactions, updateTransaction, updateTransactionSchema } from '../controllers/transactions.controller.js';
import { getBudget, putBudget, putBudgetSchema } from '../controllers/budgets.controller.js';
import {
  addContribution,
  contributionSchema,
  createGoal,
  createGoalSchema,
  deleteGoal,
  getGoal,
  listGoals,
  updateGoal,
  updateGoalSchema,
} from '../controllers/goals.controller.js';

export const moneyRouter = Router();
moneyRouter.use(['/transactions', '/budget', '/goals'], requireAuth);

moneyRouter.get('/transactions', listTransactions);
moneyRouter.post('/transactions', validateBody(createTransactionSchema), createTransaction);
moneyRouter.get('/transactions/:id', getTransaction);
moneyRouter.patch('/transactions/:id', validateBody(updateTransactionSchema), updateTransaction);
moneyRouter.delete('/transactions/:id', deleteTransaction);

moneyRouter.get('/budget', getBudget);
moneyRouter.put('/budget', validateBody(putBudgetSchema), putBudget);

moneyRouter.get('/goals', listGoals);
moneyRouter.post('/goals', validateBody(createGoalSchema), createGoal);
moneyRouter.get('/goals/:id', getGoal);
moneyRouter.patch('/goals/:id', validateBody(updateGoalSchema), updateGoal);
moneyRouter.delete('/goals/:id', deleteGoal);
moneyRouter.post('/goals/:id/contributions', validateBody(contributionSchema), addContribution);
