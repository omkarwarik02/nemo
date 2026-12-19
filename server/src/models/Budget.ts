import { Schema, Types, model } from 'mongoose';

/**
 * A user's monthly budget: an overall limit and optional per-category limits.
 * It repeats every calendar month; spending is computed from transactions.
 */
const budgetSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, unique: true },
    monthly: { type: Number, default: null, min: 0 },
    /** category id → monthly limit */
    categories: { type: Map, of: Number, default: {} },
  },
  { timestamps: true },
);

export const BudgetModel = model('Budget', budgetSchema);
