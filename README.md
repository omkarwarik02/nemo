# Nemo — AI Personal Finance Companion

Hackathon assignment (Humanity Founders). React Native + Expo app with a Node.js backend.

## Folder structure

```
nemo/
├── mobile/   → Expo app (React Native + TypeScript)
└── server/   → Node.js + Express + TypeScript API (MongoDB)
```

## Module plan (build in this order)

| # | Module | What it covers |
|---|--------|----------------|
| 0 | Setup + design system | Expo Router, fonts, colours, spacing, Nemo mascot assets, moodboard |
| 1 | Splash + intro | Animated Nemo intro, 3-step "what Nemo does" carousel |
| 2 | Auth | Sign up, login, JWT, secure token storage, basic profile |
| 3 | Financial onboarding | Chat-style questions (manual + voice), edit/resume sections |
| 4 | Bank statement upload | PDF pick + preview, parse, categorise, review/correct |
| 5 | Dashboard | Income, expenses, balance, breakdown chart, goals, insights |
| 6 | Money management | Income / expense CRUD, category budgets, savings goals |
| 7 | Nemo AI chat | Context-aware answers from real data, history (view/continue/delete) |
| 8 | Notifications | Budget + goal reminders, spending alerts, deep links |
| 9 | Settings + build | Profile, preferences, privacy, logout, APK + demo video |

## Run the app

```bash
cd mobile
npm install
npx expo start
```
