'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { SpeechControls } from '@/components/SpeechControls';
import { useLingual } from '@/context/LingualContext';
import type { AddCustomVocabInput } from '@/context/LingualContext';
import type { ClozeExercise, SentenceExercise } from '@/types/lingual';

type DrillSubTab = 'sentence' | 'cloze';
type CheckStatus = 'idle' | 'correct' | 'incorrect';

interface WordChip {
  id: string;
  word: string;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeAnswer(value: string, lenientAccents: boolean): string {
  const collapsed = value.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!lenientAccents) return collapsed;
  return collapsed.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function buildSentenceChips(exercise: SentenceExercise | undefined): WordChip[] {
  if (!exercise) return [];
  const allWords = [...exercise.tokens, ...exercise.distractors];
  return shuffleArray(
    allWords.map((word, index) => ({
      id: `${exercise.id}-${index}-${word}`,
      word,
    })),
  );
}

export function DrillsView() {
  const { state, pack, awardXp, updateSettings, addCustomVocab } = useLingual();
  const [subTab, setSubTab] = useState<DrillSubTab>('sentence');

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
            {pack.name} · Grammar &amp; Syntax
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
            Interactive Drills
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Assemble natural sentences from word tiles or master tricky grammar contrasts in context.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Drill type"
          className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'sentence'}
            onClick={() => setSubTab('sentence')}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
              subTab === 'sentence'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            Sentence Builder
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'cloze'}
            onClick={() => setSubTab('cloze')}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
              subTab === 'cloze'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            Cloze (Fill-in-the-Blank)
          </button>
        </div>
      </header>

      {subTab === 'sentence' ? (
        <SentenceBuilderPanel
          key={pack.code}
          exercises={pack.sentences}
          onComplete={() => awardXp(10, { drillsCompleted: 1 })}
          onSaveCard={addCustomVocab}
        />
      ) : (
        <ClozeDrillPanel
          key={pack.code}
          exercises={pack.cloze}
          accentChars={pack.accentChars}
          lenientAccents={state.settings.lenientAccents}
          onToggleLenient={() =>
            updateSettings({ lenientAccents: !state.settings.lenientAccents })
          }
          onComplete={() => awardXp(10, { drillsCompleted: 1 })}
          onSaveCard={addCustomVocab}
        />
      )}
    </div>
  );
}

interface SentenceBuilderPanelProps {
  exercises: SentenceExercise[];
  onComplete: () => void;
  onSaveCard: (input: AddCustomVocabInput) => void;
}

