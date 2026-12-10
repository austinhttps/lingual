'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createEmptyLanguagePack,
  getCachedCognates,
  getCachedLanguagePack,
  loadCognates,
  loadLanguagePack,
} from '@/lib/data';
import { rateCard } from '@/lib/sm2';
import {
  awardXpToProgress,
  createDefaultProgress,
  createDefaultState,
  exportBackupJson,
  getLocalDateKey,
  loadState,
  saveState,
  validateAndImportBackup,
} from '@/lib/storage';
import type {
  CognatePair,
  LanguageCode,
  LanguagePack,
  LingualState,
  SM2Rating,
  UserSettings,
} from '@/types/lingual';

export interface AwardXpExtras {
  drillsCompleted?: number;
  conjugationsCorrect?: number;
  aiTurns?: number;
}

export interface LingualContextValue {
  state: LingualState;
  hydrated: boolean;
  pack: LanguagePack;
  packLoading: boolean;
  cognates: CognatePair[];
  cognatesLoading: boolean;
  setLanguage: (lang: LanguageCode) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  recordFlashcardRating: (cardId: string, rating: SM2Rating) => void;
  awardXp: (amount: number, extras?: AwardXpExtras) => void;
  importBackup: (
    rawJson: string,
    mode: 'replace' | 'merge',
  ) => { ok: true; state: LingualState } | { ok: false; error: string };
  exportBackup: () => string;
  resetProgress: (lang?: LanguageCode) => void;
}

const LingualContext = createContext<LingualContextValue | null>(null);

const XP_BY_RATING: Record<SM2Rating, number> = {
  1: 2,
  2: 5,
  3: 8,
  4: 10,
};

export function LingualProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LingualState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [pack, setPack] = useState<LanguagePack>(() => createEmptyLanguagePack('es'));
  const [packLoading, setPackLoading] = useState(true);
  const [cognates, setCognates] = useState<CognatePair[]>(() => getCachedCognates() ?? []);
  const [cognatesLoading, setCognatesLoading] = useState(() => getCachedCognates() === null);

  useEffect(() => {
    const loaded = loadState();
    setState(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const lang = state.settings.activeLang;
    const cached = getCachedLanguagePack(lang);
    if (cached) {
      setPack(cached);
      setPackLoading(false);
      return;
    }

    let cancelled = false;
    setPackLoading(true);
    void loadLanguagePack(lang).then((loadedPack) => {
      if (!cancelled) {
        setPack(loadedPack);
        setPackLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hydrated, state.settings.activeLang]);

  useEffect(() => {
    if (!hydrated) return;
    const cached = getCachedCognates();
    if (cached) {
      setCognates(cached);
      setCognatesLoading(false);
      return;
    }

    let cancelled = false;
    void loadCognates().then((loadedCognates) => {
      if (!cancelled) {
        setCognates(loadedCognates);
        setCognatesLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveState(state);
  }, [state, hydrated]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const { theme, activeLang } = state.settings;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.dataset.lang = activeLang;
  }, [state.settings.theme, state.settings.activeLang]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      settings: {
        ...prev.settings,
        activeLang: lang,
      },
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      settings: {
        ...prev.settings,
        ...patch,
        voiceVariant: patch.voiceVariant
          ? { ...prev.settings.voiceVariant, ...patch.voiceVariant }
          : prev.settings.voiceVariant,
        ai: patch.ai ? { ...prev.settings.ai, ...patch.ai } : prev.settings.ai,
      },
    }));
  }, []);

  const recordFlashcardRating = useCallback((cardId: string, rating: SM2Rating) => {
    setState((prev) => {
      const lang = prev.settings.activeLang;
      const currentProgress = prev.progress[lang];
      const prevCard = currentProgress.cards[cardId];
      const nextCard = rateCard(prevCard, cardId, rating);
      const todayKey = getLocalDateKey();

      const isNewCard = prevCard === undefined;
      const prevNewToday =
        currentProgress.newCardsDate === todayKey ? currentProgress.newCardsStudiedToday : 0;

      const withXp = awardXpToProgress(currentProgress, XP_BY_RATING[rating]);

      return {
        ...prev,
        updatedAt: Date.now(),
        progress: {
          ...prev.progress,
          [lang]: {
            ...withXp,
            cards: {
              ...withXp.cards,
              [cardId]: nextCard,
            },
            newCardsDate: todayKey,
            newCardsStudiedToday: isNewCard ? prevNewToday + 1 : prevNewToday,
          },
        },
      };
    });
  }, []);

  const awardXp = useCallback((amount: number, extras?: AwardXpExtras) => {
    setState((prev) => {
      const lang = prev.settings.activeLang;
      const currentProgress = prev.progress[lang];
      const withXp = awardXpToProgress(currentProgress, amount);

      return {
        ...prev,
        updatedAt: Date.now(),
        progress: {
          ...prev.progress,
          [lang]: {
            ...withXp,
            drillsCompleted:
              withXp.drillsCompleted + (extras?.drillsCompleted ?? 0),
            conjugationsCorrect:
              withXp.conjugationsCorrect + (extras?.conjugationsCorrect ?? 0),
            aiTurns: withXp.aiTurns + (extras?.aiTurns ?? 0),
          },
        },
      };
    });
  }, []);

  const importBackup = useCallback(
    (rawJson: string, mode: 'replace' | 'merge') => {
      const result = validateAndImportBackup(rawJson, state, mode);
      if (result.ok) {
        setState(result.state);
      }
      return result;
    },
    [state],
  );

  const exportBackup = useCallback(() => {
    return exportBackupJson(state);
  }, [state]);

  const resetProgress = useCallback((lang?: LanguageCode) => {
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      progress: lang
        ? {
            ...prev.progress,
            [lang]: createDefaultProgress(),
          }
        : {
            es: createDefaultProgress(),
            fr: createDefaultProgress(),
          },
    }));
  }, []);

  const value = useMemo<LingualContextValue>(
    () => ({
      state,
      hydrated,
      pack,
      packLoading,
      cognates,
      cognatesLoading,
      setLanguage,
      updateSettings,
      recordFlashcardRating,
      awardXp,
      importBackup,
      exportBackup,
      resetProgress,
    }),
    [
      state,
      hydrated,
      pack,
      packLoading,
      cognates,
      cognatesLoading,
      setLanguage,
      updateSettings,
      recordFlashcardRating,
      awardXp,
      importBackup,
      exportBackup,
      resetProgress,
    ],
  );

  return <LingualContext.Provider value={value}>{children}</LingualContext.Provider>;
}

export function useLingual(): LingualContextValue {
  const ctx = useContext(LingualContext);
  if (!ctx) {
    throw new Error('useLingual must be used within a LingualProvider');
  }
  return ctx;
}
