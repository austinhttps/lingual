'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { SpeechControls } from '@/components/SpeechControls';
import { useLingual } from '@/context/LingualContext';
import { speakSequence, speakText } from '@/lib/speech';
import type { CognatePair } from '@/types/lingual';

type KindFilter = 'all' | 'true' | 'false';
type ViewMode = 'browse' | 'quiz';

interface QuizQuestion {
  pair: CognatePair;
  kind: 'true-or-false' | 'match-fr';
  options?: string[];
  correctAnswer: string;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuizQuestion(
  cognates: CognatePair[],
  excludeId?: string,
): QuizQuestion | null {
  if (cognates.length === 0) return null;
  const pool = cognates.filter((c) => c.id !== excludeId);
  const candidates = pool.length > 0 ? pool : cognates;
  const pair = candidates[Math.floor(Math.random() * candidates.length)];

  const canMatchFr = !pair.isFalseFriend && cognates.length >= 4;
  const useMatchFr = canMatchFr && Math.random() < 0.45;

  if (useMatchFr) {
    const distractors = shuffleArray(
      cognates.filter((c) => c.id !== pair.id && c.fr !== pair.fr),
    )
      .slice(0, 3)
      .map((c) => c.fr);

    const options = shuffleArray([pair.fr, ...distractors]);
    return {
      pair,
      kind: 'match-fr',
      options,
      correctAnswer: pair.fr,
    };
  }

  return {
    pair,
    kind: 'true-or-false',
    correctAnswer: pair.isFalseFriend ? 'false' : 'true',
  };
}

export function CognatesView() {
  const { cognates, state, awardXp, recordCognateRating } = useLingual();
  const { voiceVariant, slowAudio } = state.settings;
  const cognateCards = state.progress[state.settings.activeLang].cognateCards;

  const [mode, setMode] = useState<ViewMode>('browse');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [patternFilter, setPatternFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Quiz state
  const [quizQuestion, setQuizQuestion] = useState<QuizQuestion | null>(() =>
    buildQuizQuestion(cognates),
  );
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [quizStats, setQuizStats] = useState({ answered: 0, correct: 0, streak: 0 });

  useEffect(() => {
    if (!quizQuestion && cognates.length > 0) {
      setQuizQuestion(buildQuizQuestion(cognates));
    }
  }, [cognates, quizQuestion]);

  const counts = useMemo(() => {
    const trueCount = cognates.filter((c) => !c.isFalseFriend).length;
    const falseCount = cognates.filter((c) => c.isFalseFriend).length;
    return {
      all: cognates.length,
      true: trueCount,
      false: falseCount,
    };
  }, [cognates]);

  const patternTags = useMemo(() => {
    const tagCounts = new Map<string, number>();
    for (const item of cognates) {
      tagCounts.set(item.patternTag, (tagCounts.get(item.patternTag) ?? 0) + 1);
    }
    return Array.from(tagCounts.entries()).map(([tag, count]) => ({ tag, count }));
  }, [cognates]);

  const filteredCognates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return cognates.filter((item) => {
      if (kindFilter === 'true' && item.isFalseFriend) return false;
      if (kindFilter === 'false' && !item.isFalseFriend) return false;
      if (patternFilter !== 'all' && item.patternTag !== patternFilter) return false;
      if (!query) return true;

      return (
        item.es.toLowerCase().includes(query) ||
        item.fr.toLowerCase().includes(query) ||
        item.en.toLowerCase().includes(query) ||
        item.patternTag.toLowerCase().includes(query) ||
        item.rootNote.toLowerCase().includes(query)
      );
    });
  }, [cognates, kindFilter, patternFilter, searchQuery]);

  const handlePlayBoth = (pair: CognatePair) => {
    speakSequence([
      {
        text: pair.es,
        lang: 'es',
        variant: voiceVariant.es,
        slow: slowAudio,
      },
      {
        text: pair.fr,
        lang: 'fr',
        variant: voiceVariant.fr,
        slow: slowAudio,
      },
    ]);
  };

