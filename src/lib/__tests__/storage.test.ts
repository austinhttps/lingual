import { describe, expect, it } from 'vitest';
import {
  awardXpToProgress,
  createDefaultProgress,
  createDefaultState,
  exportBackupJson,
  getLocalDateKey,
  validateAndImportBackup,
} from '@/lib/storage';

describe('storage, XP/streaks & backup merge', () => {
  it('increments streak on consecutive days, logs activityLog, and resets after a gap', () => {
    const day1 = new Date(2026, 11, 10, 10, 0, 0);
    const day2 = new Date(2026, 11, 11, 10, 0, 0);
    const day5 = new Date(2026, 11, 14, 10, 0, 0);

    let p = createDefaultProgress();
    p = awardXpToProgress(p, 10, day1);
    expect(p.xp).toBe(10);
    expect(p.streak).toBe(1);
    expect(p.dailyXp).toBe(10);
    expect(p.activityLog[getLocalDateKey(day1)]).toBe(10);

    p = awardXpToProgress(p, 15, day2);
    expect(p.xp).toBe(25);
    expect(p.streak).toBe(2);
    expect(p.dailyXp).toBe(15);
    expect(p.activityLog[getLocalDateKey(day2)]).toBe(15);

    p = awardXpToProgress(p, 10, day5);
    expect(p.streak).toBe(1);
  });

  it('merges cards, verbCards, cognateCards, customVocab, and activityLog cleanly', () => {
    const current = createDefaultState();
    current.progress.es.xp = 40;
    current.progress.es.activityLog['2026-12-10'] = 20;
    current.progress.es.cards['v1'] = {
      cardId: 'v1',
      easeFactor: 2.3,
      intervalMinutes: 720,
      repetitions: 1,
      lapses: 1,
      lastReviewed: 1000,
      nextReview: 2000,
    };

    const incoming = createDefaultState();
    incoming.progress.es.xp = 90;
    incoming.progress.es.activityLog['2026-12-10'] = 50;
    incoming.progress.es.cards['v1'] = {
      cardId: 'v1',
      easeFactor: 2.5,
      intervalMinutes: 1440,
      repetitions: 2,
      lapses: 1,
      lastReviewed: 5000, // newer
      nextReview: 10000,
    };
    incoming.progress.es.verbCards['hablar:present:yo'] = {
      cardId: 'hablar:present:yo',
      easeFactor: 2.5,
      intervalMinutes: 1440,
      repetitions: 1,
      lapses: 0,
      lastReviewed: 5000,
      nextReview: 10000,
    };
    incoming.progress.es.customVocab.push({
      id: 'custom-1',
      category: 'essentials',
      target: 'la cuenta',
      english: 'the bill',
      pos: 'noun',
      example: 'La cuenta, por favor.',
      exampleTranslation: 'The bill, please.',
      isCustom: true,
    });

    const result = validateAndImportBackup(exportBackupJson(incoming), current, 'merge');
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.progress.es.xp).toBe(90);
    expect(result.state.progress.es.cards['v1'].lastReviewed).toBe(5000);
    expect(result.state.progress.es.verbCards['hablar:present:yo']).toBeDefined();
    expect(result.state.progress.es.customVocab).toHaveLength(1);
    expect(result.state.progress.es.activityLog['2026-12-10']).toBe(50);
  });

  it('rejects invalid JSON or unsupported backup version', () => {
    const current = createDefaultState();
    expect(validateAndImportBackup('{bad', current, 'replace').ok).toBe(false);
    expect(validateAndImportBackup('{"version":99}', current, 'replace').ok).toBe(false);
  });
});
