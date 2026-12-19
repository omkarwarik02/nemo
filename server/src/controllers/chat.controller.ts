import type { Request, Response } from 'express';
import { z } from 'zod';
import { notFound } from '../lib/errors.js';
import { ConversationModel } from '../models/Conversation.js';
import { MessageModel, toPublicMessage } from '../models/Message.js';
import { isObjectId } from '../statements/service.js';
import { buildSnapshot, nemoReply, titleFrom } from '../chat/service.js';
import { starterQuestions } from '../chat/offline.js';
import { aiAvailable } from '../services/groq.js';

type Conv = InstanceType<typeof ConversationModel>;
const toPublicConversation = (c: Conv) => ({
  id: c.id as string,
  title: c.title,
  preview: c.preview,
  messageCount: c.messageCount,
  lastMessageAt: c.lastMessageAt,
  createdAt: c.get('createdAt') as Date,
});

async function own(req: Request) {
  const id = String(req.params.id);
  const c = isObjectId(id) ? await ConversationModel.findOne({ _id: id, user: req.userId }) : null;
  if (!c) throw notFound('That chat no longer exists.');
  return c;
}

/** GET /chat: history, plus starter questions that fit the user's data. */
export async function listConversations(req: Request, res: Response) {
  const [convs, snapshot] = await Promise.all([ConversationModel.find({ user: req.userId, messageCount: { $gt: 0 } }).sort({ lastMessageAt: -1 }).limit(50), buildSnapshot(req.userId!)]);
  res.json({ conversations: convs.map(toPublicConversation), starters: starterQuestions(snapshot), ai: aiAvailable() });
}

export async function getConversation(req: Request, res: Response) {
  const c = await own(req);
  const messages = await MessageModel.find({ conversation: c._id }).sort({ createdAt: 1, _id: 1 });
  res.json({ conversation: toPublicConversation(c), messages: messages.map(toPublicMessage) });
}

export const sendSchema = z.object({
  text: z.string().trim().min(1, 'Type a question first.').max(1000, 'That’s a long one! Keep it under 1000 characters.'),
  conversationId: z.string().optional(),
});

/** POST /chat/messages: ask Nemo. Starts a new chat when no conversationId is given. */
export async function sendMessage(req: Request, res: Response) {
  const { text, conversationId } = req.body as z.infer<typeof sendSchema>;
  let conv: Conv;
  if (conversationId) {
    const found = isObjectId(conversationId) ? await ConversationModel.findOne({ _id: conversationId, user: req.userId }) : null;
    if (!found) throw notFound('That chat no longer exists.');
    conv = found;
  } else conv = await ConversationModel.create({ user: req.userId, title: titleFrom(text) });

  const previous = await MessageModel.find({ conversation: conv._id }).sort({ createdAt: -1, _id: -1 }).limit(12);
  const history = previous.reverse().map((m) => ({ role: m.role as 'user' | 'nemo', text: m.text }));

  const reply = await nemoReply(req.userId!, text, history);
  // Save both only once Nemo has answered, so a failure never leaves half a turn.
  const userMsg = await MessageModel.create({ conversation: conv._id, user: req.userId, role: 'user', text });
  const nemoMsg = await MessageModel.create({
    conversation: conv._id,
    user: req.userId,
    role: 'nemo',
    text: reply.answer,
    expression: reply.expression,
    suggestions: reply.suggestions,
    cards: reply.cards,
    source: reply.source,
  });
  conv.messageCount += 2;
  conv.lastMessageAt = new Date();
  conv.preview = reply.answer.slice(0, 140);
  await conv.save();

  res.status(201).json({ conversation: toPublicConversation(conv), messages: [toPublicMessage(userMsg), toPublicMessage(nemoMsg)] });
}

export const renameSchema = z.object({ title: z.string().trim().min(1, 'Give it a name.').max(80) });
export async function renameConversation(req: Request, res: Response) {
  const c = await own(req);
  c.title = (req.body as z.infer<typeof renameSchema>).title;
  await c.save();
  res.json({ conversation: toPublicConversation(c) });
}

export async function deleteConversation(req: Request, res: Response) {
  const c = await own(req);
  await MessageModel.deleteMany({ conversation: c._id });
  await c.deleteOne();
  res.status(204).end();
}
