import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'FAQ — Lingual Spanish & French Studio',
  description:
    'Answers about SM-2 spaced repetition, the Spanish-French Cognate Bridge, localStorage privacy & JSON backups, Chrome Built-in AI, Web Speech audio, and regional variants.',
  openGraph: {
    title: 'FAQ — Lingual Spanish & French Studio',
    description:
      'Everything about SM-2 spaced repetition, Romance cognates, local-only privacy, on-device AI, and browser speech support.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Lingual FAQ' }],
  },
};

const FAQ_ITEMS = [
  {
    q: 'How does the SM-2 spaced-repetition scheduler work?',
    a: 'Lingual uses a lightweight SM-2 algorithm that schedules each vocabulary card based on your self-rating: Again (1 minute, re-queued in the same session until you pass), Hard (12 hours), Good (1 day), and Easy (4 days), then scales future intervals using your card ease factor. You can filter by category, flip direction (Target ↔ English), and set your daily new-card cap in Settings.',
  },
  {
    q: 'How does the Spanish ↔ French Cognate Bridge help me learn faster?',
    a: 'Spanish and French share thousands of Latin roots with predictable spelling shifts—such as -dad / -té (universidad / université) and -ción / -tion (nación / nation). Cognate Bridge pairs 30 true cognates with 10 high-risk false friends (like constipado / constipé) and plays both pronunciations back-to-back so you build cross-language intuition without mixing them up.',
  },
  {
    q: 'Where is my progress stored, and how do I transfer it between devices?',
    a: 'Lingual has zero backend database. All XP, daily streaks, SM-2 intervals, and preferences live in your browser’s localStorage. Open Settings in the studio and click Export JSON Backup to download a portable file, then Import JSON Backup on another device using either Merge (keeps your newest card reviews and highest stats) or Replace All.',
  },
  {
    q: 'How do Desktop Chrome Built-in AI (Gemini Nano) and BYOK work in AI Roleplay?',
    a: 'In Demo mode, Lingual checks whether your desktop Chrome browser supports the on-device Prompt API (LanguageModel / Gemini Nano). If available (or once enabled via the banner button), conversations run locally on your machine with zero API keys; on mobile or unsupported browsers, Demo mode automatically falls back to a scripted offline tutor. You can also paste your own OpenAI, Gemini, or custom OpenAI-compatible URL (e.g., Ollama or OpenRouter) in Settings—keys stay strictly in localStorage.',
  },
  {
    q: 'Which browsers support Web Speech audio and pronunciation checks?',
    a: 'Text-to-speech uses the standard window.speechSynthesis API with a 0.75× slow-speed toggle and works across modern Chrome, Edge, Safari, and Firefox. Microphone pronunciation checks use SpeechRecognition / webkitSpeechRecognition (supported in Chrome, Edge, and Safari) and display a clear notice if unsupported by your current browser.',
  },
  {
    q: 'How are regional variants (vosotros, es-MX / es-ES, fr-FR / fr-CA) handled?',
    a: 'Spanish verb data includes all six forms—including vosotros—with vosotros hidden by default and toggleable in Settings. Web Speech voices default to Latin American Spanish (es-MX) and Metropolitan French (fr-FR), and you can switch to Spain Spanish (es-ES) or Québec/Canadian French (fr-CA) anytime in Settings.',
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
          Frequently Asked Questions
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-5xl">
          How Lingual works.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
          Everything about spaced repetition, Romance cognates, local-only privacy, on-device AI,
          and browser speech support.
        </p>
      </header>

      <section
        aria-labelledby="faq-list-heading"
        className="faq-accordion mt-10 space-y-3"
      >
        <h2 id="faq-list-heading" className="sr-only">
          Lingual Questions and Answers
        </h2>
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.q}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xs transition-colors open:border-[var(--accent-border)]"
          >
            <summary className="px-5 py-4 text-base font-semibold text-[var(--text)] hover:text-[var(--accent)]">
              <span>{item.q}</span>
            </summary>
            <div className="border-t border-[var(--border)]/70 px-5 py-4 text-sm leading-relaxed text-[var(--text-muted)]">
              {item.a}
            </div>
          </details>
        ))}
      </section>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div>
          <p className="font-serif text-lg font-semibold text-[var(--text)]">
            Ready to try it yourself?
          </p>
          <p className="text-sm text-[var(--text-muted)]">
            Launch the studio and start your Spanish or French session right away.
          </p>
        </div>
        <Link
          href="/learn"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          <span>Start Learning</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
