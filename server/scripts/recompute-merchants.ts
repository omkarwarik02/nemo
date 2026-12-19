/** Re-derive merchant names after a change to merchantKey (dev maintenance). */
import mongoose from 'mongoose';
import { merchantKey } from '../src/statements/categorise.js';
import { TransactionModel } from '../src/models/Transaction.js';

await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27027/nemo');
let changed = 0;
for await (const t of TransactionModel.find({ source: 'statement' })) {
  const m = merchantKey(t.description);
  if (m !== t.merchant) {
    t.merchant = m;
    await t.save();
    changed++;
  }
}
console.log(`updated ${changed} merchant names`);
await mongoose.disconnect();
