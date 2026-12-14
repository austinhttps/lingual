import { describe, expect, it } from 'vitest';
import {
  buildStudyQueue,
  getDueCards,
  getMasteredCount,
  previewNextIntervalLabel,
  rateCard,
} from '@/lib/sm2';
import { createDefaultProgress } from '@/lib/storage';
import type { VocabItem } from '@/types/lingual';

const SAMPLE_VOCAB: VocabItem[] = [
  {
    id: 'v1',
    category: 'essentials',
    target: 'hola',
    english: 'hello',
    pos: 'interjection',
    example: 'Hola, ¿cómo estás?',
    exampleTranslation: 'Hello, how are you?',
  },
  {
    id: 'v2',
    category: 'verbs',
    target: 'hablar',
    english: 'to speak',
    pos: 'verb',
    example: 'Quiero hablar español.',
    exampleTranslation: 'I want to speak Spanish.',
  },
  {
    id: 'v3',
    category: 'essentials',
    target: 'gracias',
    english: 'thank you',
    pos: 'interjection',
    example: 'Muchas gracias.',
    exampleTranslation: 'Thank you very much.',
  },
];

describe('SM-2 scheduler', () => {
  it('assigns exact base intervals for ratings 1-4 on a new card', () => {
    const now = 1_700_000_000_000;
    const again = rateCard(undefined, 'v1', 1, now);
    expect(again.intervalMinutes).toBe(1);
    expect(again.lapses).toBe(1);
    expect(again.repetitions).toBe(0);
    expect(again.nextReview).toBe(now + 60_000);

    const hard = rateCard(undefined, 'v1', 2, now);
    expect(hard.intervalMinutes).toBe(720);
    expect(hard.repetitions).toBe(1);

    const good = rateCard(undefined, 'v1', 3, now);
    expect(good.intervalMinutes).toBe(1440);
    expect(good.repetitions).toBe(1);

    const easy = rateCard(undefined, 'v1', 4, now);
    expect(easy.intervalMinutes).toBe(5760);
    expect(easy.repetitions).toBe(1);
    expect(easy.easeFactor).toBe(2.65);
  });

  it('scales subsequent intervals and enforces minimum easeFactor of 1.3', () => {
    const now = 1_700_000_000_000;
    let state = rateCard(undefined, 'v1', 3, now);
    state = rateCard(state, 'v1', 3, now + 1000);
    expect(state.repetitions).toBe(2);
    expect(state.intervalMinutes).toBe(3600);

    let lowEase = state;
    for (let i = 0; i < 10; i += 1) {
      lowEase = rateCard(lowEase, 'v1', 1, now + i * 1000);
    }
    expect(lowEase.easeFactor).toBe(1.3);
    expect(lowEase.lapses).toBe(10);
  });

  it('formats interval preview labels cleanly', () => {
    expect(previewNextIntervalLabel(undefined, 1)).toBe('1m');
    expect(previewNextIntervalLabel(undefined, 2)).toBe('12h');
    expect(previewNextIntervalLabel(undefined, 3)).toBe('1d');
    expect(previewNextIntervalLabel(undefined, 4)).toBe('4d');
  });

  it('computes due cards, mastered count, and daily-capped study queue', () => {
    const now = new Date(2026, 11, 14, 12, 0, 0).getTime();
    const progress = createDefaultProgress();
    progress.cards = {
      v1: {
        cardId: 'v1',
        easeFactor: 2.5,
        intervalMinutes: 1440,
        repetitions: 1,
        lapses: 0,
        lastReviewed: now - 2_000_000,
        nextReview: now - 1000, // due
      },
      v2: {
        cardId: 'v2',
        easeFactor: 2.6,
        intervalMinutes: 4320,
        repetitions: 2,
        lapses: 0,
        lastReviewed: now - 1000,
        nextReview: now + 1_000_000, // mastered & future
      },
    };

    expect(getMasteredCount(progress.cards)).toBe(1);
    expect(getDueCards(SAMPLE_VOCAB, progress.cards, now).map((v) => v.id)).toEqual(['v1']);

    const q = buildStudyQueue(SAMPLE_VOCAB, progress, 1, 'all', now);
    expect(q.due.map((v) => v.id)).toEqual(['v1']);
    expect(q.newCards.map((v) => v.id)).toEqual(['v3']);
    expect(q.queue.map((v) => v.id)).toEqual(['v1', 'v3']);
  });
});
