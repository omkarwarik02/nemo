import { z } from 'zod';

/**
 * Financial onboarding, defined as data.
 *
 * This file is the single source of truth: the app renders these questions,
 * the server validates answers against them, and voice answers are extracted
 * using the same definitions. Reordering or adding a question is a data change.
 *
 * Answers are stored per question id. `null` means "skipped": everything is
 * skippable, so onboarding can always be completed.
 */

export type SectionId = 'personal' | 'income' | 'spending' | 'savings' | 'goals' | 'challenges';

export type Section = {
  id: SectionId;
  title: string;
  /** What Nemo says when the section starts. */
  intro: string;
  /** What Nemo says when it's done. */
  done: string;
};

export type Option = { id: string; label: string };
export type AmountFieldDef = { id: string; label: string; hint?: string; perMonth?: boolean };

type Base = {
  id: string;
  section: SectionId;
  /** Short name for summaries ("Take-home pay"). */
  label: string;
  /** Nemo's question, in his voice. */
  prompt: string;
  help?: string;
  /** Only ask when another answer matches. */
  when?: { q: string; in?: string[]; notIn?: string[]; includes?: string };
  /** Label for the skip button. */
  skipLabel?: string;
};

export type Question =
  | (Base & { kind: 'choice'; options: Option[] })
  | (Base & { kind: 'multi'; options: Option[]; exclusive?: string })
  | (Base & { kind: 'amount'; placeholder?: string; periods?: boolean; zeroOption?: string })
  | (Base & { kind: 'amounts'; fields: AmountFieldDef[] })
  | (Base & { kind: 'text'; placeholder?: string })
  | (Base & { kind: 'toggleAmounts'; yesLabel: string; noLabel: string; fields: AmountFieldDef[] })
  | (Base & { kind: 'textAmount'; placeholder?: string; amountLabel: string });

export const sections: Section[] = [
  { id: 'personal', title: 'About you', intro: "Let's start with you. Just a few quick ones.", done: 'Nice to meet you properly!' },
  { id: 'income', title: 'Income', intro: "Now, what's coming in. Rough numbers are totally fine.", done: 'Income, sorted.' },
  { id: 'spending', title: 'Monthly spending', intro: "Next, where it usually goes. Your best guess is perfect; we'll refine it later.", done: 'Got a picture of your month.' },
  { id: 'savings', title: 'Savings & debts', intro: "Let's look at what you've built up, and anything you owe.", done: 'That helps a lot. Thank you.' },
  { id: 'goals', title: 'Goals', intro: 'The fun part. What do you want your money to do for you?', done: "Goals noted. We'll work towards them together." },
  { id: 'challenges', title: 'Challenges', intro: 'Last one. What makes money feel hard right now?', done: 'All done! You did great.' },
];

const perMonth = true;

