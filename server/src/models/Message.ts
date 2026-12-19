import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const cardSchema = new Schema({ label: String, value: String, basis: { type: String, enum: ['actual', 'estimate'] } }, { _id: false });

const messageSchema = new Schema(
  {
    conversation: { type: Types.ObjectId, ref: 'Conversation', required: true, index: true },
    user: { type: Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['user', 'nemo'], required: true },
    text: { type: String, required: true, maxlength: 4000 },
    // Nemo only:
    expression: { type: String, enum: ['happy', 'thinking', 'concerned', 'celebrating', 'idle'], default: 'idle' },
    suggestions: { type: [String], default: [] },
    cards: { type: [cardSchema], default: [] },
    /** 'ai' = Groq; 'offline' = built-in answers from the same data. */
    source: { type: String, enum: ['ai', 'offline', null], default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type MessageDoc = HydratedDocument<InferSchemaType<typeof messageSchema>>;
export const MessageModel = model('Message', messageSchema);

export function toPublicMessage(m: MessageDoc) {
  return {
    id: m.id as string,
    role: m.role,
    text: m.text,
    expression: m.expression,
    suggestions: m.suggestions,
    cards: m.cards.map((c) => ({ label: c.label ?? '', value: c.value ?? '', basis: c.basis ?? 'actual' })),
    source: m.source,
    createdAt: m.get('createdAt') as Date,
  };
}
