'use client';

import React, { useEffect, useState } from 'react';
import { BookmarkPlus, BookText, Check, Languages, Volume2 } from 'lucide-react';
import { SpeechControls } from '@/components/SpeechControls';
import { useLingual } from '@/context/LingualContext';
import { speakText } from '@/lib/speech';
import type { StoryEntry, StorySentence, StoryToken } from '@/types/lingual';

export function StoriesView() {
  const { pack, state, addCustomVocab, awardXp } = useLingual();
  const stories: StoryEntry[] = pack.stories ?? [];
  const activeVariant = state.settings.voiceVariant[pack.code];

  const [selectedId, setSelectedId] = useState<string>(stories[0]?.id ?? '');
  const [selectedToken, setSelectedToken] = useState<{
    sentenceIdx: number;
    tokenIdx: number;
    token: StoryToken;
    sentence: StorySentence;
  } | null>(null);
  const [revealedTranslations, setRevealedTranslations] = useState<Record<number, boolean>>({});
  const [savedTokens, setSavedTokens] = useState<Record<string, boolean>>({});
  const [finishedStories, setFinishedStories] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedId(stories[0]?.id ?? '');
    setSelectedToken(null);
    setRevealedTranslations({});
  }, [pack.code, stories]);

  const story = stories.find((s) => s.id === selectedId) ?? stories[0] ?? null;

  if (!story) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
        No micro-stories available for {pack.name} yet.
      </div>
    );
  }

  const handleTokenTap = (
    sentenceIdx: number,
    tokenIdx: number,
    token: StoryToken,
    sentence: StorySentence,
  ) => {
    setSelectedToken({ sentenceIdx, tokenIdx, token, sentence });
    const cleanWord = token.base || token.word.replace(/[.,!?;:¡¿"«»]/g, '');
    speakText(cleanWord, pack.code, activeVariant, state.settings.slowAudio);
  };

  const handleSaveToken = () => {
    if (!selectedToken) return;
    const cleanTarget = (
      selectedToken.token.base || selectedToken.token.word.replace(/[.,!?;:¡¿"«»]/g, '')
    ).trim();
    const key = `${story.id}:${cleanTarget.toLowerCase()}`;
    addCustomVocab({
      target: cleanTarget,
      english: selectedToken.token.gloss,
      example: selectedToken.sentence.text,
      exampleTranslation: selectedToken.sentence.translation,
      notes: `From story "${story.title}"`,
    });
    setSavedTokens((prev) => ({ ...prev, [key]: true }));
  };

  const selectedCleanTarget = selectedToken
    ? (
        selectedToken.token.base ||
        selectedToken.token.word.replace(/[.,!?;:¡¿"«»]/g, '')
      ).trim()
    : '';
  const selectedSavedKey = selectedToken
    ? `${story.id}:${selectedCleanTarget.toLowerCase()}`
    : '';

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
              {pack.name} · Tap-to-Define Reading
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              Micro-Stories
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Tap any word or phrase to hear it, view its gloss, and save it to your SM-2 deck.
            </p>
          </div>
        </div>

        {/* Story selector */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
          {stories.map((item) => {
            const active = item.id === story.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setSelectedToken(null);
                  setRevealedTranslations({});
                }}
                className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface-muted)]/50 hover:border-[var(--accent-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--accent)]">
                    <BookText className="h-3.5 w-3.5" />
                    {item.theme}
                  </span>
                  <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                    {item.level}
                  </span>
                </div>
                <p className="mt-1.5 font-serif text-base font-semibold text-[var(--text)]">
                  {item.title}
                </p>
              </button>
            );
          })}
        </div>
      </header>

      {/* Active Tap-to-Define Gloss Bar */}
      {selectedToken && (
        <div
          role="region"
          aria-live="polite"
          aria-label="Selected word definition"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-5 py-3.5"
        >
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-serif text-xl font-semibold text-[var(--text)]">
                {selectedCleanTarget}
              </span>
              {selectedToken.token.base && (
                <span className="rounded-md border border-[var(--accent-border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                  base: {selectedToken.token.base}
                </span>
              )}
              <span className="text-sm font-medium text-[var(--accent)]">
                — {selectedToken.token.gloss}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                speakText(selectedCleanTarget, pack.code, activeVariant, state.settings.slowAudio)
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent-border)] cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              Listen
            </button>

            {savedTokens[selectedSavedKey] ? (
              <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Check className="h-3.5 w-3.5" />
                Added to SM-2
              </span>
            ) : (
              <button
                type="button"
                onClick={handleSaveToken}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Add to SM-2
              </button>
            )}
          </div>
        </div>
      )}

      {/* Story Sentences */}
      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <h2 className="font-serif text-2xl font-semibold text-[var(--text)]">{story.title}</h2>
          <SpeechControls
            text={story.sentences.map((s) => s.text).join(' ')}
            size="sm"
          />
        </div>

        <div className="space-y-5">
          {story.sentences.map((sentence, sIdx) => {
            const showTrans = Boolean(revealedTranslations[sIdx]);
            return (
              <div
                key={sIdx}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-baseline gap-1.5 font-serif text-lg leading-relaxed sm:text-xl">
                  {sentence.tokens.map((token, tIdx) => {
                    const isSelected =
                      selectedToken?.sentenceIdx === sIdx &&
                      selectedToken?.tokenIdx === tIdx;
                    return (
                      <button
                        key={tIdx}
                        type="button"
                        onClick={() => handleTokenTap(sIdx, tIdx, token, sentence)}
                        className={`rounded-md px-1.5 py-0.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                            : 'hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]'
                        }`}
                      >
                        {token.word}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <SpeechControls text={sentence.text} size="sm" />
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedTranslations((prev) => ({
                        ...prev,
                        [sIdx]: !prev[sIdx],
                      }))
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <Languages className="h-3.5 w-3.5" />
                    <span>{showTrans ? 'Hide English' : 'Translate'}</span>
                  </button>
                </div>

                {showTrans && (
                  <p className="rounded-lg bg-[var(--surface)] px-3 py-2 text-sm italic text-[var(--text-muted)]">
                    {sentence.translation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end border-t border-[var(--border)] pt-4">
          {finishedStories[story.id] ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              Story Completed (+15 XP)
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                awardXp(15);
                setFinishedStories((prev) => ({ ...prev, [story.id]: true }));
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Check className="h-4 w-4" />
              Finish Reading (+15 XP)
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