export const questions: Question[] = [
  // About you
  {
    id: 'p.age',
    label: 'Age',
    section: 'personal',
    kind: 'choice',
    prompt: 'How old are you?',
    help: 'A range is plenty.',
    options: [
      { id: '18_24', label: '18–24' },
      { id: '25_34', label: '25–34' },
      { id: '35_44', label: '35–44' },
      { id: '45_54', label: '45–54' },
      { id: '55_plus', label: '55 or older' },
    ],
  },
  {
    id: 'p.employment',
    label: 'Work',
    section: 'personal',
    kind: 'choice',
    prompt: 'What does work look like for you?',
    options: [
      { id: 'salaried', label: 'Salaried job' },
      { id: 'self_employed', label: 'Self-employed or own a business' },
      { id: 'freelancer', label: 'Freelance or gig work' },
      { id: 'student', label: 'Student' },
      { id: 'between_jobs', label: 'Between jobs' },
      { id: 'retired', label: 'Retired' },
    ],
  },
  {
    id: 'p.occupation',
    label: 'Occupation',
    section: 'personal',
    kind: 'text',
    prompt: 'And what do you do?',
    placeholder: 'e.g. Product designer',
    when: { q: 'p.employment', notIn: ['student', 'between_jobs', 'retired'] },
  },

  // Income
  {
    id: 'i.amount',
    label: 'Take-home pay',
    section: 'income',
    kind: 'amount',
    prompt: 'How much do you take home after tax?',
    help: 'The amount that actually lands in your account.',
    periods: true,
  },
  {
    id: 'i.frequency',
    label: 'Paid',
    section: 'income',
    kind: 'choice',
    prompt: 'How often do you get paid?',
    options: [
      { id: 'monthly', label: 'Once a month' },
      { id: 'twice_monthly', label: 'Twice a month' },
      { id: 'weekly', label: 'Every week' },
      { id: 'irregular', label: 'It varies' },
    ],
  },
  {
    id: 'i.source',
    label: 'Main source',
    section: 'income',
    kind: 'choice',
    prompt: 'Where does most of it come from?',
    options: [
      { id: 'salary', label: 'Salary' },
      { id: 'business', label: 'My business' },
      { id: 'freelance', label: 'Freelance or gig work' },
      { id: 'pension', label: 'Pension' },
      { id: 'family', label: 'Family support' },
      { id: 'other', label: 'Something else' },
    ],
  },
  {
    id: 'i.extra',
    label: 'Other income',
    section: 'income',
    kind: 'toggleAmounts',
    prompt: 'Any other money coming in each month?',
    help: 'Side gigs, rent from a property, interest…',
    yesLabel: 'Yes',
    noLabel: "No, that's it",
    fields: [
      { id: 'side', label: 'Side gig or freelance', perMonth },
      { id: 'rental', label: 'Rent from property', perMonth },
      { id: 'investments', label: 'Interest & investments', perMonth },
      { id: 'other', label: 'Anything else', perMonth },
    ],
  },

  // Monthly spending (all self-reported estimates)
  {
    id: 'e.housing',
    label: 'Rent or home loan',
    section: 'spending',
    kind: 'amount',
    prompt: 'What do you pay for rent or your home loan each month?',
    zeroOption: "I don't pay rent or EMI",
  },
  {
    id: 'e.essentials',
    label: 'Essentials',
    section: 'spending',
    kind: 'amounts',
    prompt: 'Roughly what goes on the everyday essentials?',
    help: 'Per month. Fill in what you know.',
    fields: [
      { id: 'groceries', label: 'Groceries', perMonth },
      { id: 'transport', label: 'Transport & fuel', perMonth },
      { id: 'utilities', label: 'Bills & utilities', hint: 'Electricity, phone, internet', perMonth },
    ],
  },
  {
    id: 'e.lifestyle',
    label: 'Lifestyle',
    section: 'spending',
    kind: 'amounts',
    prompt: 'And the fun stuff?',
    help: 'Per month. No judgement here.',
    fields: [
      { id: 'shopping', label: 'Shopping', perMonth },
      { id: 'entertainment', label: 'Eating out & going out', perMonth },
      { id: 'subscriptions', label: 'Subscriptions', hint: 'Streaming, music, apps', perMonth },
    ],
  },
  {
    id: 'e.other',
    label: 'Other spending',
    section: 'spending',
    kind: 'amounts',
    prompt: 'Anything else that comes up regularly?',
    help: 'Per month.',
    fields: [
      { id: 'healthcare', label: 'Health & medicines', perMonth },
      { id: 'other', label: 'Everything else', perMonth },
    ],
  },

  // Savings & debts
  {
    id: 's.savings',
    label: 'Savings',
    section: 'savings',
    kind: 'amount',
    prompt: 'Roughly how much do you have saved right now?',
    help: 'Savings account, FDs, emergency fund.',
    skipLabel: "I'd rather not say",
  },
  {
    id: 's.debt',
    label: 'Loans & credit cards',
    section: 'savings',
    kind: 'toggleAmounts',
    prompt: 'Do you have any loans or credit card debt?',
    yesLabel: 'Yes',
    noLabel: 'No debt',
    fields: [
      { id: 'total', label: 'Total still owed' },
      { id: 'monthly', label: 'Monthly repayments (EMIs)', perMonth },
    ],
  },
  {
    id: 's.commitments',
    label: 'Other commitments',
    section: 'savings',
    kind: 'toggleAmounts',
    prompt: 'Any other regular commitments?',
    help: 'Like sending money to family, insurance, or school fees.',
    yesLabel: 'Yes',
    noLabel: 'Nothing else',
    fields: [
      { id: 'family', label: 'Money to family', perMonth },
      { id: 'insurance', label: 'Insurance', perMonth },
      { id: 'other', label: 'Other commitments', perMonth },
    ],
  },

  // Goals
  {
    id: 'g.goals',
    label: 'Goals',
    section: 'goals',
    kind: 'multi',
    prompt: 'What would you like to work on?',
    help: 'Pick as many as you like.',
    options: [
      { id: 'savings', label: 'Build my savings' },
      { id: 'spending', label: 'Spend less' },
      { id: 'expenses', label: 'Get on top of my expenses' },
      { id: 'debt', label: 'Pay off debt' },
      { id: 'purchase', label: 'Save for something big' },
      { id: 'wellness', label: 'Feel calmer about money' },
    ],
  },
  {
    id: 'g.purchase',
    label: 'Saving for',
    section: 'goals',
    kind: 'textAmount',
    prompt: 'Ooh, what are you saving for?',
    placeholder: 'e.g. A new laptop',
    amountLabel: 'Target amount (optional)',
    when: { q: 'g.goals', includes: 'purchase' },
  },

  // Challenges
  {
    id: 'c.challenges',
    label: 'Challenges',
    section: 'challenges',
    kind: 'multi',
    prompt: 'What makes money feel hard right now?',
    help: 'Pick any that sound like you.',
    exclusive: 'none',
    options: [
      { id: 'saving', label: 'Saving feels impossible' },
      { id: 'overspending', label: 'I overspend without noticing' },
      { id: 'allocate', label: "I don't know how to split my pay" },
      { id: 'tracking', label: 'Keeping track of expenses' },
      { id: 'plan', label: "I don't have a clear plan" },
      { id: 'none', label: 'Nothing big right now' },
    ],
  },
];

