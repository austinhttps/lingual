'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Home,
  PlusCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { SpeechControls } from '@/components/SpeechControls';
import { useLingual } from '@/context/LingualContext';
import { buildStudyQueue, previewNextIntervalLabel } from '@/lib/sm2';
import type { NavTab, SM2Rating, VocabCategory, VocabItem } from '@/types/lingual';

export interface FlashcardsViewProps {
  onNavigate?: (tab: NavTab) => void;
}

type CategoryFilter = 'all' | VocabCategory;
type CardKind = 'due' | 'new' | 'extra';

const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'essentials', label: 'Essentials' },
  { value: 'verbs', label: 'Verbs' },
  { value: 'food_travel', label: 'Food & Travel' },
  { value: 'connectors', label: 'Connectors' },
];

const RATING_OPTIONS: {
  rating: SM2Rating;
  label: string;
  keyHint: string;
  toneClass: string;
}[] = [
  {
    rating: 1,
    label: 'Again',
    keyHint: '1',
    toneClass:
      'border-red-500/30 bg-red-500/8 text-red-700 hover:bg-red-500/15 dark:text-red-300',
  },
  {
    rating: 2,
    label: 'Hard',
    keyHint: '2',
    toneClass:
      'border-amber-500/30 bg-amber-500/8 text-amber-800 hover:bg-amber-500/15 dark:text-amber-300',
  },
  {
    rating: 3,
    label: 'Good',
    keyHint: '3',
    toneClass:
      'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90',
  },
  {
    rating: 4,
    label: 'Easy',
    keyHint: '4',
    toneClass:
      'border-emerald-500/30 bg-emerald-500/8 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300',
  },
];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function FlashcardsView({ onNavigate }: FlashcardsViewProps) {
  const { state, hydrated, pack, updateSettings, recordFlashcardRating } = useLingual();
  const progress = state.progress[state.settings.activeLang];
  const direction = state.settings.flashcardDirection;

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [sessionQueue, setSessionQueue] = useState<VocabItem[]>([]);
  const [cardKinds, setCardKinds] = useState<Record<string, CardKind>>({});
  const [requeuedIds, setRequeuedIds] = useState<Record<string, boolean>>({});
  const [isFlipped, setIsFlipped] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

  const initSession = useCallback(
    (selectedCategory: CategoryFilter) => {
      const built = buildStudyQueue(
        pack.vocab,
        progress,
        state.settings.dailyNewCardLimit,
        selectedCategory,
      );
      const kinds: Record<string, CardKind> = {};
      for (const item of built.due) kinds[item.id] = 'due';
      for (const item of built.newCards) kinds[item.id] = 'new';

      setSessionQueue(built.queue);
      setCardKinds(kinds);
      setRequeuedIds({});
      setIsFlipped(false);
      setCompletedCount(0);
    },
    [pack.vocab, progress, state.settings.dailyNewCardLimit],
  );

  // Rebuild queue when hydrated, active language, or selected category changes
  useEffect(() => {
    if (!hydrated) return;
    initSession(category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, pack.code, category]);

  const currentCard = sessionQueue[0] ?? null;
  const currentCardState = currentCard ? progress.cards[currentCard.id] : undefined;

  const queueCounts = useMemo(() => {
    let due = 0;
    let newCount = 0;
    for (const item of sessionQueue) {
      if (cardKinds[item.id] === 'due') {
        due += 1;
      } else {
        newCount += 1;
      }
    }
    return {
      remaining: sessionQueue.length,
      due,
      newCount,
    };
  }, [sessionQueue, cardKinds]);

  const extraNewCandidates = useMemo(() => {
    const filtered =
      category === 'all'
        ? pack.vocab
        : pack.vocab.filter((item) => item.category === category);
    return filtered.filter((item) => progress.cards[item.id] === undefined).slice(0, 5);
  }, [pack.vocab, progress.cards, category]);

  const handleToggleDirection = () => {
    const nextDir = direction === 'target-to-en' ? 'en-to-target' : 'target-to-en';
    updateSettings({ flashcardDirection: nextDir });
    setIsFlipped(false);
  };

  const handleFlip = useCallback(() => {
    if (!currentCard) return;
    setIsFlipped((prev) => !prev);
  }, [currentCard]);

  const handleRate = useCallback(
    (rating: SM2Rating) => {
      if (!currentCard) return;
      recordFlashcardRating(currentCard.id, rating);
      setIsFlipped(false);

      if (rating === 1) {
        setRequeuedIds((prev) => ({ ...prev, [currentCard.id]: true }));
        setSessionQueue((prev) => {
          const [head, ...rest] = prev;
          if (!head) return prev;
          const insertAt = Math.min(rest.length, 3);
          const next = [...rest];
          next.splice(insertAt, 0, head);
          return next;
        });
      } else {
        setCompletedCount((prev) => prev + 1);
        setSessionQueue((prev) => prev.slice(1));
      }
    },
    [currentCard, recordFlashcardRating],
  );

  const handleStudyExtraNewCards = () => {
    if (extraNewCandidates.length === 0) return;
    const kinds: Record<string, CardKind> = {};
    for (const item of extraNewCandidates) {
      kinds[item.id] = 'extra';
    }
    setCardKinds(kinds);
    setRequeuedIds({});
    setSessionQueue(extraNewCandidates);
    setIsFlipped(false);
  };

  // Keyboard shortcuts: Space to flip, 1-4 to rate when flipped
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (!currentCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
        return;
      }

      if (isFlipped && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')) {
        e.preventDefault();
        handleRate(Number(e.key) as SM2Rating);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, isFlipped, handleFlip, handleRate]);

  const isTargetFirst = direction === 'target-to-en';

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
              Spaced Repetition · {pack.name}
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
              Flashcards Studio
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleDirection}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer"
            >
              <ArrowLeftRight className="h-4 w-4 text-[var(--accent)]" />
              <span>{isTargetFirst ? `${pack.name} → English` : `English → ${pack.name}`}</span>
            </button>

            <button
              type="button"
              onClick={() => initSession(category)}
              title="Rebuild study queue"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Vocabulary categories">
          {CATEGORY_OPTIONS.map((opt) => {
            const active = category === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                aria-pressed={active}
                className={`min-h-[44px] rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Queue Progress Indicator */}
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4 font-mono text-xs text-[var(--text-muted)]">
          <span className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-[var(--text)]">
            Remaining: <strong>{queueCounts.remaining}</strong>
          </span>
          <span className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1">
            Due: <strong className="text-[var(--text)]">{queueCounts.due}</strong>
          </span>
          <span className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1">
            New: <strong className="text-[var(--text)]">{queueCounts.newCount}</strong>
          </span>
          {completedCount > 0 && (
            <span className="ml-auto rounded-lg bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
              Completed: <strong>{completedCount}</strong>
            </span>
          )}
        </div>
      </section>

      {/* Active Card or Session Complete */}
      {currentCard ? (
        <section className="space-y-4">
          <div
            role="button"
            tabIndex={0}
            onClick={handleFlip}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleFlip();
              }
            }}
            aria-label={isFlipped ? 'Flashcard back, click to flip' : 'Flashcard front, click to reveal answer'}
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-left shadow-xs transition-colors hover:border-[var(--accent-border)] sm:p-8 cursor-pointer"
          >
            {/* Card Metadata Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                  {currentCard.category.replace('_', ' & ')}
                </span>
                <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs text-[var(--text-muted)]">
                  {currentCard.pos}
                </span>
                {requeuedIds[currentCard.id] && (
                  <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-xs font-medium text-amber-700 dark:text-amber-300">
                    Again · Re-queued
                  </span>
                )}
              </div>

              <span className="font-mono text-xs text-[var(--text-muted)]">
                {isFlipped ? 'Answer' : 'Prompt · Press Space to flip'}
              </span>
            </div>

            {/* Front Prompt */}
            <div className="mt-6 space-y-4">
              {isTargetFirst ? (
                <>
                  <h2 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
                    {currentCard.target}
                  </h2>
                  <div onClick={(e) => e.stopPropagation()}>
                    <SpeechControls
                      text={currentCard.target}
                      expectedText={currentCard.target}
                      showMic
                      size="md"
                    />
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
                    {currentCard.english}
                  </h2>
                  <p className="text-sm text-[var(--text-muted)]">
                    Recall the {pack.name} expression, then flip to verify.
                  </p>
                </>
              )}
            </div>

            {/* Revealed Back */}
            {isFlipped && (
              <div className="mt-6 space-y-4 border-t border-[var(--border)] pt-6">
                {isTargetFirst ? (
                  <div>
                    <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      English Meaning
                    </p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-[var(--accent)]">
                      {currentCard.english}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      {pack.name} Target
                    </p>
                    <p className="font-serif text-2xl font-semibold text-[var(--accent)] sm:text-3xl">
                      {currentCard.target}
                    </p>
                    <div onClick={(e) => e.stopPropagation()}>
                      <SpeechControls
                        text={currentCard.target}
                        expectedText={currentCard.target}
                        showMic
                        size="md"
                      />
                    </div>
                  </div>
                )}

                {/* Example Sentence */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-2.5">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Example in Context
                  </p>
                  <p className="font-serif text-lg text-[var(--text)]">
                    {currentCard.example}
                  </p>
                  <p className="text-sm text-[var(--text-muted)]">
                    {currentCard.exampleTranslation}
                  </p>
                  <div onClick={(e) => e.stopPropagation()}>
                    <SpeechControls text={currentCard.example} size="sm" />
                  </div>
                </div>

                {currentCard.notes && (
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    <strong className="text-[var(--text)]">Note:</strong> {currentCard.notes}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Action / Rating Bar */}
          {!isFlipped ? (
            <button
              type="button"
              onClick={handleFlip}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-contrast)] shadow-xs transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <span>Show Answer</span>
              <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono text-xs">Space</span>
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {RATING_OPTIONS.map((opt) => {
                const intervalLabel = previewNextIntervalLabel(currentCardState, opt.rating);
                return (
                  <button
                    key={opt.rating}
                    type="button"
                    onClick={() => handleRate(opt.rating)}
                    className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${opt.toneClass}`}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      <span className="rounded border border-current/25 px-1.5 py-0.2 font-mono text-[11px]">
                        {opt.keyHint}
                      </span>
                      <span>{opt.label}</span>
                    </div>
                    <span className="mt-0.5 font-mono text-xs opacity-85">
                      {intervalLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* Session Complete Celebration State */
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-xs sm:p-10">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>

          <h2 className="mt-4 font-serif text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
            Study Queue Complete
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
            {completedCount > 0
              ? `Great work! You completed ${completedCount} ${completedCount === 1 ? 'card' : 'cards'} in ${pack.name} today.`
              : `No due or scheduled new cards remain in this ${pack.name} category right now.`}
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {extraNewCandidates.length > 0 ? (
              <button
                type="button"
                onClick={handleStudyExtraNewCards}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] sm:w-auto cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Study {extraNewCandidates.length} Extra New Cards</span>
              </button>
            ) : (
              <span className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-xs font-medium text-[var(--text-muted)]">
                <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                <span>All cards in this category have been introduced</span>
              </span>
            )}

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] sm:w-auto cursor-pointer"
              >
                <Home className="h-4 w-4" />
                <span>Return to Dashboard</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
