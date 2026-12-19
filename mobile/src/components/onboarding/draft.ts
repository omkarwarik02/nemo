import { formatMoney } from '@/lib/format';
import type { Question } from '@/services/onboarding';

/**
 * A question's in-progress answer while the user is editing it.
 * Typed input and voice results both write into the draft; only a complete
 * draft becomes an answer (toAnswer returns undefined until then).
 */
export type Draft =
  | { kind: 'choice'; value: string | null }
  | { kind: 'multi'; value: string[] }
  | { kind: 'amount'; amount: number | null; period: 'month' | 'year'; zero: boolean }
  | { kind: 'amounts'; values: Record<string, number | null> }
  | { kind: 'text'; text: string }
  | { kind: 'toggleAmounts'; has: boolean | null; values: Record<string, number | null> }
  | { kind: 'textAmount'; text: string; amount: number | null };

const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const nums = (v: unknown) => Object.fromEntries(Object.entries(obj(v)).filter(([, x]) => typeof x === 'number')) as Record<string, number>;

/** Start a draft from a saved answer (or empty). */
export function draftFrom(q: Question, answer: unknown): Draft {
  switch (q.kind) {
    case 'choice':
      return { kind: 'choice', value: typeof answer === 'string' ? answer : null };
    case 'multi':
      return { kind: 'multi', value: Array.isArray(answer) ? (answer as string[]) : [] };
    case 'amount': {
      if (q.periods) {
        const a = obj(answer);
        return { kind: 'amount', amount: typeof a.amount === 'number' ? a.amount : null, period: a.period === 'year' ? 'year' : 'month', zero: false };
      }
      const n = typeof answer === 'number' ? answer : null;
      return { kind: 'amount', amount: n === 0 && q.zeroOption ? null : n, period: 'month', zero: n === 0 && !!q.zeroOption };
    }
    case 'amounts':
      return { kind: 'amounts', values: nums(answer) };
    case 'text':
      return { kind: 'text', text: typeof answer === 'string' ? answer : '' };
    case 'toggleAmounts': {
      const a = obj(answer);
      return { kind: 'toggleAmounts', has: typeof a.has === 'boolean' ? a.has : null, values: nums(a.values) };
    }
    case 'textAmount': {
      const a = obj(answer);
      return { kind: 'textAmount', text: typeof a.text === 'string' ? a.text : '', amount: typeof a.amount === 'number' ? a.amount : null };
    }
  }
}

const filled = (r: Record<string, number | null>) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)) as Record<string, number>;

/** The answer to save, or undefined if the draft isn't complete yet. */
export function toAnswer(q: Question, d: Draft): unknown {
  switch (d.kind) {
    case 'choice':
      return d.value ?? undefined;
    case 'multi':
      return d.value.length ? d.value : undefined;
    case 'amount':
      if (d.zero) return 0;
      if (d.amount === null) return undefined;
      return q.kind === 'amount' && q.periods ? { amount: d.amount, period: d.period } : d.amount;
    case 'amounts': {
      const v = filled(d.values);
      return Object.keys(v).length ? v : undefined;
    }
    case 'text':
      return d.text.trim() ? d.text.trim() : undefined;
    case 'toggleAmounts':
      return d.has === null ? undefined : d.has ? { has: true, values: filled(d.values) } : { has: false };
    case 'textAmount':
      return d.text.trim() ? { text: d.text.trim(), amount: d.amount } : undefined;
  }
}

const money = (n: number) => formatMoney(n);
const labelOf = (q: Question, id: string) => ('options' in q ? q.options.find((o) => o.id === id)?.label : undefined) ?? id;
const fieldLabel = (q: Question, id: string) => ('fields' in q ? q.fields.find((f) => f.id === id)?.label : undefined) ?? id;

/** A short human-readable version of an answer, for the summary and voice confirmation. */
export function answerText(q: Question, answer: unknown): string {
  if (answer === null) return 'Skipped';
  if (answer === undefined) return 'Not answered yet';
  switch (q.kind) {
    case 'choice':
      return labelOf(q, String(answer));
    case 'multi':
      return (answer as string[]).map((id) => labelOf(q, id)).join(', ');
    case 'amount': {
      if (q.periods) {
        const a = obj(answer);
        return `${money(Number(a.amount))} a ${a.period === 'year' ? 'year' : 'month'}`;
      }
      const n = Number(answer);
      return n === 0 && q.zeroOption ? q.zeroOption : `${money(n)}${q.section === 'spending' ? ' a month' : ''}`;
    }
    case 'amounts':
      return Object.entries(nums(answer)).map(([k, v]) => `${fieldLabel(q, k)} ${money(v)}`).join(' · ');
    case 'text':
      return String(answer);
    case 'toggleAmounts': {
      const a = obj(answer);
      if (a.has !== true) return q.noLabel;
      const parts = Object.entries(nums(a.values)).map(([k, v]) => `${fieldLabel(q, k)} ${money(v)}`);
      return parts.length ? parts.join(' · ') : q.yesLabel;
    }
    case 'textAmount': {
      const a = obj(answer);
      return typeof a.amount === 'number' ? `${a.text} · target ${money(a.amount)}` : String(a.text);
    }
  }
}