export const questionById = new Map(questions.map((q) => [q.id, q]));

/* ---------- Validation ---------- */

const money = z.number({ error: 'Enter an amount.' }).finite().min(0, "Amounts can't be negative.").max(1e10, 'That number is too large.');

function amountsSchema(fields: AmountFieldDef[]) {
  const ids = fields.map((f) => f.id);
  return z
    .record(z.string(), money)
    .refine((r) => Object.keys(r).every((k) => ids.includes(k)), 'Unknown field.')
    .refine((r) => Object.keys(r).length > 0, 'Fill in at least one amount, or skip.');
}

/** The zod schema for one question's answer (null = skipped). */
export function answerSchema(q: Question): z.ZodType {
  const value = (() => {
    switch (q.kind) {
      case 'choice':
        return z.enum(q.options.map((o) => o.id) as [string, ...string[]], { error: 'Pick one of the options, or skip.' });
      case 'multi': {
        const ids = q.options.map((o) => o.id) as [string, ...string[]];
        return z
          .array(z.enum(ids, { error: 'Pick from the options shown.' }))
          .min(1, 'Pick at least one, or skip.')
          .transform((v) => [...new Set(v)])
          .refine((v) => !q.exclusive || !v.includes(q.exclusive) || v.length === 1, 'That option can’t be combined with others.');
      }
      case 'amount':
        return q.periods ? z.object({ amount: money, period: z.enum(['month', 'year']) }) : money;
      case 'amounts':
        return amountsSchema(q.fields);
      case 'text':
        return z.string().trim().min(1, 'Type an answer, or skip.').max(120, 'Keep it under 120 characters.');
      case 'toggleAmounts':
        return z.discriminatedUnion('has', [
          z.object({ has: z.literal(false) }),
          z.object({ has: z.literal(true), values: z.record(z.string(), money).default({}) }),
        ]);
      case 'textAmount':
        return z.object({
          text: z.string().trim().min(1, 'Tell me what it is, or skip.').max(80, 'Keep it under 80 characters.'),
          amount: money.nullable().default(null),
        });
    }
  })();
  return value.nullable();
}

/* ---------- Flow ---------- */

export type Answers = Record<string, unknown>;

/** Is this question asked, given the answers so far? */
export function isApplicable(q: Question, answers: Answers): boolean {
  if (!q.when) return true;
  const other = answers[q.when.q];
  if (q.when.includes) return Array.isArray(other) && other.includes(q.when.includes);
  if (typeof other !== 'string') return !q.when.in; // unanswered: ask unless it requires a specific value
  if (q.when.in) return q.when.in.includes(other);
  if (q.when.notIn) return !q.when.notIn.includes(other);
  return true;
}

export const applicableQuestions = (answers: Answers) => questions.filter((q) => isApplicable(q, answers));

export type SectionStatus = 'not_started' | 'in_progress' | 'done';

