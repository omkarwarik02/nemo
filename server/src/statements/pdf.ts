import { extractTextItems, getDocumentProxy } from 'unpdf';
import { HttpError } from '../lib/errors.js';

/** One word/run of text with its position (x from the left, y from the top of the page). */
export type Cell = { text: string; x: number; right: number };
/** A visual line of the page: cells sorted left to right. */
export type Line = { page: number; y: number; cells: Cell[]; text: string };

export const MAX_PAGES = 60;

/** Friendly, specific errors the app can act on (e.g. ask for a password). */
export const statementError = (code: string, message: string, status = 422) => new HttpError(status, message, code);

/**
 * Read a PDF into visual lines, keeping x positions so table columns can be
 * rebuilt. The file only ever lives in memory.
 */
export async function readPdfLines(data: Uint8Array, password?: string): Promise<{ pages: number; lines: Line[] }> {
  if (!looksLikePdf(data)) throw statementError('not_pdf', "That file doesn't look like a PDF. Please choose the PDF your bank gave you.", 400);

  let doc;
  try {
    doc = await getDocumentProxy(data, { password: password || undefined });
  } catch (err) {
    const e = err as { name?: string; code?: number };
    if (e?.name === 'PasswordException') {
      // pdf.js: 1 = password needed, 2 = wrong password.
      throw e.code === 2
        ? statementError('password_incorrect', "That password didn't work. Banks often use part of your name and date of birth. Check the email that came with it.")
        : statementError('password_required', 'This statement is password-protected. Enter its password and I’ll open it.');
    }
    throw statementError('unreadable_pdf', "I couldn't open this PDF. It may be damaged. Try downloading it from your bank again.");
  }

  try {
    if (doc.numPages > MAX_PAGES) {
      throw statementError('too_many_pages', `This statement has ${doc.numPages} pages. Please upload ${MAX_PAGES} pages or fewer (one to three months works best).`);
    }
    const { items } = await extractTextItems(doc);
    const lines: Line[] = [];
    items.forEach((pageItems, i) => lines.push(...groupIntoLines(pageItems, i + 1)));

    const textChars = lines.reduce((n, l) => n + l.text.replace(/\s/g, '').length, 0);
    if (textChars < 40) {
      throw statementError(
        'no_text',
        'This looks like a scanned or photographed statement, so there is no text for me to read. Please download the original PDF from your bank’s app or net banking.',
      );
    }
    return { pages: doc.numPages, lines };
  } finally {
    void doc.cleanup?.();
  }
}

function looksLikePdf(data: Uint8Array) {
  // "%PDF" may be preceded by a little junk; check the first 1 KB.
  const head = Buffer.from(data.subarray(0, 1024)).toString('latin1');
  return head.includes('%PDF');
}

type Item = { str: string; x: number; y: number; width: number; height: number };

/** Items whose baselines are within a small tolerance form one line. */
function groupIntoLines(items: Item[], page: number): Line[] {
  const words = items.filter((it) => it.str.trim()).map((it) => ({ ...it, y: -it.y })); // flip to top-down
  words.sort((a, b) => a.y - b.y || a.x - b.x);

  const rows: Item[][] = [];
  for (const w of words) {
    const tol = Math.max(2, (w.height || 8) * 0.45);
    const row = rows.find((r) => Math.abs(r[0].y - w.y) <= tol);
    if (row) row.push(w);
    else rows.push([w]);
  }

  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      const cells = mergeAdjacent(row);
      return { page, y: row[0].y, cells, text: cells.map((c) => c.text).join(' ') };
    })
    .sort((a, b) => a.y - b.y);
}

/** Join runs that sit right next to each other (pdfs often split words), keep real gaps as separate cells. */
function mergeAdjacent(row: Item[]): Cell[] {
  const cells: Cell[] = [];
  for (const it of row) {
    const text = it.str.replace(/\s+/g, ' ').trim();
    const last = cells[cells.length - 1];
    const gap = last ? it.x - last.right : Infinity;
    const space = (it.height || 8) * 0.25;
    if (last && gap < space) {
      last.text += text;
      last.right = it.x + it.width;
    } else if (last && gap < space * 4 && !isAmount(text) && !isAmount(last.text)) {
      // Same column, separate word.
      last.text += ' ' + text;
      last.right = it.x + it.width;
    } else {
      cells.push({ text, x: it.x, right: it.x + it.width });
    }
  }
  return cells;
}

/** 1,23,456.78 · 1234.50 · 500.00 Cr · -45.00 (two decimals are required to avoid picking up ref numbers). */
export const AMOUNT_RE = /^[-(]?(?:₹|rs\.?|inr)?\s?\d{1,3}(?:,\d{2,3})*(?:\.\d{2})\)?(?:\s?(?:cr|dr))?$|^[-(]?\d+\.\d{2}\)?(?:\s?(?:cr|dr))?$/i;
export const isAmount = (s: string) => AMOUNT_RE.test(s.trim());
