'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  Check,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { SpeechControls } from '@/components/SpeechControls';
import { useLingual } from '@/context/LingualContext';
import { speakText } from '@/lib/speech';
import type { SM2CardState, VerbEntry, VerbGroup, VerbTense } from '@/types/lingual';

type GroupFilter = 'all' | VerbGroup;

interface ConjugationPrompt {
  verb: VerbEntry;
  tense: VerbTense;
  pronoun: string;
  form: string;
}

type DiffOp =
  | { kind: 'match'; char: string }
  | { kind: 'accent'; typed: string; expected: string }
  | { kind: 'wrong'; typed: string; expected: string }
  | { kind: 'missing'; expected: string }
  | { kind: 'extra'; typed: string };

const TENSE_OPTIONS: { id: VerbTense; label: string }[] = [
  { id: 'present', label: 'Present' },
  { id: 'past', label: 'Past' },
  { id: 'imperfect', label: 'Imperfect' },
  { id: 'future', label: 'Future' },
];

const GROUP_OPTIONS: { id: GroupFilter; label: string }[] = [
  { id: 'all', label: 'All Verbs' },
  { id: 'regular', label: 'Regular' },
  { id: 'irregular', label: 'Irregular' },
];

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeAnswer(value: string, lenient: boolean): string {
  const collapsed = value.trim().replace(/\s+/g, ' ').toLowerCase();
  return lenient ? stripAccents(collapsed) : collapsed;
}

function computeCharDiff(typedRaw: string, expectedRaw: string): DiffOp[] {
  const typed = typedRaw.trim().replace(/\s+/g, ' ');
  const expected = expectedRaw.trim().replace(/\s+/g, ' ');
  const m = typed.length;
  const n = expected.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  const subCost = (a: string, b: string): number => {
    const al = a.toLowerCase();
    const bl = b.toLowerCase();
    if (al === bl) return 0;
    if (stripAccents(al) === stripAccents(bl)) return 0.5;
    return 1.2;
  };

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const replaceCost = dp[i - 1][j - 1] + subCost(typed[i - 1], expected[j - 1]);
      const deleteCost = dp[i - 1][j] + 1; // extra char in typed
      const insertCost = dp[i][j - 1] + 1; // missing char from expected
      dp[i][j] = Math.min(replaceCost, deleteCost, insertCost);
    }
  }

  const ops: DiffOp[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const a = typed[i - 1];
      const b = expected[j - 1];
      const cost = subCost(a, b);
      if (Math.abs(dp[i][j] - (dp[i - 1][j - 1] + cost)) < 1e-6) {
        if (cost === 0) {
          ops.push({ kind: 'match', char: b });
        } else if (cost === 0.5) {
          ops.push({ kind: 'accent', typed: a, expected: b });
        } else {
          ops.push({ kind: 'wrong', typed: a, expected: b });
        }
        i -= 1;
        j -= 1;
        continue;
      }
    }

    if (i > 0 && Math.abs(dp[i][j] - (dp[i - 1][j] + 1)) < 1e-6) {
      ops.push({ kind: 'extra', typed: typed[i - 1] });
      i -= 1;
    } else if (j > 0) {
      ops.push({ kind: 'missing', expected: expected[j - 1] });
      j -= 1;
    }
  }

  return ops.reverse();
}

function getVerbCardKey(p: ConjugationPrompt): string {
  return `${p.verb.id}:${p.tense}:${p.pronoun}`;
}

function pickRandomPrompt(
  pool: ConjugationPrompt[],
  verbCards: Record<string, SM2CardState>,
  previous?: ConjugationPrompt | null,
): ConjugationPrompt | null {
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0];

  const filtered = previous
    ? pool.filter(
        (p) =>
          !(
            p.verb.id === previous.verb.id &&
            p.tense === previous.tense &&
            p.pronoun === previous.pronoun
          ),
      )
    : pool;

  const base = filtered.length > 0 ? filtered : pool;
  const now = Date.now();
  const dueOrWeak = base.filter((p) => {
    const card = verbCards[getVerbCardKey(p)];
    return card ? card.nextReview <= now || card.lapses > 0 : false;
  });

  const source = dueOrWeak.length > 0 ? dueOrWeak : base;
  return source[Math.floor(Math.random() * source.length)];
}

