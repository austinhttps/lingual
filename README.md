# Lingual

A modern, zero-backend **Spanish & French** language learning studio built with Next.js (App Router), TypeScript, and Tailwind CSS.

## Features
- **SM-2 Spaced-Repetition Flashcards:** 120 curated words and phrases per language across Essentials, Verbs, Food & Travel, and Connectors, plus **Custom Cards** (`+ New Card`) and an audio-first **Listen → English** mode.
- **5-Minute Daily Mix:** Guided flow from Dashboard through due SM-2 flashcards, targeted verb conjugations, and grammar drills.
- **Micro-Stories (Tap-to-Define):** 3 graded stories per language with word-level glosses, audio playback, and one-click **+ Add to SM-2**.
- **Spanish ↔ French Cognate Bridge:** 40 side-by-side Latin-root cognates and false friends with sequential ES → FR audio and SM-2-tracked Quick Quiz.
- **Interactive Verb Conjugation Trainer:** 16 regular and irregular verbs × 4 tenses with SM-2 due/weak prioritization, cursor-inserting accent helpers, lenient accent mode, and character-level mistake diffs.
- **Sentence Builder & Cloze Drills:** Word-bank assembly and grammar contrast drills (*ser/estar*, *por/para*, *être/avoir*, *c'est/il est*) with one-click **Save to Flashcards**.
- **Web Speech Audio & Pronunciation:** Native `speechSynthesis` (`es-MX`/`es-ES`, `fr-FR`/`fr-CA`, `0.75×` slow toggle) and optional `SpeechRecognition` pronunciation checks.
- **Adaptive AI Roleplay Tutor:** Uses desktop Chrome Built-in AI (`LanguageModel` / Gemini Nano) or scripted offline Demo mode, plus optional BYOK (OpenAI, Gemini, or custom OpenAI-compatible URL) with automatic SM-2 weakness focus.
- **Installable PWA & Local-First Backup:** Offline-ready static shell (`manifest.webmanifest` + `sw.js`), 90-day study activity heatmap, `localStorage` persistence, one-click JSON Export/Import, and optional Cloudflare Worker + KV cloud sync (`sync-worker/`).

## Local Development & Testing

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the marketing home page (`/`) and FAQ (`/faq`), or `http://localhost:3000/learn` for the interactive studio.

```bash
npx tsc --noEmit   # TypeScript check
npm test           # Vitest unit tests (SM-2, storage/merge, AI teacher context)
npm run build      # Static export into out/
npm run test:e2e   # Playwright smoke test against out/
```

## Static Build & Deployment

Lingual is configured with `output: "export"` and `trailingSlash: true` in `next.config.ts`, producing a pure static bundle in `out/` with zero server secrets or Node runtime dependencies:

- **Cloudflare Workers Static Assets / Pages:** Root `wrangler.jsonc` is pre-configured for `assets: { directory: "./out" }`. Run `npm run build` and `npx wrangler deploy`, or push to `main` with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets set for `.github/workflows/ci-deploy.yml`.
- **Vercel:** Import the repository in Vercel; Next.js static export (`output: "export"`) is detected automatically—or deploy `out/` directly with `vercel deploy out`.
- **Optional Cross-Device Sync:** See [`sync-worker/README.md`](sync-worker/README.md) to deploy your own private Cloudflare Worker + KV sync endpoint.
