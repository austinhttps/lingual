import type {
  LanguageCode,
  LanguageProgress,
  LingualState,
  SM2CardState,
  UserSettings,
  VocabCategory,
  VocabItem,
} from '@/types/lingual';

export const STORAGE_KEY = 'lingual_state_v1';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKeyToUtcMs(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

export function createDefaultProgress(): LanguageProgress {
  return {
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    dailyXpDate: null,
    dailyXp: 0,
    cards: {},
    verbCards: {},
    cognateCards: {},
    customVocab: [],
    activityLog: {},
    newCardsDate: null,
    newCardsStudiedToday: 0,
    drillsCompleted: 0,
    conjugationsCorrect: 0,
    aiTurns: 0,
  };
}

export function createDefaultSettings(): UserSettings {
  return {
    theme: 'light',
    activeLang: 'es',
    voiceVariant: {
      es: 'es-MX',
      fr: 'fr-FR',
    },
    includeVosotros: false,
    dailyNewCardLimit: 20,
    dailyXpGoal: 50,
    slowAudio: false,
    lenientAccents: true,
    flashcardDirection: 'target-to-en',
    ai: {
      provider: 'demo',
      apiKey: '',
      model: '',
      customBaseUrl: '',
    },
    sync: {
      endpoint: '',
      token: '',
      lastSyncedAt: null,
    },
  };
}

export function createDefaultState(): LingualState {
  return {
    version: 1,
    updatedAt: Date.now(),
    settings: createDefaultSettings(),
    progress: {
      es: createDefaultProgress(),
      fr: createDefaultProgress(),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeSettings(raw: unknown): UserSettings {
  const defaults = createDefaultSettings();
  if (!isRecord(raw)) return defaults;

  const rawVoice = isRecord(raw.voiceVariant) ? raw.voiceVariant : {};
  const rawAi = isRecord(raw.ai) ? raw.ai : {};
  const rawSync = isRecord(raw.sync) ? raw.sync : {};

  return {
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    activeLang: raw.activeLang === 'fr' ? 'fr' : 'es',
    voiceVariant: {
      es: rawVoice.es === 'es-ES' ? 'es-ES' : 'es-MX',
      fr: rawVoice.fr === 'fr-CA' ? 'fr-CA' : 'fr-FR',
    },
    includeVosotros: Boolean(raw.includeVosotros),
    dailyNewCardLimit:
      typeof raw.dailyNewCardLimit === 'number' && Number.isFinite(raw.dailyNewCardLimit)
        ? Math.max(1, Math.round(raw.dailyNewCardLimit))
        : defaults.dailyNewCardLimit,
    dailyXpGoal:
      typeof raw.dailyXpGoal === 'number' && Number.isFinite(raw.dailyXpGoal)
        ? Math.max(5, Math.round(raw.dailyXpGoal))
        : defaults.dailyXpGoal,
    slowAudio: Boolean(raw.slowAudio),
    lenientAccents: raw.lenientAccents === undefined ? defaults.lenientAccents : Boolean(raw.lenientAccents),
    flashcardDirection:
      raw.flashcardDirection === 'en-to-target'
        ? 'en-to-target'
        : raw.flashcardDirection === 'audio-to-en'
          ? 'audio-to-en'
          : 'target-to-en',
    ai: {
      provider:
        rawAi.provider === 'openai' ||
        rawAi.provider === 'gemini' ||
        rawAi.provider === 'custom'
          ? rawAi.provider
          : 'demo',
      apiKey: typeof rawAi.apiKey === 'string' ? rawAi.apiKey : '',
      model: typeof rawAi.model === 'string' ? rawAi.model : '',
      customBaseUrl: typeof rawAi.customBaseUrl === 'string' ? rawAi.customBaseUrl : '',
    },
    sync: {
      endpoint: typeof rawSync.endpoint === 'string' ? rawSync.endpoint : '',
      token: typeof rawSync.token === 'string' ? rawSync.token : '',
      lastSyncedAt:
        typeof rawSync.lastSyncedAt === 'number' && Number.isFinite(rawSync.lastSyncedAt)
          ? rawSync.lastSyncedAt
          : null,
    },
  };
}

function normalizeCards(raw: unknown): Record<string, SM2CardState> {
  if (!isRecord(raw)) return {};
  const result: Record<string, SM2CardState> = {};

  for (const [key, val] of Object.entries(raw)) {
    if (!isRecord(val)) continue;
    if (
      typeof val.easeFactor === 'number' &&
      typeof val.intervalMinutes === 'number' &&
      typeof val.repetitions === 'number' &&
      typeof val.nextReview === 'number' &&
      typeof val.lastReviewed === 'number'
    ) {
      result[key] = {
        cardId: typeof val.cardId === 'string' ? val.cardId : key,
        easeFactor: Math.max(1.3, val.easeFactor),
        intervalMinutes: Math.max(1, val.intervalMinutes),
        repetitions: Math.max(0, Math.floor(val.repetitions)),
        lapses: typeof val.lapses === 'number' ? Math.max(0, Math.floor(val.lapses)) : 0,
        nextReview: val.nextReview,
        lastReviewed: val.lastReviewed,
      };
    }
  }

  return result;
}

const VALID_CATEGORIES = new Set<VocabCategory>([
  'essentials',
  'verbs',
  'food_travel',
  'connectors',
]);

function normalizeCustomVocab(raw: unknown): VocabItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: VocabItem[] = [];

  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    if (
      typeof entry.id !== 'string' ||
      !entry.id.trim() ||
      typeof entry.target !== 'string' ||
      !entry.target.trim() ||
      typeof entry.english !== 'string' ||
      !entry.english.trim()
    ) {
      continue;
    }
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    const category =
      typeof entry.category === 'string' && VALID_CATEGORIES.has(entry.category as VocabCategory)
        ? (entry.category as VocabCategory)
        : 'essentials';

    items.push({
      id: entry.id,
      category,
      target: entry.target.trim(),
      english: entry.english.trim(),
      pos: typeof entry.pos === 'string' && entry.pos.trim() ? entry.pos.trim() : 'phrase',
      example: typeof entry.example === 'string' ? entry.example.trim() : entry.target.trim(),
      exampleTranslation:
        typeof entry.exampleTranslation === 'string'
          ? entry.exampleTranslation.trim()
          : entry.english.trim(),
      notes: typeof entry.notes === 'string' && entry.notes.trim() ? entry.notes.trim() : undefined,
      isCustom: true,
    });
  }

  return items;
}

function normalizeActivityLog(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) return {};
  const log: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key) && typeof val === 'number' && Number.isFinite(val) && val > 0) {
      log[key] = Math.round(val);
    }
  }
  return log;
}

