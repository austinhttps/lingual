import type { CognatePair, LanguageCode, LanguagePack } from '@/types/lingual';

const packCache: Partial<Record<LanguageCode, LanguagePack>> = {};
const packInFlight: Partial<Record<LanguageCode, Promise<LanguagePack>>> = {};
let cognatesCache: CognatePair[] | null = null;
let cognatesInFlight: Promise<CognatePair[]> | null = null;

export function createEmptyLanguagePack(lang: LanguageCode): LanguagePack {
  return {
    code: lang,
    name: lang === 'es' ? 'Spanish' : 'French',
    nativeName: lang === 'es' ? 'Español' : 'Français',
    accentChars:
      lang === 'es'
        ? ['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡']
        : ['é', 'è', 'ê', 'à', 'â', 'ç', 'ù', 'û', 'ô', 'î'],
    vocab: [],
    verbs: [],
    sentences: [],
    cloze: [],
    stories: [],
  };
}

export function getCachedLanguagePack(lang: LanguageCode): LanguagePack | null {
  return packCache[lang] ?? null;
}

export async function loadLanguagePack(lang: LanguageCode): Promise<LanguagePack> {
  const cached = packCache[lang];
  if (cached) return cached;

  const existing = packInFlight[lang];
  if (existing) return existing;

  const promise = (
    lang === 'es' ? import('@/data/es.json') : import('@/data/fr.json')
  )
    .then((mod) => {
      const pack = mod.default as unknown as LanguagePack;
      packCache[lang] = pack;
      return pack;
    })
    .finally(() => {
      delete packInFlight[lang];
    });

  packInFlight[lang] = promise;
  return promise;
}

export function getCachedCognates(): CognatePair[] | null {
  return cognatesCache;
}

export async function loadCognates(): Promise<CognatePair[]> {
  if (cognatesCache) return cognatesCache;
  if (cognatesInFlight) return cognatesInFlight;

  cognatesInFlight = import('@/data/cognates.json')
    .then((mod) => {
      const data = mod.default as unknown as CognatePair[];
      cognatesCache = data;
      return data;
    })
    .finally(() => {
      cognatesInFlight = null;
    });

  return cognatesInFlight;
}