export function sectionProgress(answers: Answers) {
  return sections.map((s) => {
    const qs = applicableQuestions(answers).filter((q) => q.section === s.id);
    const answered = qs.filter((q) => q.id in answers).length;
    const status: SectionStatus = answered === 0 ? 'not_started' : answered >= qs.length ? 'done' : 'in_progress';
    return { id: s.id, answered, total: qs.length, status };
  });
}

/** First applicable question without an answer (where "Continue" resumes). */
export function nextUnanswered(answers: Answers): string | null {
  return applicableQuestions(answers).find((q) => !(q.id in answers))?.id ?? null;
}

/** Drops answers to questions that no longer apply (e.g. changed employment). */
export function pruneAnswers(answers: Answers): Answers {
  const out: Answers = {};
  for (const [id, v] of Object.entries(answers)) {
    const q = questionById.get(id);
    if (q && isApplicable(q, answers)) out[id] = v;
  }
  return out;
}

/* ---------- Structured profile ---------- */

type Period = 'month' | 'year';
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const sum = (vals: (number | null)[]) => {
  const known = vals.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};
const record = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/**
 * Turns raw answers into the profile the dashboard and Nemo's chat use.
 * Every figure here is self-reported; `estimate` totals are labelled as such in the app.
 */
export function buildProfile(answers: Answers) {
  const a = (id: string) => answers[id];

  const inc = record(a('i.amount'));
  const baseAmount = num(inc.amount);
  const period = (inc.period as Period) ?? 'month';
  const baseMonthly = baseAmount === null ? null : period === 'year' ? Math.round(baseAmount / 12) : baseAmount;

  const extra = record(a('i.extra'));
  const extraValues = extra.has === true ? record(extra.values) : {};
  const additional = Object.entries(extraValues).map(([source, v]) => ({ source, monthly: num(v) ?? 0 }));

  const essentials = record(a('e.essentials'));
  const lifestyle = record(a('e.lifestyle'));
  const other = record(a('e.other'));
  const expenses = {
    housing: num(a('e.housing')),
    groceries: num(essentials.groceries),
    transport: num(essentials.transport),
    utilities: num(essentials.utilities),
    shopping: num(lifestyle.shopping),
    entertainment: num(lifestyle.entertainment),
    subscriptions: num(lifestyle.subscriptions),
    healthcare: num(other.healthcare),
    other: num(other.other),
  };

  const debt = record(a('s.debt'));
  const debtValues = debt.has === true ? record(debt.values) : {};
  const commitments = record(a('s.commitments'));
  const commitmentValues = commitments.has === true ? record(commitments.values) : {};

  const totalIncome = baseMonthly === null && !additional.length ? null : (baseMonthly ?? 0) + additional.reduce((s, x) => s + x.monthly, 0);
  const totalExpenses = sum(Object.values(expenses));
  const repayments = num(debtValues.monthly);
  const commitmentsMonthly = sum(Object.values(commitmentValues).map(num));
  const outgoings = sum([totalExpenses, repayments, commitmentsMonthly]);

  const purchase = record(a('g.purchase'));

  return {
    source: 'self_reported' as const,
    personal: {
      ageRange: (a('p.age') as string) ?? null,
      employment: (a('p.employment') as string) ?? null,
      occupation: (a('p.occupation') as string) ?? null,
    },
    income: {
      primaryMonthly: baseMonthly,
      enteredAs: baseAmount === null ? null : { amount: baseAmount, period },
      frequency: (a('i.frequency') as string) ?? null,
      primarySource: (a('i.source') as string) ?? null,
      additional,
      totalMonthly: totalIncome,
    },
    expenses: { ...expenses, totalMonthly: totalExpenses },
    savings: {
      current: num(a('s.savings')),
      debt: { has: debt.has === true ? true : debt.has === false ? false : null, total: num(debtValues.total), monthlyRepayments: repayments },
      commitments: { has: commitments.has === true ? true : commitments.has === false ? false : null, monthly: commitmentsMonthly, breakdown: commitmentValues },
    },
    goals: Array.isArray(a('g.goals')) ? (a('g.goals') as string[]) : [],
    purchaseGoal: purchase.text ? { what: purchase.text as string, target: num(purchase.amount) } : null,
    challenges: Array.isArray(a('c.challenges')) ? (a('c.challenges') as string[]) : [],
    /** Income minus everything going out. An estimate: only shown when both sides are known. */
    estimatedLeftMonthly: totalIncome !== null && outgoings !== null ? totalIncome - outgoings : null,
  };
}

export type FinancialProfileData = ReturnType<typeof buildProfile>;
