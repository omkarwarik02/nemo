import { Schema, Types, model } from 'mongoose';
import { categoryIds } from '../money/categories.js';

/**
 * A correction Nemo learned: "transactions from this merchant, in this
 * direction, belong in this category". Applied first on future imports.
 */
const categoryRuleSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true },
    key: { type: String, required: true }, // `${type}:${merchantKey}`
    category: { type: String, enum: categoryIds, required: true },
  },
  { timestamps: true },
);
categoryRuleSchema.index({ user: 1, key: 1 }, { unique: true });

export const CategoryRuleModel = model('CategoryRule', categoryRuleSchema);
