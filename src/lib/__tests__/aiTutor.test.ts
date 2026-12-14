import { describe, expect, it } from 'vitest';
import { buildLearnerWeaknessSummary, sendTutorMessage } from '@/lib/aiTutor';
import { createDefaultProgress, createDefaultSettings } from '@/lib/storage';
import type { LanguagePack } from '@/types/lingual';

const MINI_PACK: LanguagePack = {
  code: 'es',
  name: 'Spanish',
  nativeName: 'Español',
  accentChars: ['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡'],
  vocab: [
    {
      id: 'es-1',
      category: 'essentials',
      target: 'madrugada',
      english: 'early morning',
      pos: 'noun',
      example: 'Salgo de madrugada.',
      exampleTranslation: 'I leave at dawn.',
    },
  ],
  verbs: [],
  sentences: [],
  cloze: [],
  stories: [],
};

describe('aiTutor weakness summary & demo mode', () => {
  it('builds a compact learner weakness summary from vocab, customVocab, and verbCards', () => {
    const progress = createDefaultProgress();
    progress.cards['es-1'] = {
      cardId: 'es-1',
      easeFactor: 2.1,
      intervalMinutes: 1,
      repetitions: 0,
      lapses: 2,
      lastReviewed: 1000,
      nextReview: 2000,
    };
    progress.customVocab.push({
      id: 'custom-1',
      category: 'essentials',
      target: 'la cuenta',
      english: 'the bill',
      pos: 'phrase',
      example: 'La cuenta, por favor.',
      exampleTranslation: 'The bill, please.',
      isCustom: true,
    });
    progress.cards['custom-1'] = {
      cardId: 'custom-1',
      easeFactor: 2.3,
      intervalMinutes: 720,
      repetitions: 1,
      lapses: 1,
      lastReviewed: 1000,
      nextReview: 2000,
    };
    progress.verbCards['ser:present:yo'] = {
      cardId: 'ser:present:yo',
      easeFactor: 2.1,
      intervalMinutes: 1,
      repetitions: 0,
      lapses: 1,
      lastReviewed: 1000,
      nextReview: 2000,
    };

    const summary = buildLearnerWeaknessSummary(MINI_PACK, progress);
    expect(summary.levelLabel).toBe('A1');
    expect(summary.focusWords.map((w) => w.target)).toEqual(['madrugada', 'la cuenta']);
    expect(summary.promptNote.length).toBeLessThanOrEqual(260);
    expect(summary.promptNote).toContain('madrugada');
    expect(summary.promptNote).toContain('ser');
  });

  it('returns scripted demo reply with gentle grammar correction', async () => {
    const settings = createDefaultSettings();
    const res = await sendTutorMessage({
      lang: 'es',
      scenario: 'cafe',
      history: [],
      userMessage: 'yo querer un cafe',
      aiSettings: settings.ai,
    });
    expect(res.source).toBe('scripted-demo');
    expect(res.reply.length).toBeGreaterThan(0);
    expect(res.correction?.corrected).toBe('yo quiero');
  });
});
