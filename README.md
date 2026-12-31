# Unvague

Turn vague client messages into grounded, editable project briefs that never present assumptions as facts.

## Core Guarantees

1. **Quote-verified source claims**: Every source item marked `confirmed` or `unclear` must match an exact substring of the pasted client message with valid `start`/`end` offsets, or it is automatically downgraded to `missing`.
2. **No invented details**: Missing page counts, dates, budgets, features, owners, or definitions of done always display `To be confirmed`.
3. **Clear user provenance**: Editing any value or changing its status marks `origin = user` and labels it **Added by you** — never shown as quoted from the client.
4. **Safe rendering**: Client messages are rendered as plain React text nodes (no `dangerouslySetInnerHTML`).

## Local Setup

```bash
npm install
npm run dev
```

Run checks:

```bash
npm run typecheck
npm test
npm run build
```

## Environment Variables (Optional AI Extraction)

By default, Unvague runs **100% locally** in your browser using the deterministic rule-based analyzer (no API key required).

If you want to enable the optional OpenAI serverless extractor at `/api/extract.ts`:

1. Copy `.env.example` to `.env.local` (for local Vercel CLI testing) or configure in Vercel Project Settings.
2. Set **server-only** environment variables (never prefix with `VITE_`):
   - `LLM_API_KEY`: Your OpenAI API key.
   - `LLM_MODEL`: OpenAI model name (defaults to `gpt-4o-mini`).

## Privacy

- **No database, login, analytics, or tracking.**
- All brief state is stored locally in your browser's `localStorage` under a versioned key (`unvague_state_v1`), and **Clear all data** wipes it.
- The optional AI toggle is **off by default**. Turning it on sends the pasted message text to OpenAI via `/api/extract`.

## Limitations

- The deterministic analyzer uses curated dictionaries and regex patterns for English client messages; domain-specific jargon outside those patterns may be flagged as missing until you edit or enable optional AI extraction.
- The optional `/api/extract` endpoint caps input at 8,000 characters and times out after 12 seconds, falling back to the local rule-based analyzer on any failure.

## Deploy to Vercel

1. Push this repository to GitHub.
2. In Vercel, click **Add New → Project** and import your GitHub repo.
3. Keep the **Vite** framework preset and output directory `dist`.
4. *(Optional)* Under **Environment Variables**, add `LLM_API_KEY` and `LLM_MODEL` (do **not** use a `VITE_` prefix).
5. Click **Deploy**.
