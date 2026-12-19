import { Schema, Types, model } from 'mongoose';

/** One chat with Nemo. Messages live in their own collection. */
const conversationSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'New chat', maxlength: 80 },
    lastMessageAt: { type: Date, default: Date.now },
    messageCount: { type: Number, default: 0 },
    preview: { type: String, default: '', maxlength: 140 },
  },
  { timestamps: true },
);
conversationSchema.index({ user: 1, lastMessageAt: -1 });

export const ConversationModel = model('Conversation', conversationSchema);
