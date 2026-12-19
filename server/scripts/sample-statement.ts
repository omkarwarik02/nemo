/**
 * Generates realistic sample bank statements (fictional bank, fictional people)
 * for testing the statement reader and for the demo.
 *
 *   npx tsx scripts/sample-statement.ts samples/statement.pdf
 *   npx tsx scripts/sample-statement.ts samples/statement-drcr.pdf --layout drcr
 *   npx tsx scripts/sample-statement.ts samples/statement-locked.pdf --password nemo1234
 *
 * Layouts: "columns" (Withdrawal | Deposit | Balance) and "drcr" (Amount Dr/Cr | Balance).
 */
import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) ?? 'samples/statement.pdf';
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const layout = (flag('layout') ?? 'columns') as 'columns' | 'drcr' | 'simple';
const password = flag('password');
const months = Number(flag('months') ?? 3);

/* ---------- Deterministic fake activity ---------- */

let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
const between = (lo: number, hi: number) => Math.round((lo + rand() * (hi - lo)) * 100) / 100;
const ref = () => String(Math.floor(1e11 + rand() * 9e11));

type Tx = { date: Date; narration: string; debit?: number; credit?: number };

function activity(): Tx[] {
  const txs: Tx[] = [];
  const start = new Date(2026, 8, 1); // Sep 2026
  for (let m = 0; m < months; m++) {
    const y = start.getFullYear();
    const mo = start.getMonth() + m;
    const day = (d: number) => new Date(y, mo, d);
    const monthName = day(1).toLocaleString('en-IN', { month: 'short' }).toUpperCase();

    txs.push({ date: day(1), narration: `NEFT CR-HDFC0000123-BRIGHTLEAF SOFTWARE PVT LTD-SALARY ${monthName} 2026`, credit: 68500 });
    txs.push({ date: day(2), narration: `UPI/${ref()}/MEERA IYER/meera.iyer@okaxis/Rent ${monthName}`, debit: 18000 });
    txs.push({ date: day(3), narration: `ACH D- BLUEOAK FINANCE LTD-EMI LOAN 4471${m}`, debit: 6200 });
    txs.push({ date: day(5), narration: `UPI/${ref()}/GROWW/groww.mf@hdfcbank/SIP Nifty Index`, debit: 5000 });
    txs.push({ date: day(6), narration: `UPI/${ref()}/BESCOM/bescom@icici/Electricity bill`, debit: between(1100, 1900) });
    txs.push({ date: day(7), narration: `UPI/${ref()}/AIRTEL/airtel@ybl/Postpaid bill`, debit: 599 });
    txs.push({ date: day(9), narration: `POS 4521XXXXXXXX9012 NETFLIX.COM`, debit: 649 });
    txs.push({ date: day(12), narration: `UPI/${ref()}/Spotify India/spotify@paytm/Premium`, debit: 119 });
    txs.push({ date: day(14), narration: `ATM WDL/NEMO DEMO BANK ATM KORAMANGALA`, debit: pick([2000, 3000, 5000]) });

    for (let i = 0; i < 7; i++) {
      const merchant = pick([
        ['SWIGGY', 'swiggy@icici'],
        ['ZOMATO', 'zomato@hdfcbank'],
        ['BLINKIT', 'blinkit@kotak'],
        ['ZEPTO', 'zepto@ybl'],
        ['BIGBASKET', 'bigbasket@axis'],
        ['UBER INDIA', 'uber@axisbank'],
        ['OLA', 'olacabs@icici'],
        ['RAPIDO', 'rapido@ybl'],
        ['AMAZON PAY', 'amazonpay@apl'],
        ['FLIPKART', 'flipkart@axisbank'],
        ['APOLLO PHARMACY', 'apollo@icici'],
        ['BOOKMYSHOW', 'bookmyshow@hdfcbank'],
        ['CHAI POINT', 'chaipoint@ybl'],
      ]);
      const big = ['AMAZON PAY', 'FLIPKART', 'BIGBASKET'].includes(merchant[0]);
      txs.push({ date: day(3 + Math.floor(rand() * 25)), narration: `UPI/${ref()}/${merchant[0]}/${merchant[1]}/Payment`, debit: big ? between(450, 3200) : between(90, 780) });
    }
    txs.push({ date: day(16), narration: `UPI/${ref()}/ARJUN NAIR/arjun.n@oksbi/Dinner split`, credit: between(300, 900) });
    txs.push({ date: day(19), narration: `IMPS/${ref()}/TO KAVYA SHAH/Birthday gift`, debit: 1500 });
    if (m === 1) txs.push({ date: day(21), narration: `REFUND/AMAZON PAY/${ref()}/Order cancelled`, credit: between(400, 1200) });
    if (m === months - 1) txs.push({ date: day(28), narration: `SB INTEREST CREDIT FOR QTR`, credit: between(180, 420) });
    txs.push({ date: day(27), narration: `SMS ALERT CHARGES INCL GST`, debit: 17.7 });
  }
  return txs.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/* ---------- Render ---------- */

const inr = (n: number) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const dd = (d: Date) =>
  layout === 'columns'
    ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`
    : `${String(d.getDate()).padStart(2, '0')} ${d.toLocaleString('en-GB', { month: 'short' })} ${d.getFullYear()}`;

const txs = activity();
const opening = 42317.56;

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const doc = new PDFDocument({
  size: 'A4',
  margins: { top: 36, left: 36, right: 36, bottom: 8 },
  info: { Title: 'Account Statement', Author: 'Nemo Demo Bank' },
  ...(password ? { userPassword: password, ownerPassword: `${password}-owner`, pdfVersion: '1.7' as const } : {}),
});
doc.pipe(fs.createWriteStream(out));

const cols =
  layout === 'columns'
    ? [
        { key: 'date', label: 'Date', x: 36, w: 48 },
        { key: 'narration', label: 'Narration', x: 88, w: 200 },
        { key: 'ref', label: 'Chq./Ref.No.', x: 292, w: 70 },
        { key: 'debit', label: 'Withdrawal Amt.', x: 366, w: 62, right: true },
        { key: 'credit', label: 'Deposit Amt.', x: 432, w: 58, right: true },
        { key: 'balance', label: 'Closing Balance', x: 494, w: 66, right: true },
      ]
    : layout === 'simple'
      ? [
          { key: 'date', label: 'Date', x: 36, w: 56 },
          { key: 'narration', label: 'Particulars', x: 96, w: 280 },
          { key: 'debit', label: 'Debit', x: 380, w: 80, right: true },
          { key: 'credit', label: 'Credit', x: 470, w: 90, right: true },
        ]
      : [
        { key: 'date', label: 'Txn Date', x: 36, w: 64 },
        { key: 'narration', label: 'Description', x: 104, w: 250 },
        { key: 'amount', label: 'Amount (INR)', x: 360, w: 90, right: true },
        { key: 'balance', label: 'Balance (INR)', x: 456, w: 104, right: true },
      ];

function pageHeader(first: boolean) {
  doc.font('Helvetica-Bold').fontSize(14).fillColor('#123').text('Nemo Demo Bank', 36, 36);
  doc.font('Helvetica').fontSize(8).fillColor('#555').text('Sample statement for testing. Not a real bank or account.', 36, 54);
  if (first) {
    doc.fontSize(9).fillColor('#000');
    doc.text('Account Holder: Ananya Rao', 36, 76);
    doc.text('Account No: XXXXXXXX4821   Type: Savings', 36, 89);
    const from = txs[0].date.toLocaleDateString('en-GB');
    const to = txs[txs.length - 1].date.toLocaleDateString('en-GB');
    doc.text(`Statement From: ${from}  To: ${to}`, 36, 102);
    if (layout !== 'simple') doc.text(`Opening Balance: ${inr(opening)}`, 36, 115);
  }
  const y = first ? 140 : 76;
  doc.font('Helvetica-Bold').fontSize(8).fillColor('#000');
  for (const c of cols) doc.text(c.label, c.x, y, { width: c.w, align: c.right ? 'right' : 'left' });
  doc.moveTo(36, y + 12).lineTo(560, y + 12).strokeColor('#999').stroke();
  doc.font('Helvetica').fontSize(8);
  return y + 18;
}

let y = pageHeader(true);
let balance = opening;
let page = 1;
for (const t of txs) {
  balance = Math.round((balance + (t.credit ?? 0) - (t.debit ?? 0)) * 100) / 100;
  const narrCol = cols.find((c) => c.key === 'narration')!;
  const h = Math.max(doc.heightOfString(t.narration, { width: narrCol.w }), 10) + 4;
  if (y + h > 790) {
    doc.fontSize(7).fillColor('#777').text(`Page ${page}`, 36, 806, { width: 524, align: 'center' });
    doc.addPage();
    page++;
    y = pageHeader(false);
    doc.fillColor('#000');
  }
  const values: Record<string, string> =
    layout === 'columns' || layout === 'simple'
      ? { date: dd(t.date), narration: t.narration, ref: ref().slice(0, 10), debit: t.debit ? inr(t.debit) : '', credit: t.credit ? inr(t.credit) : '', balance: inr(balance) }
      : { date: dd(t.date), narration: t.narration, amount: t.debit ? `${inr(t.debit)} Dr` : `${inr(t.credit!)} Cr`, balance: `${inr(balance)} Cr` };
  doc.fillColor('#000');
  for (const c of cols) doc.text(values[c.key], c.x, y, { width: c.w, align: c.right ? 'right' : 'left' });
  y += h;
}
doc.moveTo(36, y + 2).lineTo(560, y + 2).strokeColor('#999').stroke();
if (layout !== 'simple') doc.font('Helvetica-Bold').text(`Closing Balance: ${inr(balance)}`, 36, y + 10);
doc.font('Helvetica').fontSize(7).fillColor('#777').text(`Page ${page}`, 36, 806, { width: 524, align: 'center' });
doc.end();

const debits = txs.reduce((s, t) => s + (t.debit ?? 0), 0);
const credits = txs.reduce((s, t) => s + (t.credit ?? 0), 0);
console.log(`${out}: ${txs.length} transactions, ${page} pages, in ${inr(credits)}, out ${inr(debits)}, closing ${inr(balance)}${password ? ' (locked)' : ''}`);
