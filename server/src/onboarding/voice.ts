import { chatJson } from '../services/groq.js';
import { answerSchema, type Question } from './questions.js';

/**
 * Turns a spoken answer into a structured answer for one question.
 * The model may only use what the person actually said; when it can't tell,
 * it says so (understood = false) instead of guessing. The app always shows
 * the result for confirmation before saving.
 */

type Extraction = {
  understood: boolean;
  clarification: string | null;
  choice: string | null;
  choices: string[];
  amount: number | null;
  period: string | null;
  has: boolean | null;
  text: string | null;
  fields: { id: string; amount: number }[];
};

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['understood', 'clarification', 'choice', 'choices', 'amount', 'period', 'has', 'text', 'fields'],
  properties: {
    understood: { type: 'boolean' },
    clarification: { type: ['string', 'null'] },
    choice: { type: ['string', 'null'] },
    choices: { type: 'array', items: { type: 'string' } },
    amount: { type: ['number', 'null'] },
    period: { type: ['string', 'null'] },
    has: { type: ['boolean', 'null'] },
    text: { type: ['string', 'null'] },
    fields: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'amount'],
        properties: { id: { type: 'string' }, amount: { type: 'number' } },
      },
    },
  },
};

const SYSTEM = `You turn a person's spoken answer to ONE question in a personal-finance app into structured data.
Rules:
- Use only what they actually said. Never invent, estimate or round a number they did not say.
- Money is in Indian rupees. Convert spoken amounts to plain numbers: "forty five thousand" = 45000, "45k" = 45000, "1.5 lakh" = 150000, "two crore" = 20000000, "twelve hundred" = 1200.
- If the answer is unclear, off-topic, or they ask to skip, set understood=false and write a short, friendly clarification (one sentence, max 20 words) in "clarification".
- Fill only the fields relevant to the question type; leave the rest null or empty.
- Answer with JSON only.`;

function describe(q: Question): string {
  const base = `Question: "${q.prompt}"${q.help ? ` (${q.help})` : ''}\n`;
  switch (q.kind) {
    case 'choice':
      return base + `Type: single choice. Put the best matching option id in "choice". Options:\n${q.options.map((o) => `- ${o.id}: ${o.label}`).join('\n')}`;
    case 'multi':
      return base + `Type: multiple choice. Put every matching option id in "choices". Options:\n${q.options.map((o) => `- ${o.id}: ${o.label}`).join('\n')}`;
    case 'amount':
      return (
        base +
        `Type: one amount in "amount".` +
        (q.periods ? ` Also set "period" to "month" or "year" depending on what they said (default "month" if they didn't say).` : '') +
        (q.zeroOption ? ` If they say something like "${q.zeroOption}", set amount to 0.` : '')
      );
    case 'amounts':
      return base + `Type: several monthly amounts. Put each amount they mention in "fields" with the matching id. Fields:\n${q.fields.map((f) => `- ${f.id}: ${f.label}${f.hint ? ` (${f.hint})` : ''}`).join('\n')}`;
    case 'text':
      return base + `Type: short text. Put a clean, short version of their answer in "text" (max 8 words).`;
    case 'toggleAmounts':
      return (
        base +
        `Type: yes/no with optional amounts. Set "has" to true or false. If true, put any amounts they mention in "fields" with the matching id. Fields:\n${q.fields.map((f) => `- ${f.id}: ${f.label}`).join('\n')}`
      );
    case 'textAmount':
      return base + `Type: what they are saving for. Put a short name in "text" (max 6 words) and the target in "amount" only if they said one.`;
  }
}

function toValue(q: Question, x: Extraction): unknown {
  const fields = Object.fromEntries(x.fields.map((f) => [f.id, f.amount]));
  switch (q.kind) {
    case 'choice':
      return x.choice;
    case 'multi':
      return x.choices;
    case 'amount':
      return q.periods ? { amount: x.amount, period: x.period === 'year' ? 'year' : 'month' } : x.amount;
    case 'amounts':
      return fields;
    case 'text':
      return x.text;
    case 'toggleAmounts':
      return x.has === true ? { has: true, values: fields } : x.has === false ? { has: false } : undefined;
    case 'textAmount':
      return { text: x.text, amount: x.amount };
  }
}

export type VoiceResult =
  | { understood: true; value: unknown }
  | { understood: false; clarification: string };

export async function extractAnswer(q: Question, transcript: string): Promise<VoiceResult> {
  if (!transcript) return { understood: false, clarification: "I didn't catch anything. Try again a little closer to the mic?" };

  const x = await chatJson<Extraction>({
    system: SYSTEM,
    user: `${describe(q)}\n\nTheir spoken answer: "${transcript}"`,
    schemaName: 'onboarding_answer',
    schema,
  });

  const fallback = "I didn't quite get that. Could you say it another way, or type it?";
  if (!x.understood) return { understood: false, clarification: x.clarification || fallback };

  // Same validation as a typed answer; anything invalid is treated as not understood.
  const parsed = answerSchema(q).safeParse(toValue(q, x));
  if (!parsed.success || parsed.data === null) return { understood: false, clarification: x.clarification || fallback };
  return { understood: true, value: parsed.data };
}
