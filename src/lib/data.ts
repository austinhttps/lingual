import cognatesData from '@/data/cognates.json';
import esData from '@/data/es.json';
import frData from '@/data/fr.json';
import type { CognatePair, LanguageCode, LanguagePack } from '@/types/lingual';

const LANGUAGE_PACKS: Record<LanguageCode, LanguagePack> = {
  es: esData as unknown as LanguagePack,
  fr: frData as unknown as LanguagePack,
};

const COGNATES: CognatePair[] = cognatesData as unknown as CognatePair[];

export function getLanguagePack(lang: LanguageCode): LanguagePack {
  return LANGUAGE_PACKS[lang];
}

export function getCognates(): CognatePair[] {
  return COGNATES;
}
