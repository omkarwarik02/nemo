import { env } from '../config/env.js';
import { HttpError } from '../lib/errors.js';

/**
 * Thin client for Groq's OpenAI-compatible API: speech-to-text (Whisper)
 * and chat completions with strict JSON-schema output.
 */
const BASE = 'https://api.groq.com/openai/v1';

export const voiceUnavailable = () =>
  new HttpError(503, "Voice isn't set up on the server yet. You can type your answer instead.", 'voice_unavailable');

function key() {
  if (!env.GROQ_API_KEY) throw voiceUnavailable();
  return env.GROQ_API_KEY;
}

async function groqFetch(path: string, init: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers: { Authorization: `Bearer ${key()}`, ...init.headers }, signal: AbortSignal.timeout(30000) });
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(502, "I couldn't reach the voice service. Please try again or type your answer.", 'ai_unreachable');
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error(`Groq ${path} failed: ${res.status} ${detail.slice(0, 300)}`);
    if (res.status === 429) throw new HttpError(429, "I'm getting a lot of requests right now. Give it a moment and try again.", 'ai_rate_limited');
    throw new HttpError(502, 'Something went wrong understanding that. Please try again or type your answer.', 'ai_failed');
  }
  return res.json();
}

/** Transcribes a short voice clip. `prompt` nudges spelling (e.g. "₹, lakh, EMI"). */
export async function transcribe(audio: Buffer, filename: string, mimeType: string, prompt?: string): Promise<string> {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audio)], { type: mimeType }), filename);
  form.append('model', env.GROQ_STT_MODEL);
  form.append('response_format', 'json');
  form.append('temperature', '0');
  if (prompt) form.append('prompt', prompt.slice(0, 600));
  const data = (await groqFetch('/audio/transcriptions', { method: 'POST', body: form })) as { text?: string };
  return (data.text ?? '').trim();
}

/** Chat completion that must return JSON matching `schema`. */
export async function chatJson<T>(opts: { system: string; user: string; schemaName: string; schema: object }): Promise<T> {
  const data = (await groqFetch('/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.GROQ_CHAT_MODEL,
      temperature: 0,
      messages: [
        { role: 'system', content: opts.system },
        { role: 'user', content: opts.user },
      ],
      response_format: { type: 'json_schema', json_schema: { name: opts.schemaName, strict: true, schema: opts.schema } },
    }),
  })) as { choices?: { message?: { content?: string } }[] };

  const content = data.choices?.[0]?.message?.content;
  try {
    return JSON.parse(content ?? '') as T;
  } catch {
    throw new HttpError(502, 'Something went wrong understanding that. Please try again or type your answer.', 'ai_bad_output');
  }
}

/** Multi-turn chat completion that must return JSON matching `schema`. */
export async function chatMessagesJson<T>(opts: { system: string; messages: { role: 'user' | 'assistant'; content: string }[]; schemaName: string; schema: object; temperature?: number }): Promise<T> {
  const data = (await groqFetch('/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.GROQ_CHAT_MODEL,
      temperature: opts.temperature ?? 0.3,
      messages: [{ role: 'system', content: opts.system }, ...opts.messages],
      response_format: { type: 'json_schema', json_schema: { name: opts.schemaName, strict: true, schema: opts.schema } },
    }),
  })) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  try {
    return JSON.parse(content ?? '') as T;
  } catch {
    throw new HttpError(502, 'Nemo got a little confused. Please try again.', 'ai_bad_output');
  }
}

/** Whether AI features can run (a key is configured). Callers fall back gracefully when not. */
export const aiAvailable = () => Boolean(env.GROQ_API_KEY);