function normalizeProgress(raw: unknown): LanguageProgress {
  const defaults = createDefaultProgress();
  if (!isRecord(raw)) return defaults;

  return {
    xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : 0,
    streak:
      typeof raw.streak === 'number' && Number.isFinite(raw.streak)
        ? Math.max(0, Math.floor(raw.streak))
        : 0,
    lastStudyDate: typeof raw.lastStudyDate === 'string' ? raw.lastStudyDate : null,
    dailyXpDate: typeof raw.dailyXpDate === 'string' ? raw.dailyXpDate : null,
    dailyXp:
      typeof raw.dailyXp === 'number' && Number.isFinite(raw.dailyXp)
        ? Math.max(0, raw.dailyXp)
        : 0,
    cards: normalizeCards(raw.cards),
    verbCards: normalizeCards(raw.verbCards),
    cognateCards: normalizeCards(raw.cognateCards),
    customVocab: normalizeCustomVocab(raw.customVocab),
    activityLog: normalizeActivityLog(raw.activityLog),
    newCardsDate: typeof raw.newCardsDate === 'string' ? raw.newCardsDate : null,
    newCardsStudiedToday:
      typeof raw.newCardsStudiedToday === 'number' && Number.isFinite(raw.newCardsStudiedToday)
        ? Math.max(0, Math.floor(raw.newCardsStudiedToday))
        : 0,
    drillsCompleted:
      typeof raw.drillsCompleted === 'number' && Number.isFinite(raw.drillsCompleted)
        ? Math.max(0, Math.floor(raw.drillsCompleted))
        : 0,
    conjugationsCorrect:
      typeof raw.conjugationsCorrect === 'number' && Number.isFinite(raw.conjugationsCorrect)
        ? Math.max(0, Math.floor(raw.conjugationsCorrect))
        : 0,
    aiTurns:
      typeof raw.aiTurns === 'number' && Number.isFinite(raw.aiTurns)
        ? Math.max(0, Math.floor(raw.aiTurns))
        : 0,
  };
}

