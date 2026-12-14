'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { SpeechControls } from '@/components/SpeechControls';
import { useLingual } from '@/context/LingualContext';
import { buildStudyQueue } from '@/lib/sm2';
import type { ClozeExercise, SentenceExercise, SM2Rating, VerbEntry, VerbTense, VocabItem } from '@/types/lingual';

export interface DailyMixViewProps {
  onClose: () => void;
}

type MixStep =
  | { kind: 'flashcard'; item: VocabItem }
  | { kind: 'verb'; verb: VerbEntry; tense: VerbTense; pronoun: string; form: string }
  | { kind: 'sentence'; item: SentenceExercise }
  | { kind: 'cloze'; item: ClozeExercise };

function normalizeText(value: string, lenient: boolean): string {
  const base = value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!lenient) return base;
  return base.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function DailyMixView({ onClose }: DailyMixViewProps) {
  const {
    state,
    pack,
    allVocab,
    recordFlashcardRating,
    recordVerbRating,
    awardXp,
  } = useLingual();
  const progress = state.progress[state.settings.activeLang];
  const lenient = state.settings.lenientAccents;

  const steps = useMemo<MixStep[]>(() => {
    const queue = buildStudyQueue(
      allVocab,
      progress,
      Math.min(5, state.settings.dailyNewCardLimit),
      'all',
    ).queue.slice(0, 5);

    const mix: MixStep[] = queue.map((item) => ({ kind: 'flashcard', item }));

    // 3 targeted verb conjugations (prioritizing due/lapsed, else present tense)
    const verbPool: Array<{
      verb: VerbEntry;
      tense: VerbTense;
      pronoun: string;
      form: string;
    }> = [];
    for (const verb of pack.verbs) {
      for (const f of verb.conjugations.present ?? []) {
        if (pack.code === 'es' && f.isVosotros && !state.settings.includeVosotros) continue;
        verbPool.push({ verb, tense: 'present', pronoun: f.pronoun, form: f.form });
      }
    }
    const now = Date.now();
    verbPool.sort((a, b) => {
      const ka = `${a.verb.id}:${a.tense}:${a.pronoun}`;
      const kb = `${b.verb.id}:${b.tense}:${b.pronoun}`;
      const sa = progress.verbCards[ka];
      const sb = progress.verbCards[kb];
      const dueA = sa ? (sa.nextReview <= now || sa.lapses > 0 ? 0 : 1) : 1;
      const dueB = sb ? (sb.nextReview <= now || sb.lapses > 0 ? 0 : 1) : 1;
      return dueA - dueB;
    });
    for (const v of verbPool.slice(0, 3)) {
      mix.push({ kind: 'verb', ...v });
    }

    if (pack.sentences[0]) {
      mix.push({ kind: 'sentence', item: pack.sentences[0] });
    }
    if (pack.cloze[0]) {
      mix.push({ kind: 'cloze', item: pack.cloze[0] });
    }

    return mix;
    // Freeze mix on mount/language change so rating cards doesn't reshuffle active session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack.code]);

  const [stepIdx, setStepIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const [placedTokens, setPlacedTokens] = useState<string[]>([]);
  const [checked, setChecked] = useState<'idle' | 'correct' | 'incorrect'>('idle');
  const [earnedXp, setEarnedXp] = useState(0);

  const currentStep = steps[stepIdx] ?? null;
  const isComplete = stepIdx >= steps.length;
  const percent = steps.length > 0 ? Math.round((Math.min(stepIdx, steps.length) / steps.length) * 100) : 100;

  const advanceStep = () => {
    setFlipped(false);
    setTypedInput('');
    setPlacedTokens([]);
    setChecked('idle');
    setStepIdx((prev) => prev + 1);
  };

  const handleRateFlashcard = (rating: SM2Rating) => {
    if (!currentStep || currentStep.kind !== 'flashcard') return;
    recordFlashcardRating(currentStep.item.id, rating);
    const xpMap: Record<SM2Rating, number> = { 1: 2, 2: 5, 3: 8, 4: 10 };
    setEarnedXp((prev) => prev + xpMap[rating]);
    advanceStep();
  };

  const handleCheckVerb = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStep || currentStep.kind !== 'verb') return;
    if (checked !== 'idle') {
      advanceStep();
      return;
    }
    const ok = normalizeText(typedInput, lenient) === normalizeText(currentStep.form, lenient);
    setChecked(ok ? 'correct' : 'incorrect');
    const key = `${currentStep.verb.id}:${currentStep.tense}:${currentStep.pronoun}`;
    recordVerbRating(key, ok ? 3 : 1);
    if (ok) {
      awardXp(10, { conjugationsCorrect: 1 });
      setEarnedXp((prev) => prev + 10);
    }
  };

  const handleCheckSentence = () => {
    if (!currentStep || currentStep.kind !== 'sentence') return;
    const assembled = placedTokens.join(' ');
    const ok = normalizeText(assembled, true) === normalizeText(currentStep.item.target, true);
    setChecked(ok ? 'correct' : 'incorrect');
    if (ok) {
      awardXp(10, { drillsCompleted: 1 });
      setEarnedXp((prev) => prev + 10);
    }
  };

  const handleCheckCloze = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStep || currentStep.kind !== 'cloze') return;
    if (checked !== 'idle') {
      advanceStep();
      return;
    }
    const accepted = [currentStep.item.answer, ...(currentStep.item.acceptedAnswers ?? [])];
    const ok = accepted.some(
      (ans) => normalizeText(typedInput, lenient) === normalizeText(ans, lenient),
    );
    setChecked(ok ? 'correct' : 'incorrect');
    if (ok) {
      awardXp(10, { drillsCompleted: 1 });
      setEarnedXp((prev) => prev + 10);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Header & Progress Bar */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
              5-Minute Daily Mix · {pack.name}
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold text-[var(--text)]">
              {isComplete ? 'Daily Mix Complete' : `Step ${stepIdx + 1} of ${steps.length}`}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit Daily Mix"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--border)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {isComplete ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-xs space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[var(--text)]">
            Great session!
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            You completed your guided mix across flashcards, verb conjugations, and grammar drills,
            earning <strong className="text-[var(--text)]">+{earnedXp} XP</strong>.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      ) : currentStep?.kind === 'flashcard' ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs space-y-5">
          <span className="inline-block rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-xs font-semibold text-[var(--accent)]">
            Flashcard Recall
          </span>
          <h2 className="font-serif text-3xl font-semibold text-[var(--text)]">
            {currentStep.item.target}
          </h2>
          <SpeechControls text={currentStep.item.target} size="sm" />

          {!flipped ? (
            <button
              type="button"
              onClick={() => setFlipped(true)}
              className="w-full min-h-[48px] rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              Show Answer
            </button>
          ) : (
            <div className="space-y-4 border-t border-[var(--border)] pt-4">
              <p className="font-serif text-2xl font-semibold text-[var(--accent)]">
                {currentStep.item.english}
              </p>
              <p className="text-sm text-[var(--text-muted)]">{currentStep.item.example}</p>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    [1, 'Again'],
                    [2, 'Hard'],
                    [3, 'Good'],
                    [4, 'Easy'],
                  ] as const
                ).map(([rating, label]) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => handleRateFlashcard(rating)}
                    className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent-border)] cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : currentStep?.kind === 'verb' ? (
        <form
          onSubmit={handleCheckVerb}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs space-y-4"
        >
          <span className="inline-block rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-xs font-semibold text-[var(--accent)]">
            Verb Conjugation · {currentStep.tense}
          </span>
          <p className="font-serif text-2xl font-semibold text-[var(--text)]">
            {currentStep.pronoun} + <span className="text-[var(--accent)]">{currentStep.verb.infinitive}</span>{' '}
            <span className="text-base font-normal text-[var(--text-muted)]">
              ({currentStep.verb.english})
            </span>
          </p>

          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            disabled={checked !== 'idle'}
            placeholder="Type conjugated form..."
            className="min-h-[48px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 font-mono text-base text-[var(--text)]"
          />

          <div className="flex flex-wrap gap-1.5">
            {pack.accentChars.map((ch) => (
              <button
                key={ch}
                type="button"
                disabled={checked !== 'idle'}
                onClick={() => setTypedInput((prev) => prev + ch)}
                className="h-8 min-w-[2rem] rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 text-xs font-medium cursor-pointer"
              >
                {ch}
              </button>
            ))}
          </div>

          {checked !== 'idle' && (
            <div
              className={`rounded-xl border p-3 text-sm ${
                checked === 'correct'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
              }`}
            >
              {checked === 'correct' ? (
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4" /> Correct: {currentStep.form}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <XCircle className="h-4 w-4" /> Expected: {currentStep.form}
                </span>
              )}
            </div>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <span>{checked === 'idle' ? 'Check Answer' : 'Next'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      ) : currentStep?.kind === 'sentence' ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs space-y-4">
          <span className="inline-block rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-xs font-semibold text-[var(--accent)]">
            Sentence Builder
          </span>
          <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
            &ldquo;{currentStep.item.english}&rdquo;
          </h2>

          <div className="min-h-[60px] rounded-xl border-2 border-dashed border-[var(--border)] bg-[var(--surface-muted)]/50 p-3 flex flex-wrap gap-2">
            {placedTokens.map((tok, i) => (
              <button
                key={`${tok}-${i}`}
                type="button"
                disabled={checked !== 'idle'}
                onClick={() =>
                  setPlacedTokens((prev) => prev.filter((_, idx) => idx !== i))
                }
                className="rounded-lg border border-[var(--accent-border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium cursor-pointer"
              >
                {tok}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {[...currentStep.item.tokens, ...currentStep.item.distractors].map((tok, i) => (
              <button
                key={`${tok}-bank-${i}`}
                type="button"
                disabled={checked !== 'idle'}
                onClick={() => setPlacedTokens((prev) => [...prev, tok])}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm hover:border-[var(--accent-border)] cursor-pointer"
              >
                {tok}
              </button>
            ))}
          </div>

          {checked !== 'idle' && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm">
              <p className="font-semibold">
                {checked === 'correct' ? 'Correct!' : `Expected: ${currentStep.item.target}`}
              </p>
            </div>
          )}

          {checked === 'idle' ? (
            <button
              type="button"
              onClick={handleCheckSentence}
              disabled={placedTokens.length === 0}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] disabled:opacity-40 cursor-pointer"
            >
              Check Sentence
            </button>
          ) : (
            <button
              type="button"
              onClick={advanceStep}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      ) : currentStep?.kind === 'cloze' ? (
        <form
          onSubmit={handleCheckCloze}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs space-y-4"
        >
          <span className="inline-block rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-xs font-semibold text-[var(--accent)]">
            Cloze · {currentStep.item.contrastTag}
          </span>
          <p className="font-serif text-xl font-semibold text-[var(--text)]">
            {currentStep.item.prompt}
          </p>
          <p className="text-xs text-[var(--text-muted)]">{currentStep.item.englishHint}</p>

          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            disabled={checked !== 'idle'}
            placeholder="Fill in the blank..."
            className="min-h-[48px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 font-mono text-base text-[var(--text)]"
          />

          {checked !== 'idle' && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm space-y-1">
              <p className="font-semibold">
                {checked === 'correct'
                  ? `Correct: ${currentStep.item.answer}`
                  : `Expected: ${currentStep.item.answer}`}
              </p>
              <p className="text-xs text-[var(--text-muted)]">{currentStep.item.explanation}</p>
            </div>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] cursor-pointer"
          >
            <span>{checked === 'idle' ? 'Check Answer' : 'Finish Mix'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      ) : null}
    </div>
  );
}
