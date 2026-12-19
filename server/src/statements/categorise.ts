import { categoriesFor, categoryIds, fallbackCategory, type CategoryId } from '../money/categories.js';
import { aiAvailable, chatJson } from '../services/groq.js';
import type { TxType } from './parse.js';

export type CategorySource = 'user' | 'rule' | 'ai' | 'default';
export type Categorised = { category: CategoryId; categorySource: CategorySource; confidence: 'high' | 'low' };

/* ---------- Merchant key: "UPI/6240.../SWIGGY/swiggy@icici/Payment" → "swiggy" ---------- */

const NOISE = new Set([
  'upi', 'neft', 'imps', 'rtgs', 'ach', 'nach', 'pos', 'ecom', 'cr', 'dr', 'd', 'c', 'to', 'from', 'by', 'transfer', 'trf', 'payment', 'paid',
  'ref', 'txn', 'inb', 'mb', 'ib', 'refund', 'reversal', 'rev', 'order', 'cancelled', 'p2a', 'p2m', 'p2p', 'collect', 'pay', 'via', 'mob', 'net', 'banking', 'debit', 'credit', 'card', 'purchase',
]);
const COMPANY_WORDS = /\b(pvt|private|ltd|limited|llp|inc|india|technologies|technology|services|solutions|co|company|the)\b/g;

