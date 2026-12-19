import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

/** A savings goal. `saved` is the running total of contributions (withdrawals are negative). */
const contributionSchema = new Schema(
  {
    amount: { type: Number, required: true }, // + added, − taken out
    date: { type: String, required: true }, // YYYY-MM-DD
    note: { type: String, default: '', maxlength: 120 },
  },
  { _id: true, timestamps: { createdAt: true, updatedAt: false } },
);

const goalSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, maxlength: 60 },
    target: { type: Number, required: true, min: 1 },
    saved: { type: Number, default: 0 },
    targetDate: { type: String, default: null }, // YYYY-MM-DD
    color: { type: String, default: '#1A8F7B' },
    contributions: { type: [contributionSchema], default: [] },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type GoalDoc = HydratedDocument<InferSchemaType<typeof goalSchema>>;
export const GoalModel = model('Goal', goalSchema);
