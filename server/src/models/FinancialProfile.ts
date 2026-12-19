import { Schema, Types, model } from 'mongoose';

/**
 * A user's onboarding answers and the profile derived from them.
 * `answers` is the source of truth (question id → value, null = skipped);
 * `profile` is rebuilt from it on every save (see onboarding/questions.ts).
 */
const financialProfileSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    answers: { type: Schema.Types.Mixed, default: {} },
    /** The question the user was on, so "Continue" resumes exactly there. */
    cursor: { type: String, default: null },
    profile: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true, minimize: false },
);

export const FinancialProfileModel = model('FinancialProfile', financialProfileSchema);
