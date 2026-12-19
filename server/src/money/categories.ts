/**
 * Transaction categories, shared by statement import (Module 4) and manual
 * entries (Module 6). `profileKey` links each one to the onboarding spending
 * question it corresponds to, so actuals can be shown next to estimates.
 *
 * Kinds: expense and income count toward spending/income. `saving` (SIPs,
 * deposits) and `transfer` (between your own accounts) are money moving, not
 * money spent, so they're kept out of spending totals.
 */
export type CategoryKind = 'expense' | 'income' | 'saving' | 'transfer';
export type ProfileKey =
  | 'housing'
  | 'groceries'
  | 'transport'
  | 'utilities'
  | 'shopping'
  | 'entertainment'
  | 'subscriptions'
  | 'healthcare'
  | 'other'
  | 'repayments';

export type Category = { id: string; label: string; kind: CategoryKind; color: string; profileKey: ProfileKey | null };

export const categories = [
  // Spending
  { id: 'housing', label: 'Rent & home', kind: 'expense', color: '#B4533C', profileKey: 'housing' },
  { id: 'groceries', label: 'Groceries', kind: 'expense', color: '#4F7D3A', profileKey: 'groceries' },
  { id: 'food', label: 'Eating out', kind: 'expense', color: '#D4872B', profileKey: 'entertainment' },
  { id: 'transport', label: 'Transport', kind: 'expense', color: '#2F6E9E', profileKey: 'transport' },
  { id: 'bills', label: 'Bills & utilities', kind: 'expense', color: '#6B5FA8', profileKey: 'utilities' },
  { id: 'shopping', label: 'Shopping', kind: 'expense', color: '#B84A72', profileKey: 'shopping' },
  { id: 'entertainment', label: 'Entertainment', kind: 'expense', color: '#C99A1E', profileKey: 'entertainment' },
  { id: 'subscriptions', label: 'Subscriptions', kind: 'expense', color: '#3D8C8C', profileKey: 'subscriptions' },
  { id: 'health', label: 'Health', kind: 'expense', color: '#C0504D', profileKey: 'healthcare' },
  { id: 'education', label: 'Education', kind: 'expense', color: '#5A7FB8', profileKey: 'other' },
  { id: 'travel', label: 'Travel', kind: 'expense', color: '#2E8F6E', profileKey: 'other' },
  { id: 'emi', label: 'Loans & EMIs', kind: 'expense', color: '#8A4B2E', profileKey: 'repayments' },
  { id: 'cash', label: 'Cash withdrawals', kind: 'expense', color: '#7D7466', profileKey: 'other' },
  { id: 'transfers', label: 'Sent to people', kind: 'expense', color: '#9A6B4F', profileKey: 'other' },
  { id: 'fees', label: 'Bank charges', kind: 'expense', color: '#8C8279', profileKey: 'other' },
  { id: 'other', label: 'Other', kind: 'expense', color: '#A39A8E', profileKey: 'other' },
  // Saving / moving money
  { id: 'investments', label: 'Savings & investments', kind: 'saving', color: '#1A8F7B', profileKey: null },
  { id: 'self_transfer', label: 'Between my accounts', kind: 'transfer', color: '#9C9488', profileKey: null },
  // Income
  { id: 'salary', label: 'Salary', kind: 'income', color: '#3F7D4E', profileKey: null },
  { id: 'business', label: 'Business & freelance', kind: 'income', color: '#4D8A6A', profileKey: null },
  { id: 'refund', label: 'Refunds & cashback', kind: 'income', color: '#6F9A58', profileKey: null },
  { id: 'interest', label: 'Interest & dividends', kind: 'income', color: '#2F7F73', profileKey: null },
  { id: 'received', label: 'Received from people', kind: 'income', color: '#7F9A4E', profileKey: null },
  { id: 'other_income', label: 'Other income', kind: 'income', color: '#8CA77A', profileKey: null },
] as const satisfies readonly Category[];

export type CategoryId = (typeof categories)[number]['id'];
export const categoryIds = categories.map((c) => c.id) as [CategoryId, ...CategoryId[]];
export const categoryById = new Map<string, Category>(categories.map((c) => [c.id, c]));

/** Which categories make sense for money going out vs coming in. */
export const categoriesFor = (type: 'debit' | 'credit') =>
  categories.filter((c) => (type === 'credit' ? c.kind === 'income' || c.kind === 'transfer' : c.kind !== 'income')).map((c) => c.id as CategoryId);

export const fallbackCategory = (type: 'debit' | 'credit'): CategoryId => (type === 'credit' ? 'other_income' : 'other');
