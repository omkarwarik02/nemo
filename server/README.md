# Nemo server

Node.js + Express 5 + TypeScript API with MongoDB (Mongoose) and JWT auth.

## Run (development)

```bash
cd server
npm install
cp .env.example .env   # then set JWT_SECRET to a long random string
npm run dev            # http://localhost:4000
```

Leave `MONGODB_URI` empty and the server starts a local MongoDB automatically,
saving to `server/.data/` (the first run downloads the MongoDB binary). To use
Atlas or another server, set `MONGODB_URI`.

The phone reaches the API over Wi-Fi at `http://<your-PC-LAN-IP>:4000`. The app
works this address out from the Expo dev server, so no config is needed. If
requests time out, allow Node.js through Windows Firewall on private networks.

## Layout

```
src/
  config/env.ts        env vars, validated at startup
  db/connect.ts        MongoDB connection (URI, or local dev database)
  models/              Mongoose models
  schemas/             zod request schemas (messages are shown to the user)
  controllers/         request handlers
  routes/              URL → middleware → controller
  middleware/          auth (JWT), validation, errors
  lib/                 password hashing (scrypt), JWT, HTTP errors
  onboarding/          questions (source of truth), profile builder, voice answers
  statements/          PDF reading, table parsing, categorising, import pipeline
  money/               categories, actuals from confirmed statements
  services/groq.ts     Groq client (speech-to-text, JSON chat); optional
scripts/
  sample-statement.ts  generates fictional sample statements (see below)
samples/               generated sample PDFs for testing and the demo
```

## API

Every error has the same shape: `{ error: { code, message, fields? } }`.

| Method | Path           | Auth | Body                        | Returns            |
|--------|----------------|------|-----------------------------|--------------------|
| GET    | `/health`      | no   |                             | `{ ok, db }`       |
| POST   | `/auth/signup` | no   | `{ name, email, password }` | `{ token, user }`  |
| POST   | `/auth/login`  | no   | `{ email, password }`       | `{ token, user }`  |
| GET    | `/me`          | yes  |                             | `{ user }`         |
| PATCH  | `/me`          | yes  | `{ name?, currency? }`      | `{ user }`         |
| GET    | `/onboarding`  | yes  |                             | `{ sections, questions, answers, progress, resumeAt, profile, status, voiceEnabled, actuals }` |
| PUT    | `/onboarding/answers` | yes | `{ answers, cursor? }` | onboarding state |
| POST   | `/onboarding/complete` | yes |                     | `{ user, profile, actuals }` |
| POST   | `/voice/answer` | yes | multipart `audio`, `questionId` | `{ transcript, understood, value? \| clarification? }` |
| GET    | `/categories`  | yes  |                             | `{ categories }`   |
| GET    | `/statements`  | yes  |                             | `{ statements }` (with summaries) |
| POST   | `/statements`  | yes  | multipart `file` (PDF), `password?` | `{ statement, summary, transactions }` |
| GET    | `/statements/:id` | yes |                          | `{ statement, summary, transactions }` |
| PATCH  | `/statements/:id/transactions/:txId` | yes | `{ category?, type?, excluded?, applyToSimilar? }` | `{ transactions, summary }` |
| POST   | `/statements/:id/confirm` | yes |                  | `{ statement, summary, transactions }` |
| DELETE | `/statements/:id` | yes |                          | 204 (removes its transactions too) |
| GET    | `/dashboard`   | yes  |                             | state, months, balance, insights, budget, savingsGoals, recent |
| GET    | `/transactions?month=YYYY-MM` | yes |              | `{ month, months, summary, transactions }` |
| POST   | `/transactions` | yes | `{ type, amount, category, date, description?, recurrence? }` | `{ transaction }` (201) |
| GET    | `/transactions/:id` | yes |                      | `{ transaction }` |
| PATCH  | `/transactions/:id` | yes | any create field (statement rows: not amount/date) | `{ transaction }` |
| DELETE | `/transactions/:id` | yes |                      | 204 (statement rows are left out of totals instead) |
| GET    | `/budget?month=` | yes |                           | spent, remaining, perDay, categories, unbudgeted, suggestions |
| PUT    | `/budget`      | yes  | `{ monthly \| null, categories: { id: limit } }` | same as GET |
| GET    | `/goals`       | yes  |                             | `{ goals }` |
| POST   | `/goals`       | yes  | `{ name, target, targetDate?, saved? }` | `{ goal }` (201) |
| GET/PATCH/DELETE | `/goals/:id` | yes | PATCH: `{ name?, target?, targetDate? }` | `{ goal }` / 204 |
| POST   | `/goals/:id/contributions` | yes | `{ amount (± ), note? }` | `{ goal, justCompleted }` |
| GET    | `/chat`        | yes  |                             | `{ conversations, starters, ai }` |
| GET    | `/chat/:id`    | yes  |                             | `{ conversation, messages }` |
| POST   | `/chat/messages` | yes | `{ text, conversationId? }` | `{ conversation, messages: [user, nemo] }` (20/min) |
| PATCH  | `/chat/:id`    | yes  | `{ title }`                 | `{ conversation }` |
| DELETE | `/chat/:id`    | yes  |                             | 204 (removes its messages too) |
| GET    | `/notifications/alerts` | yes |                    | `{ alerts: [{ id, kind, title, body, url }] }` |
| PATCH  | `/me/notifications` | yes | any of `budget, goals, spending, weekly, reminder, reminderHour, reminderMinute` | `{ user }` |
| POST   | `/me/password` | yes  | `{ current, next }`         | `{ ok }` (10 per 15 min) |
| GET    | `/me/export`   | yes  |                             | everything stored for the user, as JSON |
| DELETE | `/me`          | yes  | `{ password }`              | 204 (deletes the account and all its data) |