export function ConjugationView() {
  const { pack, state, updateSettings, awardXp, recordVerbRating, addCustomVocab } = useLingual();
  const { includeVosotros, lenientAccents, voiceVariant, slowAudio } = state.settings;
  const verbCards = state.progress[state.settings.activeLang].verbCards;
  const [savedPromptKey, setSavedPromptKey] = useState<string | null>(null);

  const [tense, setTense] = useState<VerbTense>('present');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');

  const promptPool = useMemo<ConjugationPrompt[]>(() => {
    const items: ConjugationPrompt[] = [];
    for (const verb of pack.verbs) {
      if (groupFilter !== 'all' && verb.group !== groupFilter) continue;
      const forms = verb.conjugations[tense] ?? [];
      for (const f of forms) {
        if (pack.code === 'es' && f.isVosotros && !includeVosotros) continue;
        items.push({
          verb,
          tense,
          pronoun: f.pronoun,
          form: f.form,
        });
      }
    }
    return items;
  }, [pack.verbs, pack.code, tense, groupFilter, includeVosotros]);

  const [currentPrompt, setCurrentPrompt] = useState<ConjugationPrompt | null>(() =>
    pickRandomPrompt(promptPool, verbCards),
  );
  const [answer, setAnswer] = useState('');
  const [checkedResult, setCheckedResult] = useState<{
    isCorrect: boolean;
    usedLenientAccent: boolean;
    diff: DiffOp[];
  } | null>(null);
  const [sessionStats, setSessionStats] = useState({
    attempted: 0,
    correct: 0,
    streak: 0,
  });

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Reset prompt when language, tense, group, or vosotros setting changes
  useEffect(() => {
    setCurrentPrompt(pickRandomPrompt(promptPool, verbCards));
    setAnswer('');
    setCheckedResult(null);
    setSavedPromptKey(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promptPool]);

  const activeVariant = voiceVariant[pack.code];

  const advanceToNext = useCallback(() => {
    setCurrentPrompt((prev) => pickRandomPrompt(promptPool, verbCards, prev));
    setAnswer('');
    setCheckedResult(null);
    setSavedPromptKey(null);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [promptPool, verbCards]);

  const handleCheck = useCallback(() => {
    if (!currentPrompt || checkedResult !== null) return;
    const trimmed = answer.trim();
    if (!trimmed) return;

    const exactMatch =
      normalizeAnswer(trimmed, false) === normalizeAnswer(currentPrompt.form, false);
    const lenientMatch =
      normalizeAnswer(trimmed, true) === normalizeAnswer(currentPrompt.form, true);
    const isCorrect = lenientAccents ? lenientMatch : exactMatch;
    const usedLenientAccent = isCorrect && !exactMatch;
    const diff = exactMatch ? [] : computeCharDiff(trimmed, currentPrompt.form);

    setCheckedResult({ isCorrect, usedLenientAccent, diff });
    recordVerbRating(getVerbCardKey(currentPrompt), isCorrect ? 3 : 1);

    if (isCorrect) {
      awardXp(10, { conjugationsCorrect: 1 });
    }

    setSessionStats((prev) => ({
      attempted: prev.attempted + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      streak: isCorrect ? prev.streak + 1 : 0,
    }));

    speakText(currentPrompt.form, pack.code, activeVariant, slowAudio);
  }, [
    currentPrompt,
    checkedResult,
    answer,
    lenientAccents,
    awardXp,
    recordVerbRating,
    pack.code,
    activeVariant,
    slowAudio,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (checkedResult !== null) {
      advanceToNext();
    } else {
      handleCheck();
    }
  };

  const handleInsertAccent = (char: string) => {
    if (checkedResult !== null) return;
    const input = inputRef.current;
    if (!input) {
      setAnswer((prev) => prev + char);
      return;
    }

    const start = input.selectionStart ?? answer.length;
    const end = input.selectionEnd ?? answer.length;
    const nextValue = answer.slice(0, start) + char + answer.slice(end);
    setAnswer(nextValue);

    requestAnimationFrame(() => {
      input.focus();
      const cursor = start + char.length;
      input.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
              {pack.name} ({pack.nativeName}) Verbs
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              Conjugation Trainer
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-muted)]">
              Type the exact conjugated form. Press{' '}
              <kbd className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text)]">
                Enter
              </kbd>{' '}
              to check and{' '}
              <kbd className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text)]">
                Enter
              </kbd>{' '}
              again for the next verb.
            </p>
          </div>

          {/* Session Stats */}
          <div className="flex items-center gap-4 self-start rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 font-mono text-xs">
            <div>
              <span className="text-[var(--text-muted)]">Correct: </span>
              <strong className="text-[var(--text)]">
                {sessionStats.correct}/{sessionStats.attempted}
              </strong>
            </div>
            <div className="h-4 w-px bg-[var(--border)]" />
            <div>
              <span className="text-[var(--text-muted)]">Streak: </span>
              <strong className="text-[var(--accent)]">{sessionStats.streak}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Filters & Options */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs sm:p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Tense Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)] mr-1">
              Tense:
            </span>
            {TENSE_OPTIONS.map((opt) => {
              const active = tense === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTense(opt.id)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-xl border px-3.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Verb Group Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)] mr-1">
              Group:
            </span>
            {GROUP_OPTIONS.map((opt) => {
              const active = groupFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGroupFilter(opt.id)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-xl border px-3.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lenient Accent Mode Toggle + Vosotros indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
          <button
            type="button"
            role="switch"
            aria-checked={lenientAccents}
            onClick={() => updateSettings({ lenientAccents: !lenientAccents })}
            className="inline-flex min-h-[44px] items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-sm font-medium text-[var(--text)] hover:border-[var(--accent-border)] cursor-pointer"
          >
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                lenientAccents ? 'bg-[var(--accent)]' : 'bg-stone-400/50 dark:bg-zinc-600'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  lenientAccents ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>Lenient Accent Mode</span>
            <span className="text-xs text-[var(--text-muted)]">
              ({lenientAccents ? 'Accents optional' : 'Strict accents'})
            </span>
          </button>

          {pack.code === 'es' && (
            <span className="font-mono text-xs text-[var(--text-muted)]">
              Vosotros: {includeVosotros ? 'Included' : 'Hidden'} ({promptPool.length} forms)
            </span>
          )}
        </div>
      </section>

      {/* Main Prompt Card */}
      {!currentPrompt ? (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
          <p className="mt-3 font-serif text-lg font-medium text-[var(--text)]">
            No conjugation forms match the selected filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setTense('present');
              setGroupFilter('all');
            }}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 text-sm font-medium text-[var(--text)] hover:border-[var(--accent-border)] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Reset filters
          </button>
        </section>
      ) : (
        <section className="mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs sm:p-8 space-y-6">
          {/* Prompt Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                {TENSE_OPTIONS.find((t) => t.id === currentPrompt.tense)?.label ??
                  currentPrompt.tense}
              </span>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 font-mono text-xs text-[var(--text-muted)] capitalize">
                {currentPrompt.verb.group} &middot; {currentPrompt.verb.pattern}
              </span>
              {verbCards[getVerbCardKey(currentPrompt)] &&
                (verbCards[getVerbCardKey(currentPrompt)].nextReview <= Date.now() ||
                  verbCards[getVerbCardKey(currentPrompt)].lapses > 0) && (
                  <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    SM-2 Review
                  </span>
                )}
            </div>

            <button
              type="button"
              onClick={advanceToNext}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <span>Skip</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Infinitive + Pronoun */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-5 text-center space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {currentPrompt.verb.english}
            </p>
            <p className="font-serif text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
              {currentPrompt.verb.infinitive}
            </p>
            <div className="pt-2">
              <span className="inline-block rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 font-mono text-base font-semibold text-[var(--accent)]">
                {currentPrompt.pronoun}
              </span>
            </div>
          </div>

          {/* Input Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="conjugation-input" className="sr-only">
                Conjugated verb form
              </label>
              <input
                ref={inputRef}
                id="conjugation-input"
                type="text"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                readOnly={checkedResult !== null}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={`Type conjugation for "${currentPrompt.pronoun}"...`}
                className="min-h-[52px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-center font-serif text-xl font-medium text-[var(--text)] placeholder:font-sans placeholder:text-sm placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none read-only:bg-[var(--surface-muted)]"
              />
            </div>

            {/* Special-Character Helper Buttons */}
            {pack.accentChars.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {pack.accentChars.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    disabled={checkedResult !== null}
                    onClick={() => handleInsertAccent(ch)}
                    aria-label={`Insert character ${ch}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 font-serif text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] disabled:opacity-50 cursor-pointer disabled:cursor-default"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            )}

            {/* Submit / Next Button */}
            <div className="flex flex-col gap-2 sm:flex-row">
              {checkedResult === null ? (
                <button
                  type="submit"
                  disabled={answer.trim().length === 0}
                  className="min-h-[48px] flex-1 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  Check Answer
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  <span>Next Verb</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </form>

          {/* Feedback & Character-Level Diff */}
          {checkedResult !== null && (
            <div
              className={`rounded-2xl border p-4 space-y-4 ${
                checkedResult.isCorrect
                  ? 'border-emerald-500/35 bg-emerald-500/10'
                  : 'border-red-500/35 bg-red-500/10'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {checkedResult.isCorrect ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
                      <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                        Correct! +10 XP
                      </span>
                      {checkedResult.usedLenientAccent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                          <Sparkles className="h-3 w-3" />
                          Lenient accent match
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                      <span className="font-semibold text-red-700 dark:text-red-300">
                        Not quite — check the character diff below
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    speakText(currentPrompt.form, pack.code, activeVariant, slowAudio)
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Listen: {currentPrompt.form}</span>
                </button>
              </div>

              {/* Character-level diff */}
              {checkedResult.diff.length > 0 && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-3">
                  <div className="space-y-1.5">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Your input
                    </p>
                    <div className="flex flex-wrap items-center gap-0.5 font-mono text-lg">
                      {checkedResult.diff.map((op, idx) => {
                        if (op.kind === 'match') {
                          return (
                            <span key={idx} className="px-0.5 text-[var(--text)]">
                              {op.char === ' ' ? '\u00A0' : op.char}
                            </span>
                          );
                        }
                        if (op.kind === 'accent') {
                          return (
                            <span
                              key={idx}
                              title={`Accent mismatch: typed "${op.typed}", expected "${op.expected}"`}
                              className="rounded bg-amber-500/20 px-1 font-semibold text-amber-800 underline decoration-amber-500 decoration-2 underline-offset-4 dark:text-amber-300"
                            >
                              {op.typed}
                            </span>
                          );
                        }
                        if (op.kind === 'wrong') {
                          return (
                            <span
                              key={idx}
                              title={`Wrong character: typed "${op.typed}", expected "${op.expected}"`}
                              className="rounded bg-red-500/20 px-1 font-semibold text-red-700 line-through dark:text-red-300"
                            >
                              {op.typed}
                            </span>
                          );
                        }
                        if (op.kind === 'extra') {
                          return (
                            <span
                              key={idx}
                              title={`Extra character "${op.typed}"`}
                              className="rounded bg-red-500/20 px-1 font-semibold text-red-700 line-through dark:text-red-300"
                            >
                              {op.typed === ' ' ? '␣' : op.typed}
                            </span>
                          );
                        }
                        // missing
                        return (
                          <span
                            key={idx}
                            title={`Missing character "${op.expected}"`}
                            className="rounded border border-dashed border-amber-500/60 bg-amber-500/10 px-1 text-amber-700 dark:text-amber-300"
                          >
                            _
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--border)] pt-2.5">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Expected form
                    </p>
                    <div className="flex flex-wrap items-center gap-0.5 font-mono text-lg">
                      {checkedResult.diff.map((op, idx) => {
                        if (op.kind === 'extra') return null;
                        if (op.kind === 'match') {
                          return (
                            <span
                              key={idx}
                              className="px-0.5 text-emerald-700 dark:text-emerald-300"
                            >
                              {op.char === ' ' ? '\u00A0' : op.char}
                            </span>
                          );
                        }
                        if (op.kind === 'accent') {
                          return (
                            <span
                              key={idx}
                              className="rounded bg-amber-500/20 px-1 font-semibold text-amber-800 dark:text-amber-300"
                            >
                              {op.expected}
                            </span>
                          );
                        }
                        // wrong or missing
                        return (
                          <span
                            key={idx}
                            className="rounded bg-emerald-500/20 px-1 font-semibold text-emerald-800 dark:text-emerald-300"
                          >
                            {op.expected === ' ' ? '␣' : op.expected}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500/30" />
                      Accent / Missing
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm bg-red-500/30" />
                      Wrong / Extra
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500/30" />
                      Expected fix
                    </span>
                  </div>

                  {!checkedResult.isCorrect && (
                    <div className="border-t border-[var(--border)] pt-2.5">
                      {savedPromptKey === getVerbCardKey(currentPrompt) ? (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          Saved to Flashcards
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const key = getVerbCardKey(currentPrompt);
                            addCustomVocab({
                              target: `${currentPrompt.pronoun} ${currentPrompt.form}`,
                              english: `${currentPrompt.verb.english} (${currentPrompt.tense}, ${currentPrompt.pronoun})`,
                              category: 'verbs',
                              pos: 'verb',
                              example: `${currentPrompt.pronoun} ${currentPrompt.form}`,
                              exampleTranslation: `${currentPrompt.verb.infinitive} — ${currentPrompt.verb.english}`,
                            });
                            setSavedPromptKey(key);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--text)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Save to Flashcards
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Optional Pronunciation Check */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <SpeechControls
                  text={`${currentPrompt.pronoun} ${currentPrompt.form}`}
                  lang={pack.code}
                  variant={activeVariant}
                  expectedText={`${currentPrompt.pronoun} ${currentPrompt.form}`}
                  showMic
                  size="sm"
                />
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default ConjugationView;
