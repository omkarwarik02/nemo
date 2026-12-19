import { api } from '@/lib/api';
import type { NemoExpression } from '@/components/nemo';

/* Mirrors server/src/controllers/chat.controller.ts */

export type ChatCard = { label: string; value: string; basis: 'actual' | 'estimate' };
export type ChatMessage = {
  id: string;
  role: 'user' | 'nemo';
  text: string;
  expression: NemoExpression;
  suggestions: string[];
  cards: ChatCard[];
  source: 'ai' | 'offline' | null;
  createdAt: string;
};
export type Conversation = { id: string; title: string; preview: string; messageCount: number; lastMessageAt: string; createdAt: string };

export const chatService = {
  list: () => api<{ conversations: Conversation[]; starters: string[]; ai: boolean }>('/chat'),
  get: (id: string) => api<{ conversation: Conversation; messages: ChatMessage[] }>(`/chat/${id}`),
  send: (text: string, conversationId?: string) =>
    api<{ conversation: Conversation; messages: [ChatMessage, ChatMessage] }>('/chat/messages', { method: 'POST', body: { text, ...(conversationId && { conversationId }) } }),
  rename: (id: string, title: string) => api<{ conversation: Conversation }>(`/chat/${id}`, { method: 'PATCH', body: { title } }),
  remove: (id: string) => api<void>(`/chat/${id}`, { method: 'DELETE' }),
};

/** "Just now", "2h ago", "Yesterday", "12 Nov". */
export function relativeTime(iso: string) {
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return `${Math.floor(diff / 3600)}h ago`;
  const y = new Date(today);
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