Auth header: `Authorization: Bearer <token>`. Tokens last `JWT_EXPIRES_IN` (30 days by default).
Login and sign-up are rate limited to 20 attempts per 15 minutes per IP.

## Bank statements

Uploads are read in memory and never stored; only the transactions are kept.

1. `statements/pdf.ts` reads text with positions (handles password-protected PDFs;
   scanned/image-only PDFs get a clear error).
2. `statements/parse.ts` rebuilds the table: rows start with a date, wrapped descriptions
   are joined, and money in vs out is decided by the running balance first, then Dr/Cr
   markers, then column position. Every balance is checked against the previous row.
3. `statements/categorise.ts`: the user's past corrections, then Indian merchant rules,
   then AI (only when `GROQ_API_KEY` is set) for whatever is still unsure.
4. If the rules find no table, AI extraction is tried; any amount it returns that isn't in
   the PDF text is dropped.

Statement errors (`422` unless noted): `password_required`, `password_incorrect`, `no_text`,
`no_transactions`, `too_many_pages`, `unreadable_pdf`, `not_pdf` (400).

Sample statements (fictional bank and people):

```bash
npx tsx scripts/sample-statement.ts samples/statement.pdf                      # Withdrawal | Deposit | Balance
npx tsx scripts/sample-statement.ts samples/statement-drcr.pdf --layout drcr   # Amount Dr/Cr | Balance
npx tsx scripts/sample-statement.ts samples/statement-simple.pdf --layout simple  # Debit | Credit, no balance
npx tsx scripts/sample-statement.ts samples/statement-locked.pdf --password nemo1234
```

## Money management

- Manual entries live in the same `transactions` collection as statement rows (`source: 'manual'`), so the dashboard, budgets and (later) Nemo's chat all read one source.
- Income can be marked as repeating (`recurrence`). This is only a label: no future transactions are ever generated.
- Budget suggestions come from the last up-to-3 full months with data, or from onboarding answers, and say which.
- Goals keep a contribution history; `completedAt` is set when `saved >= target` and cleared if money is taken out again.

## Nemo chat

`POST /chat/messages` builds a snapshot of the user's own data (months, categories,
merchants, budget, goals, recent transactions), each figure labelled ACTUAL or
ESTIMATE. With `GROQ_API_KEY` set, the AI answers from that snapshot only and
returns strict JSON; any "actual" figure card that isn't in the data is relabelled
as an estimate. Without a key (or if Groq fails) a built-in answerer handles the
common questions from the same snapshot, so chat always works.

## Notifications

Notifications are local to the phone (no push server). The app schedules the
daily reminder and the weekly check-in itself, and asks `/notifications/alerts`
on open, on return to the app, and after saves. Each alert has a stable id
(e.g. `cat-food-2026-12-over`) so the phone shows it once. Alerts respect the
user's preferences in `/me/notifications`.

## Deploying (for the APK)

1. Create a MongoDB Atlas cluster and copy its connection string.
2. Deploy this folder to any Node host (Render, Railway, Fly…):
   build `npm install && npm run build`, start `npm start`.
3. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (long random string),
   and optionally `GROQ_API_KEY`.
4. Put the HTTPS URL into `mobile/eas.json` (`EXPO_PUBLIC_API_URL`) and build:
   `cd mobile && npx eas-cli build -p android --profile preview`.

## Local test account (development only)

The local dev database (`server/.data`, in-memory MongoDB on port 27027) has a demo account with a finished money profile and one confirmed sample statement (`samples/statement.pdf`):

- Email: `test.user@example.com`
- Password: `supersecret1`

It exists only in your local dev database; never reuse these values anywhere real.