export function loadState(): LingualState {
  if (typeof window === 'undefined') {
    return createDefaultState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1) {
      return createDefaultState();
    }
    const rawProgress = isRecord(parsed.progress) ? parsed.progress : {};
    return {
      version: 1,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
      settings: normalizeSettings(parsed.settings),
      progress: {
        es: normalizeProgress(rawProgress.es),
        fr: normalizeProgress(rawProgress.fr),
      },
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: LingualState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function awardXpToProgress(
  progress: LanguageProgress,
  amount: number,
  now: Date = new Date(),
): LanguageProgress {
  const safeAmount = Math.max(0, Math.round(amount));
  const todayKey = getLocalDateKey(now);

  const dailyXp =
    progress.dailyXpDate === todayKey ? progress.dailyXp + safeAmount : safeAmount;

  let nextStreak = progress.streak;
  let nextLastStudyDate = progress.lastStudyDate;

  if (safeAmount > 0) {
    if (!progress.lastStudyDate) {
      nextStreak = 1;
    } else if (progress.lastStudyDate === todayKey) {
      nextStreak = Math.max(1, progress.streak);
    } else {
      const lastMs = parseDateKeyToUtcMs(progress.lastStudyDate);
      const todayMs = parseDateKeyToUtcMs(todayKey);
      if (lastMs !== null && todayMs !== null) {
        const dayDiff = Math.round((todayMs - lastMs) / 86_400_000);
        nextStreak = dayDiff === 1 ? progress.streak + 1 : 1;
      } else {
        nextStreak = 1;
      }
    }
    nextLastStudyDate = todayKey;
  }

  const nextActivityLog = { ...progress.activityLog };
  if (safeAmount > 0) {
    nextActivityLog[todayKey] = (nextActivityLog[todayKey] ?? 0) + safeAmount;
  }

  return {
    ...progress,
    xp: progress.xp + safeAmount,
    streak: nextStreak,
    lastStudyDate: nextLastStudyDate,
    dailyXpDate: todayKey,
    dailyXp,
    activityLog: nextActivityLog,
  };
}

export function exportBackupJson(state: LingualState): string {
  return JSON.stringify(state, null, 2);
}

function mergeDateMetric(
  dateA: string | null,
  valA: number,
  dateB: string | null,
  valB: number,
): { date: string | null; value: number } {
  if (dateA && dateB) {
    if (dateA === dateB) {
      return { date: dateA, value: Math.max(valA, valB) };
    }
    return dateA > dateB ? { date: dateA, value: valA } : { date: dateB, value: valB };
  }
  if (dateA) return { date: dateA, value: valA };
  if (dateB) return { date: dateB, value: valB };
  return { date: null, value: Math.max(valA, valB) };
}

function mergeCardMaps(
  current: Record<string, SM2CardState>,
  incoming: Record<string, SM2CardState>,
): Record<string, SM2CardState> {
  const merged: Record<string, SM2CardState> = { ...current };
  for (const [cardId, incomingCard] of Object.entries(incoming)) {
    const existing = merged[cardId];
    if (!existing || incomingCard.lastReviewed > existing.lastReviewed) {
      merged[cardId] = incomingCard;
    }
  }
  return merged;
}

function mergeLanguageProgress(
  current: LanguageProgress,
  incoming: LanguageProgress,
): LanguageProgress {
  const mergedCards = mergeCardMaps(current.cards, incoming.cards);
  const mergedVerbCards = mergeCardMaps(current.verbCards, incoming.verbCards);
  const mergedCognateCards = mergeCardMaps(current.cognateCards, incoming.cognateCards);

  const customMap = new Map<string, VocabItem>();
  for (const item of current.customVocab) customMap.set(item.id, item);
  for (const item of incoming.customVocab) customMap.set(item.id, item);

  const mergedActivityLog: Record<string, number> = { ...current.activityLog };
  for (const [day, xp] of Object.entries(incoming.activityLog)) {
    mergedActivityLog[day] = Math.max(mergedActivityLog[day] ?? 0, xp);
  }

  const dailyXpMerged = mergeDateMetric(
    current.dailyXpDate,
    current.dailyXp,
    incoming.dailyXpDate,
    incoming.dailyXp,
  );
  const newCardsMerged = mergeDateMetric(
    current.newCardsDate,
    current.newCardsStudiedToday,
    incoming.newCardsDate,
    incoming.newCardsStudiedToday,
  );

  let lastStudyDate: string | null = current.lastStudyDate;
  if (incoming.lastStudyDate && (!lastStudyDate || incoming.lastStudyDate > lastStudyDate)) {
    lastStudyDate = incoming.lastStudyDate;
  }

  return {
    xp: Math.max(current.xp, incoming.xp),
    streak: Math.max(current.streak, incoming.streak),
    lastStudyDate,
    dailyXpDate: dailyXpMerged.date,
    dailyXp: dailyXpMerged.value,
    cards: mergedCards,
    verbCards: mergedVerbCards,
    cognateCards: mergedCognateCards,
    customVocab: Array.from(customMap.values()),
    activityLog: mergedActivityLog,
    newCardsDate: newCardsMerged.date,
    newCardsStudiedToday: newCardsMerged.value,
    drillsCompleted: Math.max(current.drillsCompleted, incoming.drillsCompleted),
    conjugationsCorrect: Math.max(
      current.conjugationsCorrect,
      incoming.conjugationsCorrect,
    ),
    aiTurns: Math.max(current.aiTurns, incoming.aiTurns),
  };
}

export function validateAndImportBackup(
  rawJson: string,
  currentState: LingualState,
  mode: 'replace' | 'merge',
): { ok: true; state: LingualState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON format.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Backup must be a JSON object.' };
  }
  if (parsed.version !== 1) {
    return { ok: false, error: 'Unsupported backup version (expected version 1).' };
  }
  if (!isRecord(parsed.settings)) {
    return { ok: false, error: 'Backup is missing settings.' };
  }
  if (!isRecord(parsed.progress) || !isRecord(parsed.progress.es) || !isRecord(parsed.progress.fr)) {
    return { ok: false, error: 'Backup is missing es/fr progress data.' };
  }

  const importedState: LingualState = {
    version: 1,
    updatedAt:
      typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
        ? parsed.updatedAt
        : Date.now(),
    settings: normalizeSettings(parsed.settings),
    progress: {
      es: normalizeProgress(parsed.progress.es),
      fr: normalizeProgress(parsed.progress.fr),
    },
  };

  if (mode === 'replace') {
    return {
      ok: true,
      state: {
        ...importedState,
        updatedAt: Date.now(),
      },
    };
  }

  const languages: LanguageCode[] = ['es', 'fr'];
  const mergedProgress: Record<LanguageCode, LanguageProgress> = {
    es: mergeLanguageProgress(currentState.progress.es, importedState.progress.es),
    fr: mergeLanguageProgress(currentState.progress.fr, importedState.progress.fr),
  };
  void languages;

  const newestSettings =
    importedState.updatedAt > currentState.updatedAt
      ? importedState.settings
      : currentState.settings;

  return {
    ok: true,
    state: {
      version: 1,
      updatedAt: Math.max(currentState.updatedAt, importedState.updatedAt, Date.now()),
      settings: newestSettings,
      progress: mergedProgress,
    },
  };
}
