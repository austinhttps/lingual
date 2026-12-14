import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Download,
  GitCompareArrows,
  Layers,
  Lock,
  MessageSquare,
  Puzzle,
  ShieldCheck,
  Volume2,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Lingual — Spanish & French Editorial Learning Studio',
  description:
    'Master Spanish and French with SM-2 spaced repetition, a Spanish-French Cognate Bridge, interactive verb conjugations, sentence & cloze drills, Web Speech audio, and private on-device or BYOK AI roleplay.',
  openGraph: {
    title: 'Lingual — Spanish & French Editorial Learning Studio',
    description:
      'Zero-backend Spanish & French studio with SM-2 flashcards, Cognate Bridge, micro-stories, and Chrome Built-in AI / BYOK roleplay.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Lingual Studio' }],
  },
};

const MODULES = [
  {
    icon: Layers,
    tag: 'Memory',
    title: 'SM-2 Spaced-Repetition Flashcards',
    description:
      '120+ high-frequency words and phrases per language across Essentials, Verbs, Food & Travel, and Connectors with Space/1–4 keyboard shortcuts.',
  },
  {
    icon: GitCompareArrows,
    tag: 'Transfer',
    title: 'Spanish ↔ French Cognate Bridge',
    description:
      'Compare 40 curated Latin-root cognates and false friends side-by-side (universidad / université, constipado / constipé) with sequential ES → FR audio.',
  },
  {
    icon: BookOpen,
    tag: 'Grammar',
    title: 'Interactive Verb Conjugation Trainer',
    description:
      'Drill 16 regular and irregular verbs across 4 tenses with cursor-inserting accent helpers, lenient accent mode, and exact character-level mistake diffs.',
  },
  {
    icon: Puzzle,
    tag: 'Structure',
    title: 'Sentence Builder & Cloze Drills',
    description:
      'Tap-to-assemble word-bank exercises paired with high-friction grammar contrasts like ser vs. estar, por vs. para, être vs. avoir, and c’est vs. il est.',
  },
  {
    icon: Volume2,
    tag: 'Speaking',
    title: 'Web Speech Audio & Pronunciation',
    description:
      'Zero-cost native voice synthesis (es-MX/es-ES and fr-FR/fr-CA) with 0.75× slow playback and optional browser SpeechRecognition pronunciation checks.',
  },
  {
    icon: MessageSquare,
    tag: 'Conversation',
    title: 'AI Roleplay Tutor (Chrome AI + BYOK)',
    description:
      'Practice café, directions, and small talk using desktop Chrome Built-in AI (Gemini Nano), scripted offline Demo mode, or your own OpenAI, Gemini, or custom API key.',
  },
];

export default function MarketingHomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="border-b border-[var(--border)] bg-[var(--surface)]/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-[#C2410C]/30 bg-[#C2410C]/10 px-3 py-1 font-mono text-xs font-semibold text-[#C2410C] dark:border-[#FB923C]/30 dark:bg-[#FB923C]/10 dark:text-[#FB923C]">
                Español · es-MX / es-ES
              </span>
              <span className="inline-flex items-center rounded-full border border-[#1D4ED8]/30 bg-[#1D4ED8]/10 px-3 py-1 font-mono text-xs font-semibold text-[#1D4ED8] dark:border-[#60A5FA]/30 dark:bg-[#60A5FA]/10 dark:text-[#60A5FA]">
                Français · fr-FR / fr-CA
              </span>
            </div>

            <h1 className="mt-6 font-serif text-4xl font-semibold tracking-tight text-[var(--text)] sm:text-6xl sm:leading-[1.08]">
              An editorial studio for mastering{' '}
              <span className="text-[#C2410C] dark:text-[#FB923C]">Spanish</span> and{' '}
              <span className="text-[#1D4ED8] dark:text-[#60A5FA]">French</span> together.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
              Build lasting recall with SM-2 flashcards, bridge Romance cognates side-by-side,
              sharpen verb conjugations with character-level diffs, and practice real dialogues—with
              zero accounts, zero subscriptions, and all progress stored locally on your device.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/learn"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-contrast)] shadow-sm transition-colors hover:bg-[var(--accent-hover)]"
              >
                <span>Start Learning Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/faq"
                className="inline-flex min-h-[48px] items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)]"
              >
                Read the FAQ
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
            Six Focused Modules
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
            Everything you need for daily Romance-language practice.
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <article
                key={mod.title}
                className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs transition-colors hover:border-[var(--accent-border)]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    {mod.tag}
                  </span>
                </div>
                <h3 className="mt-4 font-serif text-xl font-semibold text-[var(--text)]">
                  {mod.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  {mod.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Zero Backend / Privacy-First Highlight */}
      <section className="border-y border-[var(--border)] bg-[var(--surface)]/60">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
                Zero Backend · Privacy-First
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[var(--text)]">
                Your study data stays on your device.
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                  <Lock className="h-4 w-4 text-[var(--accent)]" />
                  <span>Local-First Persistence</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  XP, streaks, SM-2 intervals, and optional AI API keys are saved exclusively in
                  your browser’s <code className="font-mono text-xs">localStorage</code>—never on a
                  remote server.
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                  <Download className="h-4 w-4 text-[var(--accent)]" />
                  <span>One-Click JSON Backup</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  Export your entire Spanish and French history as a portable JSON file and merge or
                  restore it across desktop and mobile in seconds.
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:col-span-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                  <span>On-Device Chrome AI or Your Own Key</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  Demo mode runs directly on Chrome’s desktop Built-in AI (Gemini Nano) when
                  available with a scripted offline fallback, or connect your own OpenAI, Gemini, or
                  local Ollama endpoint.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-xs sm:p-12">
          <h2 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
            Ready for your first study session?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            Jump straight into the studio—no sign-up wall, no tracking, just focused Spanish and
            French practice.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/learn"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-contrast)] shadow-xs transition-colors hover:bg-[var(--accent-hover)]"
            >
              <span>Open Lingual Studio</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/faq"
              className="inline-flex min-h-[48px] items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-medium text-[var(--text)] hover:border-[var(--accent-border)]"
            >
              Questions? Read FAQ
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
