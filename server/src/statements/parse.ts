import { AMOUNT_RE, isAmount, type Line } from './pdf.js';

/**
 * Rule-based reader for bank statement tables. No AI involved: it finds rows
 * that start with a date, picks up the amounts on them, joins wrapped
 * descriptions, and works out money in vs out, preferring the running balance
 * (the most reliable signal) over column positions and Dr/Cr markers.
 */

export type TxType = 'debit' | 'credit';
export type DirectionSource = 'marker' | 'balance' | 'column' | 'keyword' | 'ai';

export type ParsedTx = {
  date: string; // YYYY-MM-DD
  description: string;
  reference: string | null;
  amount: number; // always positive
  type: TxType;
  balance: number | null;
  directionSource: DirectionSource;
  /** Raw text of the row, kept for checking AI output against the source. */
  raw: string;
};

export type ParseResult = {
  transactions: ParsedTx[];
  openingBalance: number | null;
  closingBalance: number | null;
  /** Rows whose balance we could check against the previous row, and how many matched. */
  reconciliation: { checked: number; matched: number };
  bank: string | null;
  period: { from: string; to: string } | null;
};

/* ---------- Dates ---------- */

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

const DATE_PATTERNS: { re: RegExp; parse: (m: RegExpMatchArray) => [number, number, number] }[] = [
  // 05/09/2026, 05-09-26, 05.09.2026 (Indian statements are day-first)
  { re: /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})\b/, parse: (m) => [Number(m[3]), Number(m[2]), Number(m[1])] },
  // 05 Sep 2026, 05-Sep-26, 5 Sept, 2026
  { re: /^(\d{1,2})[\s\-]?([A-Za-z]{3,4})[a-z]*[\s\-,]+(\d{2}|\d{4})\b/, parse: (m) => [Number(m[3]), MONTHS[m[2].toLowerCase()] ?? 0, Number(m[1])] },
  // 2026-09-05
  { re: /^(\d{4})-(\d{2})-(\d{2})\b/, parse: (m) => [Number(m[1]), Number(m[2]), Number(m[3])] },
];

/** A date at the start of `text`, as YYYY-MM-DD plus how many characters it used. */
export function parseLeadingDate(text: string): { iso: string; length: number } | null {
  const t = text.trim();
  for (const { re, parse } of DATE_PATTERNS) {
    const m = t.match(re);
    if (!m) continue;
    let [y, mo, d] = parse(m);
    if (y < 100) y += 2000;
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) continue;
    const date = new Date(Date.UTC(y, mo - 1, d));
    if (date.getUTCDate() !== d) continue; // 31/02 etc.
    return { iso: date.toISOString().slice(0, 10), length: m[0].length };
  }
  return null;
}

/* ---------- Amounts ---------- */

type Amount = { value: number; marker: TxType | null; negative: boolean };

export function parseAmount(s: string): Amount | null {
  const t = s.trim();
  if (!AMOUNT_RE.test(t)) return null;
  const marker = /cr$/i.test(t) ? 'credit' : /dr$/i.test(t) ? 'debit' : null;
  const negative = /^[-(]/.test(t);
  const value = Number(t.replace(/cr$|dr$/i, '').replace(/[^\d.]/g, ''));
  return Number.isFinite(value) ? { value, marker, negative } : null;
}

/** Amount-looking tokens anywhere in a string ("Opening Balance: 42,317.56"). */
export function amountsInText(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(/(?:₹|rs\.?|inr)?\s?(\d{1,3}(?:,\d{2,3})+\.\d{2}|\d+\.\d{2})/gi)) out.push(Number(m[1].replace(/,/g, '')));
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) < 0.015;
const round2 = (n: number) => Math.round(n * 100) / 100;

/* ---------- Rows ---------- */

const FOOTER_RE = /closing balance|opening balance|statement summary|end of statement|^total|grand total|page \d+|generated on|computer generated|carried forward|brought forward|b\/f|c\/f/i;
const REF_RE = /^(?=.*\d)[A-Z0-9]{8,}$/i;

type RowCell = { text: string; x: number; right: number };
type Row = {
  date: string;
  line: Line;
  desc: string[];
  reference: string | null;
  amounts: (Amount & { right: number })[];
  /** Index of the last line merged into this row (for continuation tracking). */
  lastY: number;
};

function rowFromLine(line: Line): Row | null {
  const first = line.cells[0];
  if (!first) return null;
  const date = parseLeadingDate(first.text);
  if (!date) return null;

  const cells: RowCell[] = [...line.cells];
  // The date may share a cell with the start of the description.
  const rest = first.text.trim().slice(date.length).trim();
  cells[0] = { ...first, text: rest };

  const desc: string[] = [];
  const amounts: Row['amounts'] = [];
  let reference: string | null = null;
  for (const c of cells) {
    const text = c.text.trim();
    if (!text) continue;
    // A lone "Dr"/"Cr" cell belongs to the amount just before it.
    if (/^(cr|dr)$/i.test(text) && amounts.length) {
      amounts[amounts.length - 1].marker = /cr/i.test(text) ? 'credit' : 'debit';
      continue;
    }
    const amount = isAmount(text) ? parseAmount(text) : null;
    if (amount) {
      amounts.push({ ...amount, right: c.right });
      continue;
    }
    if (parseLeadingDate(text)?.length === text.length) continue; // value date column
    if (REF_RE.test(text) && !reference && desc.length) {
      reference = text;
      continue;
    }
    desc.push(text);
  }
  if (!amounts.length) return null;
  return { date: date.iso, line, desc, reference, amounts, lastY: line.y };
}

