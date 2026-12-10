import type { LanguageCode } from '@/types/lingual';

export interface SpeechSequenceItem {
  text: string;
  lang: LanguageCode;
  variant: string;
  slow?: boolean;
}

export interface SpeechRecognitionCallbacks {
  onResult: (transcript: string, score: number) => void;
  onError: (msg: string) => void;
  onEnd?: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly length: number;
  readonly isFinal: boolean;
  item(index: number): SpeechRecognitionAlternativeLike;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  item(index: number): SpeechRecognitionResultLike;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function selectVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguageCode,
  variant: string,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const normalizedVariant = variant.replace('_', '-').toLowerCase();
  const exact = voices.find(
    (v) => v.lang.replace('_', '-').toLowerCase() === normalizedVariant,
  );
  if (exact) return exact;

  const prefix = lang.toLowerCase();
  const langMatch = voices.find((v) =>
    v.lang.replace('_', '-').toLowerCase().startsWith(prefix),
  );
  return langMatch ?? null;
}

function createUtterance(item: SpeechSequenceItem): SpeechSynthesisUtterance {
  const utterance = new SpeechSynthesisUtterance(item.text);
  const fallbackLang = item.lang === 'es' ? 'es-MX' : 'fr-FR';
  utterance.lang = item.variant || fallbackLang;
  utterance.rate = item.slow ? 0.75 : 1.0;

  const voices = window.speechSynthesis.getVoices();
  const voice = selectVoice(voices, item.lang, utterance.lang);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }

  return utterance;
}

export function speakText(
  text: string,
  lang: LanguageCode,
  variant: string,
  slow: boolean = false,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  window.speechSynthesis.cancel();
  const utterance = createUtterance({ text: trimmed, lang, variant, slow });
  window.speechSynthesis.speak(utterance);
}

export function speakSequence(items: SpeechSequenceItem[]): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const validItems = items.filter((item) => item.text.trim().length > 0);
  if (validItems.length === 0) return;

  window.speechSynthesis.cancel();

  let index = 0;
  const speakNext = () => {
    if (index >= validItems.length) return;
    const utterance = createUtterance(validItems[index]);
    index += 1;
    utterance.onend = speakNext;
    utterance.onerror = speakNext;
    window.speechSynthesis.speak(utterance);
  };

  speakNext();
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

function normalizeForComparison(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

export function computePronunciationScore(
  transcript: string,
  expectedText?: string,
): number {
  const normTranscript = normalizeForComparison(transcript);
  if (!normTranscript) return 0;
  if (!expectedText) return 100;

  const normExpected = normalizeForComparison(expectedText);
  if (!normExpected) return 100;
  if (normTranscript === normExpected) return 100;

  const maxLen = Math.max(normTranscript.length, normExpected.length);
  const charDistance = levenshteinDistance(normTranscript, normExpected);
  const charSimilarity = Math.max(0, 1 - charDistance / maxLen);

  const transcriptTokens = new Set(normTranscript.split(' '));
  const expectedTokens = normExpected.split(' ');
  const matchedTokens = expectedTokens.filter((t) => transcriptTokens.has(t)).length;
  const tokenSimilarity =
    expectedTokens.length > 0 ? matchedTokens / expectedTokens.length : charSimilarity;

  const combined = charSimilarity * 0.65 + tokenSimilarity * 0.35;
  return Math.max(0, Math.min(100, Math.round(combined * 100)));
}

export function startSpeechRecognition(
  langTag: string,
  callbacks: SpeechRecognitionCallbacks,
  expectedText?: string,
): () => void {
  const Recognition = getSpeechRecognitionConstructor();
  if (!Recognition) {
    callbacks.onError('Speech recognition is not supported in this browser.');
    callbacks.onEnd?.();
    return () => {};
  }

  const recognition = new Recognition();
  recognition.lang = langTag;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let stopped = false;

  recognition.onresult = (event: SpeechRecognitionEventLike) => {
    if (stopped) return;
    let combinedTranscript = '';
    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (result && result[0]) {
        combinedTranscript += (combinedTranscript ? ' ' : '') + result[0].transcript;
      }
    }
    const clean = combinedTranscript.trim();
    const score = computePronunciationScore(clean, expectedText);
    callbacks.onResult(clean, score);
  };

  recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
    if (stopped) return;
    const message =
      event.error === 'not-allowed'
        ? 'Microphone access was denied.'
        : event.error === 'no-speech'
          ? 'No speech was detected. Try again.'
          : event.message || `Speech recognition error: ${event.error}`;
    callbacks.onError(message);
  };

  recognition.onend = () => {
    if (!stopped) {
      callbacks.onEnd?.();
    }
  };

  try {
    recognition.start();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to start speech recognition.';
    callbacks.onError(msg);
    callbacks.onEnd?.();
  }

  return () => {
    if (stopped) return;
    stopped = true;
    try {
      recognition.stop();
    } catch {
      // Ignore stop errors if already ended
    }
  };
}
