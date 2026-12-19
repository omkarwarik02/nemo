import { monthName } from '../dashboard/months.js';
import { categories, categoryById } from '../money/categories.js';
import type { Snapshot } from './snapshot.js';
import type { NemoReply } from './types.js';

/**
 * Answers common questions straight from the snapshot when the AI service is
 * unavailable (no key, outage, rate limit). Less conversational, but every
 * number is still the user's own.
 */
const inr = (n: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n))}`;
const label = (id: string) => categoryById.get(id)?.label ?? id;
/** Mid-sentence label: lower-case, but keep acronyms (EMIs). */
const lower = (id: string) => label(id).replace(/\b([A-Z])([a-z])/g, (_, a: string, b: string) => a.toLowerCase() + b);

// Words people use → category ids.
const CATEGORY_WORDS: [RegExp, string][] = [
  [/food|eat|restaurant|swiggy|zomato|dining|takeaway|order(ing)? in/, 'food'],
  [/grocer|vegetable|blinkit|zepto|bigbasket|instamart/, 'groceries'],
  [/transport|uber|ola|cab|auto|fuel|petrol|metro|travel to work|commute|rapido/, 'transport'],
  [/rent|house|home/, 'housing'],
  [/bill|electric|utility|utilities|phone|internet|wifi|recharge/, 'bills'],
  [/shop|amazon|flipkart|myntra|cloth/, 'shopping'],
  [/subscri|netflix|spotify|prime|hotstar/, 'subscriptions'],
  [/movie|entertain|game/, 'entertainment'],
  [/emi|loan/, 'emi'],
  [/cash|atm/, 'cash'],
  [/health|medic|doctor|pharma/, 'health'],
  [/trip|holiday|flight|hotel/, 'travel'],
];

function latestMonth(s: Snapshot) {
  const full = [...s.months].reverse().find((m) => !m.partial && m.count > 0);
  return full ?? [...s.months].reverse().find((m) => m.count > 0) ?? null;
}

export function answerOffline(question: string, s: Snapshot): NemoReply {
  const q = question.toLowerCase();
  const m = latestMonth(s);
  const hasData = Boolean(m);
  const name = s.firstName ? `, ${s.firstName}` : '';
  const reply = (answer: string, expression: NemoReply['expression'], suggestions: string[], cards: NemoReply['cards'] = []): NemoReply => ({ answer, expression, suggestions: suggestions.slice(0, 3), cards });

  if (/^(hi|hey|hello|hii+|yo|namaste)\b/.test(q)) {
    return reply(`Hi${name}! Ask me anything about your money: where it goes, how a month went, your budget or your goals.`, 'happy', starterQuestions(s));
  }

  if (/what can you|help me with|who are you|what do you do/.test(q)) {
    return reply('I read your statements, entries, budget and goals, and answer questions about them: how a month went, where money goes, what you can afford, and where to cut back. Every number I give comes from your own data.', 'happy', starterQuestions(s));
  }

  if (/\b(invest\w*|crypto|stocks?|share market|mutual funds?|sip|bitcoin|gold|fd|fixed deposit|insurance|tax\w*)\b/.test(q)) {
    const left = s.actuals?.leftMonthly ?? s.profile?.estimatedLeftMonthly ?? null;
    const spend = s.actuals?.spendingMonthly ?? s.profile?.expenses.totalMonthly ?? null;
    const cushion = spend ? spend * 6 : null;
    const savings = s.profile?.savings.current ?? null;
    let answer = 'I’m not a licensed adviser, so I can’t pick investments for you, but here’s the usual order of things:\n• First, an emergency fund of about 6 months of spending';
    answer += cushion ? ` (for you, about ${inr(cushion)})` : '';
    answer += savings !== null && cushion ? (savings >= cushion ? ', which your savings already cover.' : `; you have about ${inr(savings)}.`) : '.';
    answer += '\n• Clear expensive debt before investing.\n• Then invest regularly, spread across options, and only put in what you won’t need for years. Risky bets like crypto should stay a small slice.';
    if (left && left > 0) answer += `\nYou usually have ${inr(left)} left each month to work with.`;
    answer += '\nFor specific products, a SEBI-registered adviser can help.';
    return reply(answer, 'thinking', ['How much do I save each month?', 'Where can I cut back?']);
  }

  if (!hasData && !s.profile) {
    return reply('I don’t know much about your money yet. Finish your money profile or import a bank statement, and I can answer questions like this with your real numbers.', 'thinking', ['What can you help me with?']);
  }

  // Afford / buy / purchase.
  const amountMatch = q.match(/(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|lakh|lac|l)?\b/);
  if (/afford|buy|purchase|can i get/.test(q)) {
    const left = s.actuals?.leftMonthly ?? s.profile?.estimatedLeftMonthly ?? null;
    const basis = s.actuals ? 'actual' : 'estimate';
    let price: number | null = null;
    if (amountMatch) {
      price = Number(amountMatch[1].replace(/,/g, ''));
      const unit = amountMatch[2];
      if (unit === 'k' || unit === 'thousand') price *= 1000;
      if (unit && /^l/.test(unit)) price *= 100000;
    }
    if (left === null) return reply('I need to know what comes in and goes out each month to answer that. Import a statement or finish your money profile first.', 'thinking', ['What can you help me with?']);
    // "Can I afford the laptop?" → the price they gave during setup.
    const goal = s.profile?.purchaseGoal;
    if ((!price || price < 50) && goal?.target && q.includes(goal.what.toLowerCase().replace(/^(a|an|the|new)\s+/, '').split(' ')[0])) price = goal.target;
    if (!price || price < 50) return reply(`You usually have about ${inr(left)} left each month${basis === 'estimate' ? ' (an estimate from your answers)' : ''}. Tell me the price and I’ll work out how long it would take to save for it.`, 'thinking', ['Can I afford a ₹60,000 phone?', 'How much do I save each month?']);
    if (left <= 0) return reply(`Right now more goes out than comes in (about ${inr(-left)} a month), so I’d hold off on ${inr(price)} until we free some room. Want to look at where to cut?`, 'concerned', ['Where can I cut back?', 'Where does most of my money go?'], [{ label: 'Left each month', value: inr(left), basis }]);
    const months = Math.ceil(price / left);
    const savings = s.profile?.savings.current ?? null;
    let answer = months <= 1 ? `Yes. ${inr(price)} is within the ${inr(left)} you usually have left in a month.` : `Saving the ${inr(left)} you usually have left each month, ${inr(price)} would take about ${months} months.`;
    if (savings && savings >= price && months > 1) answer += ` You could pay from your ${inr(savings)} savings, but then rebuilding them takes the same ${months} months.`;
    answer += basis === 'estimate' ? ' (Based on your setup answers, so treat it as an estimate.)' : '';
    return reply(answer, months <= 3 ? 'happy' : 'thinking', ['Make it a savings goal', 'Where can I cut back to get there faster?'], [
      { label: 'Left each month', value: inr(left), basis },
      { label: 'Time to save', value: `${months} month${months === 1 ? '' : 's'}`, basis: 'estimate' },
    ]);
  }

  // Budget.
  if (/budget|left this month|left to spend|can i (still )?spend|spend this month|remaining/.test(q)) {
    const b = s.budget;
    if (!b || b.monthly === null) {
      const typical = s.actuals?.spendingMonthly ?? s.profile?.expenses.totalMonthly ?? null;
      return reply(`You don’t have a monthly budget yet.${typical ? ` You usually spend about ${inr(typical)} a month, which would be a sensible starting point.` : ''} You can set one in Money → Budgets.`, 'thinking', ['Where does most of my money go?', 'How did last month go?']);
    }
    const over = b.spent > b.monthly;
    const answer = over
      ? `You’re ${inr(b.spent - b.monthly)} over this month’s ${inr(b.monthly)} budget, with ${b.daysLeft} days to go. Let’s keep the rest of the month light.`
      : `You have ${inr(b.remaining ?? 0)} left of your ${inr(b.monthly)} budget${b.perDay !== null ? `, about ${inr(b.perDay)} a day for the next ${b.daysLeft} days` : ''}.`;
    const overCats = b.categories.filter((c) => c.spent > c.limit);
    return reply(answer + (overCats.length ? ` Over in: ${overCats.map((c) => label(c.category)).join(', ')}.` : ''), over ? 'concerned' : 'happy', ['Where am I overspending?', 'How did last month go?'], [
      { label: 'Spent', value: inr(b.spent), basis: 'actual' },
      { label: over ? 'Over by' : 'Left', value: inr(Math.abs(b.monthly - b.spent)), basis: 'actual' },
    ]);
  }

  // Goals.
  if (/goal|saving for|laptop|target/.test(q)) {
    const g = s.goals.find((x) => !x.completedAt) ?? s.goals[0];
    if (!g) {
      const p = s.profile?.purchaseGoal;
      return reply(p ? `You mentioned saving for ${p.what}${p.target ? ` (${inr(p.target)})` : ''}, but there’s no goal set up yet. Make one in Money → Goals and I’ll track it with you.` : 'You don’t have a savings goal yet. Create one in Money → Goals and I’ll keep you on track.', 'thinking', ['How much do I save each month?']);
    }
    const answer = g.completedAt
      ? `You reached ${g.name}: ${inr(g.target)} saved!`
      : `${g.name}: ${inr(g.saved)} of ${inr(g.target)} saved (${Math.floor(g.progress * 100)}%).${g.perMonthNeeded ? ` About ${inr(g.perMonthNeeded)} a month gets you there by your target date.` : ` ${inr(g.remaining)} to go.`}`;
    return reply(answer, g.completedAt ? 'celebrating' : g.progress >= 0.5 ? 'happy' : 'idle', ['How much do I save each month?', 'Where can I cut back?'], [{ label: g.name, value: `${Math.floor(g.progress * 100)}%`, basis: 'actual' }]);
  }

  // Savings / how much do I save / income.
  if (/save|saving|left over|leftover/.test(q) && !/cut|tip/.test(q)) {
    if (s.actuals) {
      const a = s.actuals;
      return reply(`On average you bring in ${inr(a.incomeMonthly)} and spend ${inr(a.spendingMonthly)} a month. ${a.savingMonthly > 0 ? `You put ${inr(a.savingMonthly)} into savings or investments, ` : ''}leaving about ${inr(a.leftMonthly)} unspent. That’s ${Math.round(((a.leftMonthly + a.savingMonthly) / Math.max(1, a.incomeMonthly)) * 100)}% of your income kept.`, 'happy', ['Where can I cut back?', 'Can I afford a ₹60,000 phone?'], [
        { label: 'Kept each month', value: inr(a.leftMonthly + a.savingMonthly), basis: 'actual' },
      ]);
    }
    if (s.profile?.estimatedLeftMonthly != null) return reply(`From your answers, about ${inr(s.profile.estimatedLeftMonthly)} is left each month. That’s an estimate until you import a statement.`, 'thinking', ['Where does most of my money go?']);
  }

  // Cut back / tips.
  if (/cut|reduce|less|tip|advice|improve|overspend/.test(q) && m) {
    const flexible = m.byCategory.filter((c) => !['housing', 'emi', 'bills', 'fees'].includes(c.category)).slice(0, 3);
    if (!flexible.length) return reply('Most of your spending is fixed costs like rent and EMIs. The biggest lever is probably income or refinancing, not small cuts.', 'thinking', ['How much do I save each month?']);
    const lines = flexible.map((c) => {
      const tip: Record<string, string> = {
        food: 'set a weekly eating-out amount',
        transport: 'batch trips or try a monthly pass',
        shopping: 'wait 48 hours before non-essential buys',
        subscriptions: 'cancel the ones you didn’t use last month',
        cash: 'note what the cash goes on; it hides spending',
        transfers: 'check which transfers are really spending',
        entertainment: 'pick one paid outing a week',
        groceries: 'plan the week’s meals before shopping',
      };
      return `${label(c.category)} (${inr(c.total)}): ${tip[c.category] ?? 'see which of these you’d skip next month'}`;
    });
    const save = Math.round(flexible.reduce((a, c) => a + c.total, 0) * 0.15);
    return reply(`In ${monthName(m.key)}, the spending you have most control over was:\n• ${lines.join('\n• ')}\nTrimming these by 15% would free up about ${inr(save)} a month.`, 'thinking', ['Help me set a budget', `How much did I spend on ${lower(flexible[0].category)}?`], [
      { label: 'Possible monthly saving', value: inr(save), basis: 'estimate' },
    ]);
  }

  // A specific category ("how much on food?").
  const cat = CATEGORY_WORDS.find(([re]) => re.test(q))?.[1];
  if (cat && m) {
    const per = s.months.filter((x) => x.count > 0).map((x) => ({ key: x.key, partial: x.partial, total: x.byCategory.find((c) => c.category === cat)?.total ?? 0 }));
    const latest = per.find((x) => x.key === m.key)!;
    const others = per.filter((x) => x.key !== m.key && !x.partial);
    const avg = others.length ? others.reduce((a, x) => a + x.total, 0) / others.length : null;
    const top = s.topMerchants.filter((x) => x.category === cat).slice(0, 3);
    const limit = s.budget?.categories.find((c) => c.category === cat);
    let answer = latest.total > 0 ? `You spent ${inr(latest.total)} on ${lower(cat)} in ${monthName(m.key)}${m.partial ? ' so far' : ''}.` : `Nothing went on ${lower(cat)} in ${monthName(m.key)}${m.partial ? ' so far' : ''}.`;
    if (avg !== null) answer += latest.total > avg * 1.1 ? ` That’s more than your usual ${inr(avg)}.` : latest.total < avg * 0.9 ? ` That’s less than your usual ${inr(avg)}. Nice.` : ` About your usual.`;
    if (top.length) answer += ` Most of it went to ${top.map((t) => `${t.name} (${inr(t.total)})`).join(', ')} over the last 90 days.`;
    if (limit) answer += ` This month: ${inr(limit.spent)} of your ${inr(limit.limit)} budget.`;
    return reply(answer, avg !== null && latest.total > avg * 1.1 ? 'concerned' : 'idle', [`How can I spend less on ${lower(cat)}?`, 'Where does most of my money go?', 'How did last month go?'], [
      { label: `${label(cat)} · ${monthName(m.key)}`, value: inr(latest.total), basis: 'actual' },
      ...(avg !== null ? [{ label: 'Usual month', value: inr(avg), basis: 'actual' as const }] : []),
    ]);
  }

  // Compare months / last month.
  if (/month|compare|last|how did|summary|overview|doing/.test(q) && m) {
    const prev = s.months[s.months.indexOf(m) - 1];
    let answer = `In ${monthName(m.key)} you brought in ${inr(m.income)}, spent ${inr(m.spent)}${m.saved ? ` and saved ${inr(m.saved)}` : ''}, leaving ${inr(m.left)}.`;
    if (prev && prev.count) {
      const d = m.spent - prev.spent;
      answer += ` Spending was ${inr(Math.abs(d))} ${d >= 0 ? 'more' : 'less'} than ${monthName(prev.key)}.`;
    }
    if (m.byCategory[0]) answer += ` Biggest cost: ${lower(m.byCategory[0].category)} at ${inr(m.byCategory[0].total)}.`;
    return reply(answer, m.left >= 0 ? 'happy' : 'concerned', ['Where can I cut back?', 'How much do I save each month?'], [
      { label: 'In', value: inr(m.income), basis: 'actual' },
      { label: 'Spent', value: inr(m.spent), basis: 'actual' },
    ]);
  }

  // Where does money go (default with data).
  if (m) {
    const top = m.byCategory.slice(0, 4);
    return reply(`In ${monthName(m.key)}, most of your money went to ${top.map((c) => `${lower(c.category)} (${inr(c.total)})`).join(', ')}. Ask me about any of these, or about your budget and goals.`, 'idle', ['Where can I cut back?', 'How did last month go?', 'How much do I save each month?'], top.slice(0, 2).map((c) => ({ label: label(c.category), value: inr(c.total), basis: 'actual' as const })));
  }

  return reply('I can answer that better once I see real transactions. Import a bank statement and ask me again.', 'thinking', ['What can you help me with?']);
}

/** Starter questions that fit what the user actually has. */
export function starterQuestions(s: Snapshot): string[] {
  const out: string[] = [];
  const m = [...s.months].reverse().find((x) => x.count > 0);
  if (m) out.push(`How did ${monthName(m.key)} go?`);
  if (m?.byCategory.some((c) => c.category === 'food')) out.push('How much do I spend on eating out?');
  else if (m?.byCategory[0]) out.push(`How much goes on ${lower(m.byCategory[0].category)}?`);
  if (s.budget) out.push('How much can I still spend this month?');
  if (s.profile?.purchaseGoal?.target) out.push(`Can I afford the ${s.profile.purchaseGoal.what.toLowerCase()}?`);
  else if (s.goals.some((g) => !g.completedAt)) out.push('Am I on track for my goal?');
  if (m) out.push('Where can I cut back?');
  if (!out.length) out.push('What can you help me with?', 'How should I start budgeting?');
  return [...new Set(out)].slice(0, 4);
}

export const allCategoryIds = categories.map((c) => c.id);