export function parseStatement(lines: Line[]): ParseResult {
  const rows: Row[] = [];
  let openingBalance: number | null = null;
  let closingBalance: number | null = null;
  let current: Row | null = null;
  let rowGap = 12;

  for (const line of lines) {
    if (/opening balance/i.test(line.text) && openingBalance === null) {
      const a = amountsInText(line.text);
      if (a.length) openingBalance = a[a.length - 1];
    }
    if (/closing balance/i.test(line.text)) {
      const a = amountsInText(line.text);
      if (a.length) closingBalance = a[a.length - 1];
    }

    const row = rowFromLine(line);
    if (row) {
      if (current && current.line.page === line.page) rowGap = Math.min(30, Math.max(8, line.y - current.lastY));
      rows.push(row);
      current = row;
      continue;
    }
    // Wrapped description: same page, just below the row, no amounts, not a footer.
    if (
      current &&
      line.page === current.line.page &&
      line.y - current.lastY <= rowGap * 1.6 &&
      !line.cells.some((c) => isAmount(c.text)) &&
      !FOOTER_RE.test(line.text) &&
      (line.cells[0]?.x ?? 0) > (current.line.cells[0]?.x ?? 0) + 4
    ) {
      current.desc.push(line.cells.map((c) => c.text).join(' '));
      current.lastY = line.y;
      continue;
    }
    if (current && (line.page !== current.line.page || line.y - current.lastY > rowGap * 1.6)) current = null;
  }

  const transactions = resolveDirections(rows, openingBalance, findHeaderColumns(lines));
  const checked = transactions.reduce(
    (acc, t, i) => {
      const prev = i === 0 ? openingBalance : transactions[i - 1].balance;
      if (prev === null || t.balance === null) return acc;
      acc.checked++;
      if (close(round2(prev + (t.type === 'credit' ? t.amount : -t.amount)), t.balance)) acc.matched++;
      return acc;
    },
    { checked: 0, matched: 0 },
  );

  const dates = transactions.map((t) => t.date).sort();
  return {
    transactions,
    openingBalance,
    closingBalance,
    reconciliation: checked,
    bank: detectBank(lines),
    period: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null,
  };
}

/* ---------- Money in or out? ---------- */

const CREDIT_WORDS = /\b(salary|sal|refund|reversal|interest|int\.?\s?pd|cashback|dividend|neft cr|imps cr|upi cr|by transfer|received|deposit)\b/i;

function resolveDirections(rows: Row[], openingBalance: number | null, header: HeaderColumns | null): ParsedTx[] {
  // Does this statement have a running-balance column? (Most rows carry 2+ amounts.)
  const multi = rows.filter((r) => r.amounts.length >= 2).length;
  const hasBalance = rows.length > 0 && multi / rows.length >= 0.6;

  type Draft = { row: Row; amount: Amount & { right: number }; balance: number | null; type: TxType | null; source: DirectionSource | null };
  const drafts: Draft[] = rows.map((row) => {
    const amts = row.amounts;
    const balanceAmt = hasBalance && amts.length >= 2 ? amts[amts.length - 1] : null;
    const candidates = balanceAmt ? amts.slice(0, -1) : amts;
    return {
      row,
      amount: candidates[candidates.length - 1] ?? amts[0],
      // Balances marked "Dr" are overdrawn (negative).
      balance: balanceAmt ? (balanceAmt.marker === 'debit' || balanceAmt.negative ? -balanceAmt.value : balanceAmt.value) : null,
      type: null,
      source: null,
    };
  });

  // 1) Running balance: the change from the previous row tells us the direction.
  //    With 2+ candidate amounts (a debit and a credit column), pick the one that fits.
  let prevBalance = openingBalance;
  for (const d of drafts) {
    const candidates = d.balance !== null && d.row.amounts.length >= 2 ? d.row.amounts.slice(0, -1) : [d.amount];
    if (prevBalance !== null && d.balance !== null) {
      const delta = round2(d.balance - prevBalance);
      const fit = candidates.find((c) => close(c.value, Math.abs(delta)));
      if (fit && delta !== 0) {
        d.amount = fit;
        d.type = delta > 0 ? 'credit' : 'debit';
        d.source = 'balance';
      }
    }
    if (d.balance !== null) prevBalance = d.balance;
  }

  // 2) Explicit markers on the amount: "Dr"/"Cr", or a minus sign in a single-amount layout.
  for (const d of drafts) {
    if (d.type) continue;
    if (d.amount.marker) {
      d.type = d.amount.marker;
      d.source = 'marker';
    } else if (d.amount.negative) {
      d.type = 'debit';
      d.source = 'marker';
    }
  }

  // 3) Column position: learn where debits and credits sit from rows we're sure about.
  const learned = drafts.filter((d) => d.source === 'balance' || d.source === 'marker');
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const debitX = avg(learned.filter((d) => d.type === 'debit').map((d) => d.amount.right));
  const creditX = avg(learned.filter((d) => d.type === 'credit').map((d) => d.amount.right));
  const columnsDiffer = debitX !== null && creditX !== null && Math.abs(debitX - creditX) > 12;
  for (const d of drafts) {
    if (d.type) continue;
    if (columnsDiffer) {
      d.type = Math.abs(d.amount.right - debitX!) <= Math.abs(d.amount.right - creditX!) ? 'debit' : 'credit';
      d.source = 'column';
    } else if (header) {
      // No sure rows to learn from: use where the header says the columns are.
      d.type = Math.abs(d.amount.right - header.debitX) <= Math.abs(d.amount.right - header.creditX) ? 'debit' : 'credit';
      d.source = 'column';
    } else {
      // 4) Last resort: words in the description. Flagged for review later.
      d.type = CREDIT_WORDS.test(d.row.desc.join(' ')) ? 'credit' : 'debit';
      d.source = 'keyword';
    }
  }

  return drafts
    .filter((d) => d.amount.value > 0)
    .map((d) => ({
      date: d.row.date,
      description: cleanDescription(d.row.desc.join(' ')),
      reference: d.row.reference,
      amount: d.amount.value,
      type: d.type!,
      balance: d.balance,
      directionSource: d.source!,
      raw: d.row.line.text,
    }));
}