export function merchantKey(description: string): string {
  const parts = description
    .toLowerCase()
    .split(/[/|\-:*]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  let vpaHandle: string | null = null;
  for (const raw of parts) {
    if (raw.includes('@')) {
      vpaHandle ??= raw.split('@')[0].replace(/[^a-z]/g, '') || null;
      continue;
    }
    const words = raw
      .replace(/\.(com|in|co)\b/g, '')
      .split(/\s+/)
      .filter((w) => !NOISE.has(w) && !/\d{3,}/.test(w) && !/^x{2,}/.test(w) && !/^[a-z]{4}0[a-z0-9]{6}$/.test(w));
    const cleaned = words.join(' ').replace(COMPANY_WORDS, '').replace(/[^a-z& ]/g, ' ').replace(/\s+/g, ' ').trim();
    // Trailing filler ("sb interest for qtr") adds nothing to a name.
    const words2 = cleaned.split(' ').slice(0, 3);
    while (words2.length > 1 && /^(for|of|the|to|from|incl|qtr|on|at|in|and)$/.test(words2[words2.length - 1])) words2.pop();
    if (cleaned.length >= 2) return words2.join(' ');
  }
  return vpaHandle ?? 'unknown';
}

/* ---------- Rules ---------- */

type Rule = [RegExp, CategoryId];

// Order matters: specific before general (Instamart before Swiggy, refunds before Amazon).
const RULES: Rule[] = [
  [/\b(salary|sal cr|payroll)\b/, 'salary'],
  [/\b(refund|reversal|cashback|rev)\b/, 'refund'],
  [/\b(interest|int\.?\s?pd|int cr|dividend|sb int)\b/, 'interest'],
  [/\b(emi|loan|bajaj fin\w*|home ?loan)\b/, 'emi'],
  [/\b(sip|mutual ?fund|groww|zerodha|kuvera|upstox|indmoney|nps|ppf|recurring deposit|fixed deposit)\b/, 'investments'],
  [/\b(rent|nobroker|landlord|maintenance|society)\b/, 'housing'],
  [/\b(instamart|blinkit|zepto|bigbasket|grofers|dmart|jiomart|reliance fresh|spencer'?s|supermarket|kirana|grocery|grocer|milkbasket|country delight|nature'?s basket)\b/, 'groceries'],
  [/\b(swiggy|zomato|domino'?s|pizza|mcdonald'?s|kfc|starbucks|cafe|caf[eé]|restaurant|chai|burger|eatsure|box8|faasos|bakery|biryani)\b/, 'food'],
  [/\b(makemytrip|goibibo|cleartrip|indigo|air india|vistara|akasa|spicejet|oyo|airbnb|agoda|yatra|ixigo|booking\.com)\b/, 'travel'],
  [/\b(uber|ola|olacabs|rapido|irctc|metro|fastag|petrol|fuel|hpcl|bpcl|iocl|indian oil|parking|redbus|namma yatri|blusmart)\b/, 'transport'],
  [/\b(netflix|spotify|hotstar|prime video|amazon prime|youtube|apple\.com|icloud|google play|jiocinema|sonyliv|zee5|audible|chatgpt|openai)\b/, 'subscriptions'],
  [/\b(electricity|bescom|msedcl|tata power|adani elec\w*|bses|torrent power|tneb|kseb|water bill|gas bill|indane|hp gas|bharat gas|igl|mgl|airtel|jio|vodafone|vi|bsnl|act fibernet|broadband|hathway|recharge|dth|tata ?play|postpaid|prepaid)\b/, 'bills'],
  [/\b(amazon|flipkart|myntra|ajio|meesho|nykaa|tata cliq|croma|reliance digital|decathlon|ikea|lenskart|shoppers stop|westside|zara|uniqlo)\b/, 'shopping'],
  [/\b(bookmyshow|pvr|inox|cinepolis|steam|playstation|dream11|concert)\b/, 'entertainment'],
  [/\b(apollo|pharmeasy|1mg|netmeds|medplus|hospital|clinic|pharmacy|diagnostics?|practo|cult\.?fit|healthify)\b/, 'health'],
  [/\b(school|college|university|tuition|udemy|coursera|byju'?s|unacademy|upgrad)\b/, 'education'],
  [/\b(atm|cash wdl|cash withdrawal|atw|nwd)\b/, 'cash'],
  [/\b(charges?|chrg|annual fee|penalty|sms alert|amc|min bal)\b/, 'fees'],
];

const PERSON_CHANNEL = /\b(upi|imps|neft|rtgs)\b/i;
/** Looks like a person's name ("meera iyer"), not a business. */
const looksLikePerson = (key: string) => /^[a-z]+( [a-z]+){1,2}$/.test(key) && !/\b(store|mart|shop|enterprises|traders|foods|bank|finance)\b/.test(key);

export function categoriseByRules(description: string, type: TxType, userRules: Map<string, CategoryId>): Categorised {
  const allowed = new Set(categoriesFor(type));
  const key = merchantKey(description);

  const learned = userRules.get(`${type}:${key}`);
  if (learned && allowed.has(learned)) return { category: learned, categorySource: 'user', confidence: 'high' };

  const text = description.toLowerCase();
  for (const [re, category] of RULES) {
    if (allowed.has(category) && re.test(text)) return { category, categorySource: 'rule', confidence: 'high' };
  }
  if (PERSON_CHANNEL.test(description) && looksLikePerson(key)) {
    return { category: type === 'credit' ? 'received' : 'transfers', categorySource: 'rule', confidence: 'low' };
  }
  return { category: fallbackCategory(type), categorySource: 'default', confidence: 'low' };
}

/* ---------- AI for the unsure ones ---------- */

const AI_BATCH = 60;

/**
 * Asks the model to categorise rows the rules weren't sure about. Only the
 * description and direction are sent (no amounts). Never throws: if AI is
 * unavailable or fails, the rule-based guesses stand.
 */
export async function categoriseWithAi(items: { description: string; type: TxType }[]): Promise<(Categorised | null)[]> {
  const out: (Categorised | null)[] = items.map(() => null);
  if (!aiAvailable() || !items.length) return out;

  for (let start = 0; start < items.length; start += AI_BATCH) {
    const batch = items.slice(start, start + AI_BATCH);
    try {
      const res = await chatJson<{ items: { i: number; category: string; confident: boolean }[] }>({
        schemaName: 'categories',
        system: [
          'You categorise Indian bank transactions for a personal finance app.',
          `Allowed categories: ${categoryIds.join(', ')}.`,
          'Money out (debit) must use a spending, saving or transfer category; money in (credit) must use an income category or self_transfer.',
          'transfers = sent to a person; received = received from a person; self_transfer = between the user\'s own accounts.',
          'Set confident=false when the description is ambiguous (e.g. just a person\'s name or a reference number).',
          'Return one item per input, with the same i.',
        ].join('\n'),
        user: batch.map((b, i) => `${i}\t${b.type}\t${b.description.slice(0, 140)}`).join('\n'),
        schema: {
          type: 'object',
          additionalProperties: false,
          required: ['items'],
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['i', 'category', 'confident'],
                properties: { i: { type: 'integer' }, category: { type: 'string', enum: categoryIds }, confident: { type: 'boolean' } },
              },
            },
          },
        },
      });
      for (const r of res.items ?? []) {
        const item = batch[r.i];
        if (!item || !categoriesFor(item.type).includes(r.category as CategoryId)) continue;
        out[start + r.i] = { category: r.category as CategoryId, categorySource: 'ai', confidence: r.confident ? 'high' : 'low' };
      }
    } catch (err) {
      console.warn('AI categorisation skipped:', (err as Error).message);
      break;
    }
  }
  return out;
}
