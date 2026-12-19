import { aiAvailable, chatJson } from '../services/groq.js';
import { amountsInText, parseLeadingDate, type ParsedTx } from './parse.js';
import type { Line } from './pdf.js';

const LINES_PER_CHUNK = 90;
const MAX_CHUNKS = 8;

/**
 * Fallback for layouts the rule-based reader can't follow. The model reads
 * chunks of text and lists transactions; every amount it returns must appear
 * in that chunk's text and every date must be valid, or the row is dropped.
 * Nemo never shows a number that isn't on the statement.
 */
export async function extractWithAi(lines: Line[]): Promise<ParsedTx[]> {
  if (!aiAvailable()) return [];
  const out: ParsedTx[] = [];

  for (let c = 0; c < Math.min(MAX_CHUNKS, Math.ceil(lines.length / LINES_PER_CHUNK)); c++) {
    const chunk = lines.slice(c * LINES_PER_CHUNK, (c + 1) * LINES_PER_CHUNK);
    const text = chunk.map((l) => l.cells.map((x) => x.text).join('  |  ')).join('\n');
    const present = new Set(amountsInText(text).map((n) => n.toFixed(2)));
    if (!present.size) continue;

    try {
      const res = await chatJson<{ transactions: { date: string; description: string; amount: number; type: 'debit' | 'credit' }[] }>({
        schemaName: 'statement_rows',
        system: [
          'You extract transactions from the text of an Indian bank statement. Columns are separated by "|".',
          'List only real transaction rows (skip headers, opening/closing balance lines, summaries and page footers).',
          'date: the transaction date as YYYY-MM-DD (Indian statements are day-first).',
          'amount: the transaction amount exactly as printed (not the running balance), as a positive number.',
          'type: debit for money out (withdrawal, Dr), credit for money in (deposit, Cr).',
          'Never invent or compute values. If unsure about a row, leave it out.',
        ].join('\n'),
        user: text,
        schema: {
          type: 'object',
          additionalProperties: false,
          required: ['transactions'],
          properties: {
            transactions: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['date', 'description', 'amount', 'type'],
                properties: {
                  date: { type: 'string' },
                  description: { type: 'string' },
                  amount: { type: 'number' },
                  type: { type: 'string', enum: ['debit', 'credit'] },
                },
              },
            },
          },
        },
      });
      for (const t of res.transactions ?? []) {
        const date = parseLeadingDate(t.date);
        const amount = Math.round(Math.abs(t.amount) * 100) / 100;
        if (!date || !amount || !present.has(amount.toFixed(2))) continue; // not on the page → drop
        out.push({
          date: date.iso,
          description: t.description.replace(/\s+/g, ' ').trim().slice(0, 240) || 'Transaction',
          reference: null,
          amount,
          type: t.type,
          balance: null,
          directionSource: 'ai',
          raw: '',
        });
      }
    } catch (err) {
      console.warn('AI statement extraction failed:', (err as Error).message);
      break;
    }
  }
  return out;
}