function cleanDescription(s: string) {
  return (
    s
      .replace(/\s+/g, ' ')
      .replace(/\s*\/\s*/g, '/')
      .replace(/-\s+/g, '-') // a wrap right after a hyphen
      .trim()
      .slice(0, 240) || 'Transaction'
  );
}

type HeaderColumns = { debitX: number; creditX: number };

/**
 * Where the header puts the withdrawal and deposit columns. Header cells can be
 * merged ("Deposit Amt. Closing Balance"), so we estimate each word's position
 * inside its cell. Returns the right edge of each column's label.
 */
function findHeaderColumns(lines: Line[]): HeaderColumns | null {
  const DEBIT = /withdrawal|withdrawals|debit|debits|paid out|\bdr\b/i;
  const CREDIT = /deposit|deposits|credit|credits|paid in|\bcr\b/i;
  for (const line of lines) {
    if (!DEBIT.test(line.text) || !CREDIT.test(line.text) || parseLeadingDate(line.cells[0]?.text ?? '')) continue;
    const pos = (re: RegExp) => {
      for (const c of line.cells) {
        const m = c.text.match(re);
        if (!m || m.index === undefined) continue;
        // Right edge of the label's phrase within the cell, proportionally.
        const after = c.text.slice(m.index).search(/\s{1}(?=[A-Z][a-z]+\s?(?:Balance|Amt|Bal))|$/);
        const end = m.index + (after > 0 ? after : m[0].length);
        return c.x + ((c.right - c.x) * end) / Math.max(c.text.length, 1);
      }
      return null;
    };
    const debitX = pos(DEBIT);
    const creditX = pos(CREDIT);
    if (debitX !== null && creditX !== null && Math.abs(debitX - creditX) > 12) return { debitX, creditX };
  }
  return null;
}

const BANKS: [RegExp, string][] = [
  [/hdfc bank/i, 'HDFC Bank'],
  [/icici bank/i, 'ICICI Bank'],
  [/state bank of india|\bsbi\b/i, 'State Bank of India'],
  [/axis bank/i, 'Axis Bank'],
  [/kotak/i, 'Kotak Mahindra Bank'],
  [/yes bank/i, 'Yes Bank'],
  [/idfc first/i, 'IDFC FIRST Bank'],
  [/indusind/i, 'IndusInd Bank'],
  [/bank of baroda/i, 'Bank of Baroda'],
  [/punjab national bank|\bpnb\b/i, 'Punjab National Bank'],
  [/canara bank/i, 'Canara Bank'],
  [/union bank of india/i, 'Union Bank of India'],
  [/federal bank/i, 'Federal Bank'],
  [/au small finance/i, 'AU Small Finance Bank'],
  [/nemo demo bank/i, 'Nemo Demo Bank'],
];

/** Bank name from the first page's header area only (narrations mention other banks). */
function detectBank(lines: Line[]): string | null {
  const head = lines.filter((l) => l.page === 1).slice(0, 12).map((l) => l.text).join(' ');
  return BANKS.find(([re]) => re.test(head))?.[1] ?? null;
}
