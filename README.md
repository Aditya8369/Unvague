# Unvague

A split-screen web app that turns a raw client message into an editable, quote-grounded project brief—without ever presenting assumptions as facts.

## Core Rules

1. **Exact quote verification**: Source items marked `Confirmed` or `Unclear` must match an exact substring (`start`/`end`) of the pasted message, or they are downgraded to `Missing`.
2. **No invented scope**: Unresolved page counts, features, content owners, deadlines, budgets, and definitions of done stay marked `To be confirmed`.
3. **Clear edit provenance**: Editing any value or changing its status sets `origin = user` and labels it **Added by you** (never shown as quoted from the client).
4. **Safe rendering**: Client messages render as plain React text nodes (no `dangerouslySetInnerHTML`).

## Features

- **Split-screen workspace**: Client message input, 3 sample requests, **Analyze**, and **Clear all data** on the left; editable brief, status overrides, and deliverables checklist on the right.
- **Deterministic local analyzer**: Detects deliverables, features, dates, budgets, page counts, content owners, definitions of done, negations (e.g. `"no payment gateway needed"`), and vague terms (`modern`, `simple`, `clean`, `quickly`, `ASAP`, `soon`, etc.). Works with zero API keys.
- **Source quote highlighting**: Clicking a brief item highlights and scrolls to its exact quote in the source, including repeated and overlapping phrases.
- **Prioritized client questions**: High / Medium / Low follow-up questions with one-click copy.
- **Client follow-up drafts & exports**: Polite Email and WhatsApp drafts, **Copy Markdown**, and print-ready **Save as PDF**.
- **Edit protection & theme**: Warns before re-analysis overwrites user edits, persists state in versioned `localStorage`, and includes a **Dark / Light mode** toggle.
- **Optional AI extraction (`/api/extract.ts`)**: Off by default; sends text to OpenAI only when enabled, with input length limits, timeout, schema validation, quote verification, and automatic fallback to the local analyzer.

## Tech Stack

- Vite, React 19, TypeScript (strict), Tailwind CSS v4 (`@tailwindcss/vite`)
- Vitest + jsdom
- Browser `localStorage` (no database, login, analytics, or tracking)

## Local Setup

```bash
npm install
npm run dev
```

Run verification:

```bash
npm run typecheck
npm test
npm run build
```

## Environment Variables (Optional)

The app works completely offline/locally without any environment variables. To enable optional OpenAI extraction via `/api/extract.ts`:

- `LLM_API_KEY` — Server-only OpenAI API key
- `LLM_MODEL` — OpenAI model name (defaults to `gpt-4o-mini`)

Never prefix these variables with `VITE_`. See `.env.example`.

## Privacy & Limitations

- **Privacy**: No database, accounts, analytics, or tracking. Briefs stay in your browser's `localStorage` (`unvague_state_v1`, `unvague_theme_v1`) and can be wiped with **Clear all data**. Enabling the optional AI checkbox sends the pasted message to OpenAI.
- **Limitations**: The deterministic analyzer targets English client messages; uncommon phrasing may be marked `Missing` until edited or analyzed with AI. `/api/extract` caps input at 8,000 characters with a 12-second timeout.

## Deploy to Vercel

1. Push this repository to GitHub (`git push origin main`).
2. Import the repository in Vercel with **Framework Preset: Vite** and **Output Directory: `dist`**.
3. *(Optional)* Add `LLM_API_KEY` and `LLM_MODEL` under **Project Settings → Environment Variables** (without `VITE_`).
4. Deploy.
