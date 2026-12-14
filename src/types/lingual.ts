export type LanguageCode = 'es' | 'fr';

export type VocabCategory = 'essentials' | 'verbs' | 'food_travel' | 'connectors';

export interface VocabItem {
  id: string;
  category: VocabCategory;
  target: string;
  english: string;
  pos: string;
  example: string;
  exampleTranslation: string;
  notes?: string;
  isCustom?: boolean;
}

export type VerbTense = 'present' | 'past' | 'imperfect' | 'future';

export type VerbGroup = 'regular' | 'irregular';

export interface VerbConjugationForm {
  pronoun: string;
  form: string;
  isVosotros?: boolean;
}

export interface VerbEntry {
  id: string;
  infinitive: string;
  english: string;
  group: VerbGroup;
  pattern: string;
  conjugations: Record<VerbTense, VerbConjugationForm[]>;
}

export interface SentenceExercise {
  id: string;
  english: string;
  target: string;
  tokens: string[];
  distractors: string[];
  grammarNote?: string;
}

export interface ClozeExercise {
  id: string;
  prompt: string;
  answer: string;
  acceptedAnswers?: string[];
  contrastTag: string;
  englishHint: string;
  explanation: string;
}

export interface StoryToken {
  word: string;
  gloss: string;
  base?: string;
}

export interface StorySentence {
  text: string;
  translation: string;
  tokens: StoryToken[];
}

export interface StoryEntry {
  id: string;
  title: string;
  theme: string;
  level: 'A1' | 'A2' | 'B1';
  sentences: StorySentence[];
}

export interface LanguagePack {
  code: LanguageCode;
  name: string;
  nativeName: string;
  accentChars: string[];
  vocab: VocabItem[];
  verbs: VerbEntry[];
  sentences: SentenceExercise[];
  cloze: ClozeExercise[];
  stories?: StoryEntry[];
}

export interface CognatePair {
  id: string;
  es: string;
  fr: string;
  en: string;
  isFalseFriend: boolean;
  patternTag: string;
  rootNote: string;
  esExample: string;
  frExample: string;
  esMeaning?: string;
  frMeaning?: string;
}

export type SM2Rating = 1 | 2 | 3 | 4;

export interface SM2CardState {
  cardId: string;
  easeFactor: number;
  intervalMinutes: number;
  repetitions: number;
  lapses: number;
  nextReview: number;
  lastReviewed: number;
}

export type AIProvider = 'demo' | 'openai' | 'gemini' | 'custom';

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
  model: string;
  customBaseUrl: string;
}

export interface SyncSettings {
  endpoint: string;
  token: string;
  lastSyncedAt: number | null;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  activeLang: LanguageCode;
  voiceVariant: {
    es: 'es-MX' | 'es-ES';
    fr: 'fr-FR' | 'fr-CA';
  };
  includeVosotros: boolean;
  dailyNewCardLimit: number;
  dailyXpGoal: number;
  slowAudio: boolean;
  lenientAccents: boolean;
  flashcardDirection: 'target-to-en' | 'en-to-target' | 'audio-to-en';
  ai: AISettings;
  sync: SyncSettings;
}

export interface LanguageProgress {
  xp: number;
  streak: number;
  lastStudyDate: string | null;
  dailyXpDate: string | null;
  dailyXp: number;
  cards: Record<string, SM2CardState>;
  verbCards: Record<string, SM2CardState>;
  cognateCards: Record<string, SM2CardState>;
  customVocab: VocabItem[];
  activityLog: Record<string, number>;
  newCardsDate: string | null;
  newCardsStudiedToday: number;
  drillsCompleted: number;
  conjugationsCorrect: number;
  aiTurns: number;
}

export interface LingualState {
  version: 1;
  updatedAt: number;
  settings: UserSettings;
  progress: Record<LanguageCode, LanguageProgress>;
}

export type NavTab =
  | 'dashboard'
  | 'flashcards'
  | 'cognates'
  | 'conjugation'
  | 'drills'
  | 'stories'
  | 'roleplay';
