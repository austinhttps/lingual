# Lingual

A modern, zero-backend **Spanish & French** language learning studio built with Next.js (App Router), TypeScript, and Tailwind CSS.

## Features
- **SM-2 Spaced-Repetition Flashcards:** 120 curated words and phrases per language across Essentials, Verbs, Food & Travel, and Connectors.
- **Spanish ↔ French Cognate Bridge:** 40 side-by-side Latin-root cognates and false friends with sequential ES → FR audio.
- **Interactive Verb Conjugation Trainer:** 16 regular and irregular verbs × 4 tenses with cursor-inserting accent helpers, lenient accent mode, and character-level mistake diffs.
- **Sentence Builder & Cloze Drills:** Word-bank assembly and grammar contrast drills (*ser/estar*, *por/para*, *être/avoir*, *c'est/il est*).
- **Web Speech Audio & Pronunciation:** Native `speechSynthesis` (`es-MX`/`es-ES`, `fr-FR`/`fr-CA`, `0.75×` slow toggle) and optional `SpeechRecognition` pronunciation checks.
- **Adaptive AI Roleplay Tutor:** Uses desktop Chrome Built-in AI (`LanguageModel` / Gemini Nano) or scripted offline Demo mode, plus optional BYOK (OpenAI, Gemini, or custom OpenAI-compatible URL) with SM-2 weakness focus.
- **Installable PWA & Local-First Backup:** Offline-ready static shell (`manifest.webmanifest` + `sw.js`), `localStorage` persistence, and one-click JSON Export/Import.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the marketing home page (`/`) and FAQ (`/faq`), or `http://localhost:3000/learn` for the interactive studio.

## Static Build & Deployment

Lingual is configured with `output: "export"` and `trailingSlash: true` in `next.config.ts`, producing a pure static bundle in `out/` with zero server secrets or Node runtime dependencies:

```bash
npm run build
```

- **Cloudflare Pages:** Connect the repository (or upload `out/` via `wrangler pages deploy out`), set build command to `npm run build`, and set build output directory to `out`.
- **Vercel:** Import the repository in Vercel; Next.js static export (`output: "export"`) is detected automatically—or deploy the generated `out/` directory directly with `vercel deploy out`.
