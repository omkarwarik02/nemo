# Nemo — project guide for Claude Code

Hackathon app: **Nemo, an AI-powered personal finance companion** (Humanity Founders).
Full brief: `docs/ASSIGNMENT.md`. Judged on: UI/UX, how alive the Nemo mascot feels,
end-to-end flow working, attention to detail (animations, loading/empty/error states),
product thinking. Doing a few parts extremely well beats doing everything poorly.
Deliverables: APK + demo video (code is not submitted).

## Stack
- `mobile/` — Expo (SDK 58) + React Native + TypeScript. Use Expo Router for navigation.
- `server/` — Node.js + Express + TypeScript, MongoDB (Mongoose), JWT auth.
- AI: Groq or Gemini API, called only from the server (never put API keys in the app).
- Prefer TypeScript everywhere. No Python.

## Working rules
- Work **module by module** (list below). Finish and test one before starting the next.
- Before writing code for a module: explain the plan in simple words, which files/layers
  (screen / component / hook / service / route / controller / model) and why. Then code.
- Build in small pieces in the order they should be written, so each step can be understood.
- Install Expo-compatible versions with `npx expo install <pkg>`, not plain `npm install`.
- Never invent financial figures. Every number shown comes from user data; label estimates
  as estimates.

## Module plan
| # | Module | Scope |
|---|--------|-------|
| 0 | Setup + design system | Expo Router, fonts, colour tokens, spacing, reusable UI pieces, Nemo assets |
| 1 | Splash + intro | Animated Nemo intro, short "what Nemo does" carousel |
| 2 | Auth | Server setup, sign up / login, JWT, expo-secure-store, basic profile |
| 3 | Financial onboarding | Conversational one-question-per-screen flow (manual + voice), save/resume/edit sections |
| 4 | Bank statement upload | expo-document-picker PDF, preview, server-side parse, AI categorise, review/correct |
| 5 | Dashboard | Income, expenses, available balance, breakdown chart, goals, insights, quick Nemo access |
| 6 | Money management | Income/expense CRUD, monthly + category budgets, savings goals |
| 7 | Nemo AI chat | Answers grounded in the user's profile/transactions, follow-ups, history (view/continue/new/delete) |
| 8 | Notifications | expo-notifications: budget/goal reminders, spending alerts, tap → deep link |
| 9 | Settings + build | Profile, financial info, notification prefs, privacy, logout, EAS APK build |

## Design direction (must NOT look AI-generated)
- Avoid the generic look: no purple-to-blue gradients, no glassmorphism everywhere,
  no default Inter + emoji icons, no identical rounded cards stacked down the screen.
- Pick one strong, consistent identity: a defined colour palette (one accent, warm neutrals),
  a characterful display font paired with a clean body font, generous spacing, clear hierarchy.
- Money must look trustworthy: tabular numbers, clear positive/negative colours, actual vs estimate labels.
- Nemo is the soul of the app: expressions (happy, thinking, celebrating, concerned, idle),
  appears contextually (dashboard tips, while processing, on goal reached), subtle idle motion.
  Use react-native-reanimated (and Lottie/Rive if needed). Never a static image dropped in.
- Micro-interactions: haptics (expo-haptics) on key actions, smooth screen transitions,
  skeleton loaders, friendly empty and error states featuring Nemo.

## Run
```bash
cd mobile && npm install && npx expo start
```
