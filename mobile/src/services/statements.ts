import { api } from '@/lib/api';

/* Types mirror server/src/money/categories.ts and the statements controller. */

export type CategoryKind = 'expense' | 'income' | 'saving' | 'transfer';
export type Category = { id: string; label: string; kind: CategoryKind; color: string; profileKey: string | null };
export type TxType = 'debit' | 'credit';

export type Transaction = {
  id: string;
  statementId: string | null;
  source: 'statement' | 'manual';
  status: 'pending' | 'confirmed';
  date: string; // YYYY-MM-DD
  description: string;
  merchant: string;
  reference: string | null;
  amount: number;
  type: TxType;
  balance: number | null;
  category: string;
  categorySource: 'user' | 'rule' | 'ai' | 'default';
  needsReview: boolean;
  excluded: boolean;
  duplicate: boolean;
};

export type Statement = {
  id: string;
  status: 'review' | 'confirmed';
  fileName: string;
  fileSize: number;
  pages: number;
  bank: string | null;
  period: { from: string; to: string } | null;
  openingBalance: number | null;
  closingBalance: number | null;
  reconciliation: { checked: number; matched: number };
  method: 'rules' | 'ai';
  aiCategorised: boolean;
  createdAt: string;
  confirmedAt: string | null;
};

export type StatementSummary = {
  moneyIn: number;
  moneyOut: number;
  saved: number;
  net: number;
  byCategory: { category: string; total: number; count: number }[];
  counts: { total: number; included: number; needsReview: number; duplicates: number };
};

export type StatementPayload = { statement: Statement; summary: StatementSummary; transactions: Transaction[] };
export type PickedFile = { uri: string; name: string; size: number | null; mimeType: string | null };
export type TransactionChange = { category?: string; type?: TxType; excluded?: boolean; applyToSimilar?: boolean };

let categoriesCache: Promise<Category[]> | null = null;

export const statementsService = {
  /** Categories rarely change: fetched once per app session. */
  categories() {
    categoriesCache ??= api<{ categories: Category[] }>('/categories')
      .then((r) => r.categories)
      .catch((err) => {
        categoriesCache = null;
        throw err;
      });
    return categoriesCache;
  },

  list: () => api<{ statements: (Statement & { summary: StatementSummary })[] }>('/statements').then((r) => r.statements),
  get: (id: string) => api<StatementPayload>(`/statements/${id}`),

  upload(file: PickedFile, password?: string) {
    const form = new FormData();
    // React Native's FormData takes a file descriptor object for uploads.
    form.append('file', { uri: file.uri, name: file.name || 'statement.pdf', type: 'application/pdf' } as unknown as Blob);
    if (password) form.append('password', password);
    return api<StatementPayload>('/statements', { method: 'POST', body: form });
  },

  update: (statementId: string, txId: string, change: TransactionChange) =>
    api<{ transactions: Transaction[]; summary: StatementSummary }>(`/statements/${statementId}/transactions/${txId}`, { method: 'PATCH', body: change }),
  confirm: (id: string) => api<StatementPayload>(`/statements/${id}/confirm`, { method: 'POST' }),
  remove: (id: string) => api<void>(`/statements/${id}`, { method: 'DELETE' }),
};

/* ---------- Display helpers ---------- */

const SMALL_WORDS = new Set(['and', 'of', 'the', 'for', 'to']);

/** "swiggy" → "Swiggy", "meera iyer" → "Meera Iyer". Falls back to the raw description. */
export function displayName(t: Pick<Transaction, 'merchant' | 'description'>): string {
  const m = t.merchant && t.merchant !== 'unknown' ? t.merchant : '';
  if (!m) return t.description.slice(0, 40);
  return m
    .split(' ')
    // Short vowel-less words are abbreviations: "sb" → "SB", "sms" → "SMS".
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w.length <= 4 && !/[aeiou]/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-09-05" → "5 Sep" (or "5 Sep 2026" with year). */
export function shortDate(iso: string, withYear = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`;
}

export function periodLabel(p: { from: string; to: string } | null) {
  if (!p) return '';
  const sameYear = p.from.slice(0, 4) === p.to.slice(0, 4);
  return `${shortDate(p.from, !sameYear)} – ${shortDate(p.to, true)}`;
}

export function fileSizeLabel(bytes: number | null) {
  if (bytes == null) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
