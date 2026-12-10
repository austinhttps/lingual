import { getLocalDateKey } from '@/lib/storage';
import type {
  LanguageProgress,
  SM2CardState,
  SM2Rating,
  VocabCategory,
  VocabItem,
} from '@/types/lingual';

const MIN_EASE_FACTOR = 1.3;
const DEFAULT_EASE_FACTOR = 2.5;
const MASTERED_MIN_INTERVAL_MINUTES = 4320; // 3 days

const BASE_INTERVALS_MINUTES: Record<SM2Rating, number> = {
  1: 1, // Again: 1m
  2: 720, // Hard: 12h
  3: 1440, // Good: 1d
  4: 5760, // Easy: 4d
};

export function rateCard(
  prevState: SM2CardState | undefined,
  cardId: string,
  rating: SM2Rating,
  now: number = Date.now(),
): SM2CardState {
  const prevEase = prevState?.easeFactor ?? DEFAULT_EASE_FACTOR;
  const prevReps = prevState?.repetitions ?? 0;
  const prevLapses = prevState?.lapses ?? 0;
  const prevInterval = prevState?.intervalMinutes ?? 0;

  let easeFactor = prevEase;
  let repetitions = prevReps;
  let lapses = prevLapses;
  let intervalMinutes = BASE_INTERVALS_MINUTES[rating];

  if (rating === 1) {
    repetitions = 0;
    lapses = prevLapses + 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((prevEase - 0.2).toFixed(2)));
    intervalMinutes = BASE_INTERVALS_MINUTES[1];
  } else if (rating === 2) {
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((prevEase - 0.15).toFixed(2)));
    repetitions = prevReps + 1;
    intervalMinutes =
      prevReps === 0
        ? BASE_INTERVALS_MINUTES[2]
        : Math.max(BASE_INTERVALS_MINUTES[2], Math.round(prevInterval * 1.2));
  } else if (rating === 3) {
    easeFactor = Math.max(MIN_EASE_FACTOR, Number(prevEase.toFixed(2)));
    repetitions = prevReps + 1;
    intervalMinutes =
      prevReps === 0
        ? BASE_INTERVALS_MINUTES[3]
        : Math.max(
            BASE_INTERVALS_MINUTES[3],
            Math.round(Math.max(BASE_INTERVALS_MINUTES[3], prevInterval) * easeFactor),
          );
  } else {
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((prevEase + 0.15).toFixed(2)));
    repetitions = prevReps + 1;
    intervalMinutes =
      prevReps === 0
        ? BASE_INTERVALS_MINUTES[4]
        : Math.max(
            BASE_INTERVALS_MINUTES[4],
            Math.round(Math.max(BASE_INTERVALS_MINUTES[3], prevInterval) * easeFactor * 1.3),
          );
  }

  return {
    cardId,
    easeFactor,
    intervalMinutes,
    repetitions,
    lapses,
    lastReviewed: now,
    nextReview: now + intervalMinutes * 60 * 1000,
  };
}

export function previewNextIntervalLabel(
  prevState: SM2CardState | undefined,
  rating: SM2Rating,
): string {
  const next = rateCard(prevState, prevState?.cardId ?? 'preview', rating, 0);
  const mins = next.intervalMinutes;

  if (mins < 60) {
    return `${mins}m`;
  }
  if (mins < 1440) {
    return `${Math.round(mins / 60)}h`;
  }
  if (mins < 43200) {
    return `${Math.round(mins / 1440)}d`;
  }
  if (mins < 525600) {
    return `${Math.round(mins / 43200)}mo`;
  }
  const years = (mins / 525600).toFixed(1).replace(/\.0$/, '');
  return `${years}y`;
}

export function getDueCards(
  vocab: VocabItem[],
  cards: Record<string, SM2CardState>,
  now: number = Date.now(),
): VocabItem[] {
  return vocab
    .filter((item) => {
      const card = cards[item.id];
      return card !== undefined && card.nextReview <= now;
    })
    .sort((a, b) => cards[a.id].nextReview - cards[b.id].nextReview);
}

export function getMasteredCount(cards: Record<string, SM2CardState>): number {
  return Object.values(cards).filter(
    (card) => card.repetitions >= 2 && card.intervalMinutes >= MASTERED_MIN_INTERVAL_MINUTES,
  ).length;
}

export function buildStudyQueue(
  vocab: VocabItem[],
  progress: LanguageProgress,
  dailyNewLimit: number,
  category: VocabCategory | 'all' = 'all',
  now: number = Date.now(),
): { due: VocabItem[]; newCards: VocabItem[]; queue: VocabItem[] } {
  const filtered =
    category === 'all' ? vocab : vocab.filter((item) => item.category === category);

  const due = getDueCards(filtered, progress.cards, now);

  const todayKey = getLocalDateKey(new Date(now));
  const studiedToday =
    progress.newCardsDate === todayKey ? progress.newCardsStudiedToday : 0;
  const remainingNew = Math.max(0, dailyNewLimit - studiedToday);

  const newCards = filtered
    .filter((item) => progress.cards[item.id] === undefined)
    .slice(0, remainingNew);

  return {
    due,
    newCards,
    queue: [...due, ...newCards],
  };
}
