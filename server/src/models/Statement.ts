import { Schema, Types, model, type InferSchemaType, type HydratedDocument } from 'mongoose';

/**
 * An uploaded statement. The PDF itself is never stored: we keep only what we
 * read from it (the transactions) and a few facts about the file.
 */
const statementSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['review', 'confirmed'], default: 'review' },
    fileName: { type: String, required: true, maxlength: 200 },
    fileSize: { type: Number, required: true },
    pages: { type: Number, required: true },
    bank: { type: String, default: null },
    periodFrom: { type: String, default: null },
    periodTo: { type: String, default: null },
    openingBalance: { type: Number, default: null },
    closingBalance: { type: Number, default: null },
    /** Rows whose running balance could be checked, and how many matched. */
    reconciliation: { checked: { type: Number, default: 0 }, matched: { type: Number, default: 0 } },
    method: { type: String, enum: ['rules', 'ai'], default: 'rules' },
    aiCategorised: { type: Boolean, default: false },
    confirmedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type StatementDoc = HydratedDocument<InferSchemaType<typeof statementSchema>>;
export const StatementModel = model('Statement', statementSchema);