function SentenceBuilderPanel({ exercises, onComplete, onSaveCard }: SentenceBuilderPanelProps) {
  const [index, setIndex] = useState(0);
  const [chips, setChips] = useState<WordChip[]>(() => buildSentenceChips(exercises[0]));
  const [placedIds, setPlacedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<CheckStatus>('idle');
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [xpToast, setXpToast] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const exercise = exercises[index];

  const loadExercise = useCallback(
    (nextIndex: number) => {
      const target = exercises[nextIndex];
      setIndex(nextIndex);
      setChips(buildSentenceChips(target));
      setPlacedIds([]);
      setStatus('idle');
      setXpToast(false);
    },
    [exercises],
  );

  const chipMap = useMemo(() => {
    const map = new Map<string, WordChip>();
    for (const chip of chips) {
      map.set(chip.id, chip);
    }
    return map;
  }, [chips]);

  const placedChips = useMemo(
    () => placedIds.map((id) => chipMap.get(id)).filter((c): c is WordChip => Boolean(c)),
    [placedIds, chipMap],
  );

  const bankChips = useMemo(() => {
    const placedSet = new Set(placedIds);
    return chips.filter((chip) => !placedSet.has(chip.id));
  }, [chips, placedIds]);

  const handleAddChip = (chipId: string) => {
    if (status === 'correct') return;
    if (status === 'incorrect') setStatus('idle');
    setPlacedIds((prev) => [...prev, chipId]);
  };

  const handleRemoveChip = (chipId: string) => {
    if (status === 'correct') return;
    if (status === 'incorrect') setStatus('idle');
    setPlacedIds((prev) => prev.filter((id) => id !== chipId));
  };

  const handleClear = () => {
    if (status === 'correct') return;
    setPlacedIds([]);
    setStatus('idle');
  };

  const handleCheck = useCallback(() => {
    if (!exercise || placedIds.length === 0) return;
    const assembled = placedChips.map((c) => c.word).join(' ').trim();
    const expected = exercise.tokens.join(' ').trim();

    if (assembled === expected) {
      setStatus('correct');
      if (!completedIds[exercise.id]) {
        setCompletedIds((prev) => ({ ...prev, [exercise.id]: true }));
        setXpToast(true);
        onComplete();
      }
    } else {
      setStatus('incorrect');
    }
  }, [exercise, placedIds.length, placedChips, completedIds, onComplete]);

  const handleNext = useCallback(() => {
    if (exercises.length === 0) return;
    loadExercise((index + 1) % exercises.length);
  }, [exercises.length, index, loadExercise]);

  const handlePrev = () => {
    if (exercises.length === 0) return;
    loadExercise((index - 1 + exercises.length) % exercises.length);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'BUTTON' || activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        return;
      }
      if (status === 'correct') {
        e.preventDefault();
        handleNext();
      } else if (placedIds.length > 0) {
        e.preventDefault();
        handleCheck();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, placedIds.length, handleCheck, handleNext]);

  if (!exercise) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
        No sentence builder exercises available for this language yet.
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
          Sentence {index + 1} of {exercises.length}
        </span>

        <div className="flex items-center gap-2">
          {xpToast && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-3 w-3" />
              +10 XP
            </span>
          )}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous sentence"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next sentence"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-5">
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Translate into {exercise.tokens.length > 0 ? 'target language' : ''}
        </p>
        <h2 className="mt-1.5 font-serif text-xl font-medium text-[var(--text)] sm:text-2xl">
          &ldquo;{exercise.english}&rdquo;
        </h2>
      </div>

      {/* Answer tray */}
      <div
        className={`mt-6 min-h-[76px] rounded-xl border-2 border-dashed p-3.5 transition-colors ${
          status === 'correct'
            ? 'border-emerald-500/50 bg-emerald-500/5'
            : status === 'incorrect'
              ? 'border-red-500/50 bg-red-500/5'
              : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
        }`}
      >
        {placedChips.length === 0 ? (
          <p className="py-2 text-center text-sm text-[var(--text-muted)]">
            Tap word tiles below to assemble the sentence...
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {placedChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleRemoveChip(chip.id)}
                disabled={status === 'correct'}
                className="rounded-lg border border-[var(--accent-border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)] shadow-2xs transition-transform hover:-translate-y-0.5 hover:border-[var(--accent)] disabled:cursor-default disabled:hover:translate-y-0 cursor-pointer"
              >
                {chip.word}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Word bank */}
      <div className="mt-5">
        <p className="mb-2.5 text-xs font-medium text-[var(--text-muted)]">Word bank</p>
        <div className="flex flex-wrap gap-2">
          {bankChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => handleAddChip(chip.id)}
              disabled={status === 'correct'}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-all hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-50 disabled:cursor-default cursor-pointer"
            >
              {chip.word}
            </button>
          ))}
        </div>
      </div>

      {/* Action bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClear}
            disabled={placedIds.length === 0 || status === 'correct'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>
          <span className="hidden font-mono text-xs text-[var(--text-muted)] sm:inline">
            Press Enter to check
          </span>
        </div>

        {status === 'correct' ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            Next Sentence
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCheck}
            disabled={placedIds.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Check Answer
          </button>
        )}
      </div>

      {/* Feedback */}
      {status === 'correct' && (
        <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Correct!</span>
              </div>
              <p className="font-serif text-base font-medium text-[var(--text)]">
                {exercise.target}
              </p>
              {exercise.grammarNote && (
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {exercise.grammarNote}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SpeechControls text={exercise.target} showMic />
              {savedIds[exercise.id] ? (
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  Saved
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onSaveCard({
                      target: exercise.target,
                      english: exercise.english,
                      example: exercise.target,
                      exampleTranslation: exercise.english,
                      notes: exercise.grammarNote,
                    });
                    setSavedIds((prev) => ({ ...prev, [exercise.id]: true }));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs font-medium text-emerald-800 hover:border-emerald-500 dark:text-emerald-200 cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save to Flashcards
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {status === 'incorrect' && (
        <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-700 dark:text-red-300">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>Not quite — check the word order or watch out for distractors.</span>
          </div>
        </div>
      )}
    </section>
  );
}

interface ClozeDrillPanelProps {
  exercises: ClozeExercise[];
  accentChars: string[];
  lenientAccents: boolean;
  onToggleLenient: () => void;
  onComplete: () => void;
  onSaveCard: (input: AddCustomVocabInput) => void;
}

function ClozeDrillPanel({
  exercises,
  accentChars,
  lenientAccents,
  onToggleLenient,
  onComplete,
  onSaveCard,
}: ClozeDrillPanelProps) {
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<CheckStatus>('idle');
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [xpToast, setXpToast] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);

  const contrastTags = useMemo(() => {
    const seen = new Set<string>();
    for (const item of exercises) {
      if (item.contrastTag) seen.add(item.contrastTag);
    }
    return Array.from(seen);
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    if (selectedTag === 'all') return exercises;
    return exercises.filter((item) => item.contrastTag === selectedTag);
  }, [exercises, selectedTag]);

  const safeIndex = filteredExercises.length > 0 ? index % filteredExercises.length : 0;
  const exercise = filteredExercises[safeIndex];

  const resetForIndex = (nextIndex: number) => {
    setIndex(nextIndex);
    setInput('');
    setStatus('idle');
    setXpToast(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSelectTag = (tag: string) => {
    setSelectedTag(tag);
    resetForIndex(0);
  };

  const handleInsertAccent = (char: string) => {
    const el = inputRef.current;
    if (!el) {
      setInput((prev) => prev + char);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const nextValue = input.slice(0, start) + char + input.slice(end);
    setInput(nextValue);
    if (status === 'incorrect') setStatus('idle');

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + char.length, start + char.length);
    });
  };

  const handleCheck = () => {
    if (!exercise || !input.trim()) return;
    const candidates = [exercise.answer, ...(exercise.acceptedAnswers ?? [])];
    const normalizedInput = normalizeAnswer(input, lenientAccents);
    const isMatch = candidates.some(
      (candidate) => normalizeAnswer(candidate, lenientAccents) === normalizedInput,
    );

    if (isMatch) {
      setStatus('correct');
      if (!completedIds[exercise.id]) {
        setCompletedIds((prev) => ({ ...prev, [exercise.id]: true }));
        setXpToast(true);
        onComplete();
      }
    } else {
      setStatus('incorrect');
    }
  };

  const handleNext = () => {
    if (filteredExercises.length === 0) return;
    resetForIndex((safeIndex + 1) % filteredExercises.length);
  };

  const handlePrev = () => {
    if (filteredExercises.length === 0) return;
    resetForIndex((safeIndex - 1 + filteredExercises.length) % filteredExercises.length);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (status === 'correct') {
      handleNext();
    } else {
      handleCheck();
    }
  };

  if (exercises.length === 0 || !exercise) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
        No cloze exercises available for this language yet.
      </div>
    );
  }

  const promptParts = exercise.prompt.split('___');
  const completedSentence = exercise.prompt.replace('___', exercise.answer);

  return (
    <section className="space-y-5">
      {/* Contrast tag filter & lenient accent toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
            Focus:
          </span>
          <button
            type="button"
            onClick={() => handleSelectTag('all')}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              selectedTag === 'all'
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            All ({exercises.length})
          </button>
          {contrastTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => handleSelectTag(tag)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                selectedTag === tag
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={lenientAccents}
          onClick={onToggleLenient}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            lenientAccents
              ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <span>Lenient accents: {lenientAccents ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Main Cloze card */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-xs font-medium text-[var(--accent)]">
              {exercise.contrastTag}
            </span>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {safeIndex + 1} / {filteredExercises.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {xpToast && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-3 w-3" />
                +10 XP
              </span>
            )}
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous cloze item"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next cloze item"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Prompt with styled blank */}
        <div className="mt-6">
          <p className="font-serif text-xl leading-relaxed text-[var(--text)] sm:text-2xl">
            {promptParts.map((part, idx) => (
              <React.Fragment key={idx}>
                {part}
                {idx < promptParts.length - 1 && (
                  <span
                    className={`mx-1.5 inline-block min-w-[5rem] border-b-2 px-2 text-center font-sans text-lg font-semibold ${
                      status === 'correct'
                        ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300'
                        : status === 'incorrect'
                          ? 'border-red-500 text-red-600 dark:text-red-400'
                          : 'border-[var(--accent)] text-[var(--accent)]'
                    }`}
                  >
                    {input.trim() ? input : '______'}
                  </span>
                )}
              </React.Fragment>
            ))}
          </p>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Hint: {exercise.englishHint}
          </p>
        </div>

        {/* Input + accent helper bar */}
        <div className="mt-6 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (status === 'incorrect') setStatus('idle');
              }}
              onKeyDown={handleInputKeyDown}
              disabled={status === 'correct'}
              placeholder="Type the missing word or phrase..."
              aria-label="Missing word or phrase"
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-75"
            />
            {status === 'correct' ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCheck}
                disabled={!input.trim()}
                className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Check (Enter)
              </button>
            )}
          </div>

          {accentChars.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-mono text-xs text-[var(--text-muted)]">
                Accents:
              </span>
              {accentChars.map((char) => (
                <button
                  key={char}
                  type="button"
                  onClick={() => handleInsertAccent(char)}
                  disabled={status === 'correct'}
                  className="inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-40 cursor-pointer"
                >
                  {char}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Grammar explanation card + audio */}
        {status !== 'idle' && (
          <div
            className={`mt-6 rounded-xl border p-4 ${
              status === 'correct'
                ? 'border-emerald-500/30 bg-emerald-500/10'
                : 'border-red-500/30 bg-red-500/10'
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <div
                  className={`flex items-center gap-2 text-sm font-semibold ${
                    status === 'correct'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-red-700 dark:text-red-300'
                  }`}
                >
                  {status === 'correct' ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Correct!</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 shrink-0" />
                      <span>
                        Not quite — expected{' '}
                        <span className="font-mono underline">{exercise.answer}</span>
                      </span>
                    </>
                  )}
                </div>
                <p className="font-serif text-base font-medium text-[var(--text)]">
                  {completedSentence}
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {exercise.explanation}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SpeechControls text={completedSentence} />
                {savedIds[exercise.id] ? (
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    Saved
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveCard({
                        target: completedSentence,
                        english: exercise.englishHint,
                        example: completedSentence,
                        exampleTranslation: exercise.englishHint,
                        notes: exercise.explanation,
                      });
                      setSavedIds((prev) => ({ ...prev, [exercise.id]: true }));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs font-medium text-[var(--text)] hover:border-[var(--accent-border)] cursor-pointer"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    Save to Flashcards
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
