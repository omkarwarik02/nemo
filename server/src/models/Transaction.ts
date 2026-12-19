import { Schema, Types, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { categoryIds } from '../money/categories.js';

/**
 * One money movement. Created by statement import (status "pending" until the
 * user confirms the review) or by hand in Module 6 (source "manual").
 */
const transactionSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    statement: { type: Types.ObjectId, ref: 'Statement', default: null, index: true },
    source: { type: String, enum: ['statement', 'manual'], required: true },
    status: { type: String, enum: ['pending', 'confirmed'], default: 'confirmed' },

    date: { type: String, required: true }, // YYYY-MM-DD (a calendar date, no timezone games)
    description: { type: String, required: true, maxlength: 240 },
    merchant: { type: String, default: '' },
    reference: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: ['debit', 'credit'], required: true },
    balance: { type: Number, default: null },

    category: { type: String, enum: categoryIds, required: true },
    categorySource: { type: String, enum: ['user', 'rule', 'ai', 'default'], default: 'default' },
    /** How the direction was worked out (statement import only). */
    directionSource: { type: String, enum: ['marker', 'balance', 'column', 'keyword', 'ai', 'user', null], default: null },
    /** Something the user should glance at during review. */
    needsReview: { type: Boolean, default: false },
    /** Left out of totals (e.g. a duplicate of an earlier import). */
    excluded: { type: Boolean, default: false },
    duplicate: { type: Boolean, default: false },
    /** Income that repeats (manual entries): counts toward expected monthly income. Never auto-creates transactions. */
    recurrence: { type: String, enum: ['once', 'weekly', 'monthly', 'yearly'], default: 'once' },
  },
  { timestamps: true },
);
transactionSchema.index({ user: 1, status: 1, date: -1 });

export type TransactionData = InferSchemaType<typeof transactionSchema>;
export type TransactionDoc = HydratedDocument<TransactionData>;
export const TransactionModel = model('Transaction', transactionSchema);

export function toPublicTransaction(t: TransactionDoc) {
  return {
    id: t.id as string,
    statementId: t.statement ? String(t.statement) : null,
    source: t.source,
    status: t.status,
    date: t.date,
    description: t.description,
    merchant: t.merchant,
    reference: t.reference,
    amount: t.amount,
    type: t.type,
    balance: t.balance,
    category: t.category,
    categorySource: t.categorySource,
    needsReview: t.needsReview,
    excluded: t.excluded,
    duplicate: t.duplicate,
    recurrence: t.recurrence ?? 'once',
  };
}
