/**
 * Money formatting. Default currency is INR with Indian digit grouping
 * (1,00,000). Change DEFAULT_CURRENCY once the user's profile stores one.
 */
export const DEFAULT_CURRENCY = 'INR';
const LOCALE = 'en-IN';

const formatters = new Map<string, Intl.NumberFormat>();

function getFormatter(currency: string, decimals: number) {
  const key = `${currency}:${decimals}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatters.set(key, f);
  }
  return f;
}

export type FormatMoneyOptions = {
  currency?: string;
  /** Show paise/cents. Defaults to false for whole amounts. */
  decimals?: boolean;
  /** Prefix + for positive values (used for income rows). */
  signed?: boolean;
  /** 1.2L / 3.4K style for tight spaces like chart labels. */
  compact?: boolean;
};

export function formatMoney(amount: number, opts: FormatMoneyOptions = {}): string {
  const { currency = DEFAULT_CURRENCY, decimals, signed = false, compact = false } = opts;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : signed && amount > 0 ? '+' : '';

  if (compact) {
    const symbol = getFormatter(currency, 0).format(0).replace(/[\d\s.,]/g, '');
    return `${sign}${symbol}${compactNumber(abs)}`;
  }

  const showDecimals = decimals ?? !Number.isInteger(abs);
  return `${sign}${getFormatter(currency, showDecimals ? 2 : 0).format(abs)}`;
}

function compactNumber(n: number): string {
  const trim = (x: number) => (x >= 100 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, ''));
  if (n >= 1e7) return `${trim(n / 1e7)}Cr`;
  if (n >= 1e5) return `${trim(n / 1e5)}L`;
  if (n >= 1e3) return `${trim(n / 1e3)}K`;
  return Math.round(n).toString();
}

/** Indian digit grouping for an input as it's typed (no symbol): 150000 → "1,50,000". */
const grouping = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
export function groupDigits(n: number | null | undefined): string {
  return n == null || !Number.isFinite(n) ? '' : grouping.format(n);
}

/** Reads digits back out of a grouped string. Empty → null. */
export function parseDigits(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 11);
  return digits ? Number(digits) : null;
}
