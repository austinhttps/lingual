'use client';

import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookText,
  Clock,
  Flame,
  GitCompare,
  Languages,
  Layers,
  MessageSquare,
  Play,
  Puzzle,
  Sparkles,
  Target,
} from 'lucide-react';
import { useLingual } from '@/context/LingualContext';
import { getDueCards, getMasteredCount } from '@/lib/sm2';
import { getLocalDateKey } from '@/lib/storage';
import type { NavTab } from '@/types/lingual';

export interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  onStartDailyMix?: () => void;
}

interface ModuleShortcut {
  tab: NavTab;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MODULE_CARDS: ModuleShortcut[] = [
  {
    tab: 'cognates',
    title: 'Cognate Bridge',
    subtitle: 'Pattern Recognition',
    description: 'Spot shared Spanish, French, and English roots while avoiding false friends.',
    icon: GitCompare,
  },
  {
    tab: 'conjugation',
    title: 'Conjugation Lab',
    subtitle: 'Verb Mastery',
    description: 'Drill regular and irregular tenses with accent-aware typing and instant feedback.',
    icon: Languages,
  },
  {
    tab: 'drills',
    title: 'Sentence & Cloze Drills',
    subtitle: 'Active Recall',
    description: 'Build natural sentences from tokens and master tricky grammar contrasts.',
    icon: Puzzle,
  },
  {
    tab: 'stories',
    title: 'Micro-Stories',
    subtitle: 'Tap-to-Define',
    description: 'Read short graded stories, tap any word for audio & gloss, and save to SM-2.',
    icon: BookText,
  },
  {
    tab: 'roleplay',
    title: 'AI Roleplay Studio',
    subtitle: 'Conversation',
    description: 'Practice real-world scenarios with gentle inline corrections and voice playback.',
    icon: MessageSquare,
  },
];

export function DashboardView({ onNavigate, onStartDailyMix }: DashboardViewProps) {
  const { state, pack, allVocab } = useLingual();
  const progress = state.progress[state.settings.activeLang];
  const settings = state.settings;

  const masteredCount = getMasteredCount(progress.cards);
  const dueCount = getDueCards(allVocab, progress.cards).length;
  const dailyXpGoal = Math.max(1, settings.dailyXpGoal || 50);
  const dailyXpPercent = Math.min(100, Math.round((progress.dailyXp / dailyXpGoal) * 100));
  const goalReached = progress.dailyXp >= dailyXpGoal;

  const topWeakWords = useMemo(() => {
    const byId = new Map(allVocab.map((v) => [v.id, v]));
    return Object.values(progress.cards)
      .filter((c) => byId.has(c.cardId) && (c.lapses > 0 || c.easeFactor < 2.5))
      .sort((a, b) => b.lapses - a.lapses || a.easeFactor - b.easeFactor)
      .slice(0, 5)
      .map((c) => ({
        card: c,
        vocab: byId.get(c.cardId)!,
      }));
  }, [allVocab, progress.cards]);

  const heatmapDays = useMemo(() => {
    const days: Array<{ key: string; xp: number }> = [];
    const today = new Date();
    for (let i = 89; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = getLocalDateKey(d);
      days.push({ key, xp: progress.activityLog[key] ?? 0 });
    }
    return days;
  }, [progress.activityLog]);

  const stats = [
    {
      label: 'Daily Streak',
      value: `${progress.streak} ${progress.streak === 1 ? 'day' : 'days'}`,
      hint: progress.streak > 0 ? 'Keep the momentum alive' : 'Complete a session today',
      icon: Flame,
    },
    {
      label: 'Total XP',
      value: progress.xp.toLocaleString(),
      hint: `${progress.dailyXp} XP earned today`,
      icon: Sparkles,
    },
    {
      label: 'Words Mastered',
      value: `${masteredCount}`,
      hint: `of ${pack.vocab.length} core words`,
      icon: Award,
    },
    {
      label: 'Due Reviews',
      value: `${dueCount}`,
      hint: dueCount > 0 ? 'Ready for spaced repetition' : 'All reviews caught up',
      icon: Clock,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Hero Greeting */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1">
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
                {pack.code.toUpperCase()} Studio
              </span>
              <span className="text-xs text-[var(--text-muted)]">·</span>
              <span className="text-xs font-medium text-[var(--text)]">
                {pack.name} ({pack.nativeName})
              </span>
            </div>

            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
              Your {pack.name} Desk
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              Focused daily practice in <span className="font-medium text-[var(--text)]">{pack.nativeName}</span>.
              Review due spaced-repetition cards, sharpen verb patterns, and build active recall at your own pace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onStartDailyMix && (
              <button
                type="button"
                onClick={onStartDailyMix}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-sm font-semibold text-[var(--accent)] transition-opacity hover:opacity-90 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>5-Min Daily Mix</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('flashcards')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2.5 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-contrast)] shadow-xs transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Layers className="h-4 w-4" />
              <span>Start Today&apos;s Study Queue</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Daily XP Goal Progress Bar */}
        <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[var(--accent)]" />
              <span className="text-sm font-semibold text-[var(--text)]">Daily XP Goal</span>
              {goalReached && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Goal Reached
                </span>
              )}
            </div>
            <span className="font-mono text-xs font-medium text-[var(--text-muted)] sm:text-sm">
              <strong className="text-[var(--text)]">{progress.dailyXp}</strong> / {dailyXpGoal} XP ({dailyXpPercent}%)
            </span>
          </div>