  const handleStartQuiz = () => {
    setMode('quiz');
    if (!quizQuestion) {
      setQuizQuestion(buildQuizQuestion(cognates));
      setSelectedAnswer(null);
    }
  };

  const handleSelectQuizAnswer = (answer: string) => {
    if (!quizQuestion || selectedAnswer !== null) return;
    setSelectedAnswer(answer);
    const isCorrect = answer === quizQuestion.correctAnswer;

    recordCognateRating(quizQuestion.pair.id, isCorrect ? 3 : 1);

    if (isCorrect) {
      awardXp(10);
    }

    setQuizStats((prev) => ({
      answered: prev.answered + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      streak: isCorrect ? prev.streak + 1 : 0,
    }));
  };

  const handleNextQuestion = () => {
    const now = Date.now();
    const dueOrLapsed = cognates.filter((c) => {
      if (c.id === quizQuestion?.pair.id) return false;
      const st = cognateCards[c.id];
      return st ? st.nextReview <= now || st.lapses > 0 : false;
    });
    const pool = dueOrLapsed.length > 0 ? dueOrLapsed : cognates;
    const next = buildQuizQuestion(pool, quizQuestion?.pair.id);
    setQuizQuestion(next);
    setSelectedAnswer(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
              ES ↔ FR Bridge
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              Cognates &amp; False Friends
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-muted)]">
              Compare shared Romance roots side-by-side, hear both pronunciations back-to-back, and
              spot deceptive false friends before they trip you up.
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            role="group"
            aria-label="Cognates mode"
            className="inline-flex self-start rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1"
          >
            <button
              type="button"
              onClick={() => setMode('browse')}
              aria-pressed={mode === 'browse'}
              className={`min-h-[44px] rounded-lg px-4 text-sm font-medium transition-colors cursor-pointer ${
                mode === 'browse'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Browse ({counts.all})
            </button>
            <button
              type="button"
              onClick={handleStartQuiz}
              aria-pressed={mode === 'quiz'}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-colors cursor-pointer ${
                mode === 'quiz'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              <span>Quick Quiz</span>
            </button>
          </div>
        </div>
      </section>

      {mode === 'browse' ? (
        <>
          {/* Filter Bar */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs sm:p-5 space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              {/* Kind Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter cognates by type"
                className="flex flex-wrap items-center gap-2"
              >
                {(
                  [
                    { id: 'all', label: `All (${counts.all})` },
                    { id: 'true', label: `True Cognates (${counts.true})` },
                    { id: 'false', label: `False Friends (${counts.false})` },
                  ] as const
                ).map((tab) => {
                  const active = kindFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setKindFilter(tab.id)}
                      className={`min-h-[44px] rounded-xl border px-4 text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Search */}
              <div className="relative w-full md:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ES, FR, EN, or note..."
                  aria-label="Search cognates"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* Spelling Pattern Filter Chips */}
            {patternTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)] mr-1">
                  Pattern:
                </span>
                <button
                  type="button"
                  onClick={() => setPatternFilter('all')}
                  aria-pressed={patternFilter === 'all'}
                  className={`min-h-[36px] rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer ${
                    patternFilter === 'all'
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  All patterns
                </button>
                {patternTags.map(({ tag, count }) => {
                  const active = patternFilter === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setPatternFilter(active ? 'all' : tag)}
                      aria-pressed={active}
                      className={`min-h-[36px] rounded-full border px-3 font-mono text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      {tag} ({count})
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Cards Grid */}
          {filteredCognates.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
              <p className="font-serif text-lg font-medium text-[var(--text)]">
                No cognates match your current filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setKindFilter('all');
                  setPatternFilter('all');
                  setSearchQuery('');
                }}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 text-sm font-medium text-[var(--text)] hover:border-[var(--accent-border)] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {filteredCognates.map((pair) => (
                <article
                  key={pair.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-[var(--surface)] p-5 shadow-xs transition-colors ${
                    pair.isFalseFriend
                      ? 'border-amber-500/35 dark:border-amber-400/30'
                      : 'border-[var(--border)]'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Card Top Meta */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--text-muted)]">
                          {pair.patternTag}
                        </span>
                        {pair.isFalseFriend ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            False Friend
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            True Cognate
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePlayBoth(pair)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                        <span>Play Both (ES → FR)</span>
                      </button>
                    </div>

                    {/* Side-by-Side Comparison */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {/* Spanish Column */}
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C2410C] dark:text-[#EA580C]">
                            Español
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakText(pair.es, 'es', voiceVariant.es, slowAudio)
                            }
                            aria-label={`Listen to Spanish word ${pair.es}`}
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium text-[var(--text)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="font-serif text-xl font-semibold text-[var(--text)]">
                          {pair.es}
                        </p>
                        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                          &ldquo;{pair.esExample}&rdquo;
                        </p>

                        <SpeechControls
                          text={pair.es}
                          lang="es"
                          variant={voiceVariant.es}
                          expectedText={pair.es}
                          showMic
                          size="sm"
                        />
                      </div>

                      {/* French Column */}
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                            Français
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakText(pair.fr, 'fr', voiceVariant.fr, slowAudio)
                            }
                            aria-label={`Listen to French word ${pair.fr}`}
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium text-[var(--text)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="font-serif text-xl font-semibold text-[var(--text)]">
                          {pair.fr}
                        </p>
                        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                          &ldquo;{pair.frExample}&rdquo;
                        </p>

                        <SpeechControls
                          text={pair.fr}
                          lang="fr"
                          variant={voiceVariant.fr}
                          expectedText={pair.fr}
                          showMic
                          size="sm"
                        />
                      </div>
                    </div>

                    {/* Meaning / False Friend Callout */}
                    {pair.isFalseFriend ? (
                      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-sm">
                        <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>Meaning Trap ({pair.en})</span>
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                          <div className="rounded-lg bg-[var(--surface)]/80 px-2.5 py-2">
                            <span className="font-mono font-semibold text-[#C2410C] dark:text-[#EA580C]">
                              ES:
                            </span>{' '}
                            <span className="text-[var(--text)]">
                              {pair.esMeaning ?? pair.en}
                            </span>
                          </div>
                          <div className="rounded-lg bg-[var(--surface)]/80 px-2.5 py-2">
                            <span className="font-mono font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                              FR:
                            </span>{' '}
                            <span className="text-[var(--text)]">
                              {pair.frMeaning ?? pair.en}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2.5 text-sm">
                        <ArrowLeftRight className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <span className="text-[var(--text-muted)]">Shared meaning:</span>
                        <span className="font-medium text-[var(--text)]">{pair.en}</span>
                      </div>
                    )}
                  </div>

                  {/* Root Note Footer */}
                  <p className="mt-4 border-t border-[var(--border)] pt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text)]">Root note: </span>
                    {pair.rootNote}
                  </p>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Quick Quiz Mode */
        <section className="mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs sm:p-8 space-y-6">
          {/* Quiz Stats */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-[var(--accent)]" />
              <span className="text-sm font-semibold text-[var(--text)]">
                Quick Quiz (+10 XP per correct answer)
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-[var(--text-muted)]">
              <span>
                Score: <strong className="text-[var(--text)]">{quizStats.correct}</strong>/
                {quizStats.answered}
              </span>
              <span>
                Streak: <strong className="text-[var(--accent)]">{quizStats.streak}</strong>
              </span>
            </div>
          </div>

          {!quizQuestion ? (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">
              No cognate data available for the quiz.
            </p>
          ) : (
            <>
              {/* Prompt */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 font-mono text-xs text-[var(--text-muted)]">
                    {quizQuestion.pair.patternTag}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePlayBoth(quizQuestion.pair)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-xs font-medium text-[var(--text)] hover:border-[var(--accent-border)] cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4 text-[var(--accent)]" />
                    <span>Play Both (ES → FR)</span>
                  </button>
                </div>

                {quizQuestion.kind === 'true-or-false' ? (
                  <>
                    <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                      Are these True Cognates or False Friends?
                    </h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C2410C] dark:text-[#EA580C]">
                          Español
                        </span>
                        <p className="mt-1 font-serif text-2xl font-semibold text-[var(--text)]">
                          {quizQuestion.pair.es}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                          Français
                        </span>
                        <p className="mt-1 font-serif text-2xl font-semibold text-[var(--text)]">
                          {quizQuestion.pair.fr}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
                      {(
                        [
                          {
                            id: 'true',
                            title: 'True Cognate',
                            desc: 'Same or closely aligned meaning',
                          },
                          {
                            id: 'false',
                            title: 'False Friend',
                            desc: 'Similar spelling, different meaning',
                          },
                        ] as const
                      ).map((opt) => {
                        const isSelected = selectedAnswer === opt.id;
                        const isCorrect = quizQuestion.correctAnswer === opt.id;
                        const revealed = selectedAnswer !== null;

                        let style =
                          'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent-border)]';
                        if (revealed) {
                          if (isCorrect) {
                            style =
                              'border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300';
                          } else if (isSelected) {
                            style =
                              'border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300';
                          } else {
                            style = 'border-[var(--border)] bg-[var(--surface-muted)] opacity-60';
                          }
                        }

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={revealed}
                            onClick={() => handleSelectQuizAnswer(opt.id)}
                            className={`min-h-[56px] rounded-xl border p-4 text-left transition-colors cursor-pointer disabled:cursor-default ${style}`}
                          >
                            <div className="font-semibold text-sm">{opt.title}</div>
                            <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                      Which French cognate matches{' '}
                      <span className="text-[var(--accent)]">{quizQuestion.pair.es}</span> (
                      {quizQuestion.pair.en})?
                    </h2>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 pt-2">
                      {quizQuestion.options?.map((option) => {
                        const isSelected = selectedAnswer === option;
                        const isCorrect = quizQuestion.correctAnswer === option;
                        const revealed = selectedAnswer !== null;

                        let style =
                          'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent-border)] text-[var(--text)]';
                        if (revealed) {
                          if (isCorrect) {
                            style =
                              'border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300';
                          } else if (isSelected) {
                            style =
                              'border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300';
                          } else {
                            style = 'border-[var(--border)] bg-[var(--surface-muted)] opacity-60';
                          }
                        }

                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={revealed}
                            onClick={() => handleSelectQuizAnswer(option)}
                            className={`min-h-[48px] rounded-xl border px-4 py-3 text-left font-serif text-lg font-medium transition-colors cursor-pointer disabled:cursor-default ${style}`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Feedback */}
              {selectedAnswer !== null && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    {selectedAnswer === quizQuestion.correctAnswer ? (
                      <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-5 w-5" />
                        <span>Correct! +10 XP</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 font-semibold text-red-600 dark:text-red-400">
                        <XCircle className="h-5 w-5" />
                        <span>Not quite</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="min-h-[44px] rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer"
                    >
                      Next Question
                    </button>
                  </div>

                  {quizQuestion.pair.isFalseFriend ? (
                    <p className="text-xs text-[var(--text)]">
                      <strong>ES:</strong> {quizQuestion.pair.esMeaning ?? quizQuestion.pair.en}{' '}
                      &middot; <strong>FR:</strong>{' '}
                      {quizQuestion.pair.frMeaning ?? quizQuestion.pair.en}
                    </p>
                  ) : (
                    <p className="text-xs text-[var(--text)]">
                      <strong>Meaning:</strong> {quizQuestion.pair.en}
                    </p>
                  )}

                  <p className="text-xs text-[var(--text-muted)]">
                    {quizQuestion.pair.rootNote}
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

export default CognatesView;