          <div
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--border)]"
            role="progressbar"
            aria-valuenow={progress.dailyXp}
            aria-valuemin={0}
            aria-valuemax={dailyXpGoal}
            aria-label="Daily XP Goal progress"
          >
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${dailyXpPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* 4 Stat Cards */}
      <section aria-label="Study statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {stat.label}
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3">
                <p className="font-mono text-2xl font-bold tracking-tight text-[var(--text)]">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{stat.hint}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Quick-Jump Module Cards */}
      <section aria-label="Practice modules" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-xl font-semibold tracking-tight text-[var(--text)]">
            Studio Modules
          </h2>
          <span className="font-mono text-xs text-[var(--text-muted)]">
            {MODULE_CARDS.length} focused workspaces
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {MODULE_CARDS.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.tab}
                type="button"
                onClick={() => onNavigate(mod.tab)}
                className="group flex min-h-[44px] flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-left shadow-xs transition-all hover:border-[var(--accent-border)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--accent)] transition-colors group-hover:border-[var(--accent-border)] group-hover:bg-[var(--accent-soft)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                        {mod.subtitle}
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-[var(--text)]">
                        {mod.title}
                      </h3>
                    </div>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                  {mod.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Study Heatmap & Top Weak Words */}
      <section aria-label="Activity insights" className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[var(--text)]">
              90-Day Study Activity
            </h2>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              Last 90 days
            </span>
          </div>
          <div className="grid grid-cols-15 gap-1.5" role="img" aria-label="90-day XP activity heatmap">
            {heatmapDays.map((day) => {
              const intensity =
                day.xp === 0
                  ? 'bg-[var(--surface-muted)]'
                  : day.xp < 20
                    ? 'bg-[var(--accent)]/30'
                    : day.xp < 50
                      ? 'bg-[var(--accent)]/65'
                      : 'bg-[var(--accent)]';
              return (
                <div
                  key={day.key}
                  title={`${day.key}: ${day.xp} XP`}
                  className={`h-3.5 w-full rounded-[3px] ${intensity}`}
                />
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[var(--text)]">
              Top 5 Words to Review
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('flashcards')}
              className="font-mono text-xs text-[var(--accent)] hover:underline cursor-pointer"
            >
              Practice →
            </button>
          </div>
          {topWeakWords.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              No struggling words flagged yet. Rate cards in Flashcards to surface weak spots here.
            </p>
          ) : (
            <ul className="space-y-2">
              {topWeakWords.map(({ vocab, card }) => (
                <li
                  key={vocab.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3 py-2 text-sm"
                >
                  <div>
                    <span className="font-medium text-[var(--text)]">{vocab.target}</span>
                    <span className="ml-2 text-xs text-[var(--text-muted)]">
                      — {vocab.english}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {card.lapses} {card.lapses === 1 ? 'lapse' : 'lapses'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
