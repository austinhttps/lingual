import { getMasteredCount } from '@/lib/sm2';
import type {
  AIProvider,
  AISettings,
  LanguageCode,
  LanguagePack,
  LanguageProgress,
} from '@/types/lingual';

export type RoleplayScenarioId = 'cafe' | 'directions' | 'small_talk';

export interface RoleplayScenario {
  id: RoleplayScenarioId;
  title: string;
  subtitle: string;
  starter: Record<LanguageCode, { reply: string; translation: string }>;
}

export interface TutorCorrection {
  original: string;
  corrected: string;
  explanation: string;
}

export interface TutorResponse {
  reply: string;
  translation: string;
  correction: TutorCorrection | null;
  source?: 'builtin-ai' | 'scripted-demo' | 'cloud';
}

export type BuiltinAIStatus =
  | 'unsupported'
  | 'mobile-skipped'
  | 'unavailable'
  | 'downloadable'
  | 'downloading'
  | 'available';

type LanguageModelAvailability =
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable';

interface LanguageModelDownloadProgressEvent extends Event {
  loaded: number;
}

interface LanguageModelMonitor {
  addEventListener(
    type: 'downloadprogress',
    listener: (event: LanguageModelDownloadProgressEvent) => void,
  ): void;
}

interface LanguageModelSession {
  prompt(
    input: string,
    options?: {
      responseConstraint?: Record<string, unknown>;
      signal?: AbortSignal;
    },
  ): Promise<string>;
  destroy(): void;
  contextUsage?: number;
  contextWindow?: number;
}

interface LanguageModelCreateOptions {
  initialPrompts?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  expectedInputs?: Array<{ type: 'text' | 'image' | 'audio' }>;
  expectedOutputs?: Array<{ type: 'text' }>;
  monitor?: (monitor: LanguageModelMonitor) => void;
}

interface LanguageModelStatic {
  availability(options?: LanguageModelCreateOptions): Promise<LanguageModelAvailability>;
  create(options?: LanguageModelCreateOptions): Promise<LanguageModelSession>;
}

const BUILTIN_AI_IO_OPTIONS = {
  expectedInputs: [{ type: 'text' as const }],
  expectedOutputs: [{ type: 'text' as const }],
};

const TUTOR_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    translation: { type: 'string' },
    correction: {
      type: ['object', 'null'],
      properties: {
        original: { type: 'string' },
        corrected: { type: 'string' },
        explanation: { type: 'string' },
      },
      required: ['original', 'corrected', 'explanation'],
    },
  },
  required: ['reply', 'translation', 'correction'],
};

let activeBuiltinSession: LanguageModelSession | null = null;
let activeBuiltinSessionKey: string | null = null;

function getLanguageModelGlobal(): LanguageModelStatic | null {
  if (typeof self === 'undefined' || !('LanguageModel' in self)) {
    return null;
  }
  const candidate = (self as unknown as { LanguageModel?: LanguageModelStatic }).LanguageModel;
  if (
    !candidate ||
    typeof candidate.availability !== 'function' ||
    typeof candidate.create !== 'function'
  ) {
    return null;
  }
  return candidate;
}

export function isDesktopBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const navWithUAData = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  if (typeof navWithUAData.userAgentData?.mobile === 'boolean') {
    return !navWithUAData.userAgentData.mobile;
  }
  return !/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  );
}

export async function checkBuiltinAIAvailability(): Promise<BuiltinAIStatus> {
  if (!isDesktopBrowser()) {
    return 'mobile-skipped';
  }
  const lm = getLanguageModelGlobal();
  if (!lm) {
    return 'unsupported';
  }
  try {
    const status = await lm.availability(BUILTIN_AI_IO_OPTIONS);
    return status;
  } catch {
    return 'unavailable';
  }
}

export function destroyBuiltinAISession(): void {
  if (activeBuiltinSession) {
    try {
      activeBuiltinSession.destroy();
    } catch {
      // Ignore cleanup errors on already-destroyed sessions
    }
    activeBuiltinSession = null;
    activeBuiltinSessionKey = null;
  }
}

export interface LearnerWeaknessItem {
  target: string;
  english: string;
  lapses: number;
  easeFactor: number;
}

export interface LearnerWeaknessSummary {
  focusWords: LearnerWeaknessItem[];
  reviewedCount: number;
  masteredCount: number;
  levelLabel: 'A1' | 'A2' | 'B1';
  promptNote: string;
}

export function buildLearnerWeaknessSummary(
  pack: LanguagePack,
  progress: LanguageProgress,
): LearnerWeaknessSummary {
  const allVocab = [...pack.vocab, ...progress.customVocab];
  const vocabById = new Map(allVocab.map((item) => [item.id, item]));
  const reviewedEntries = Object.values(progress.cards).filter((card) =>
    vocabById.has(card.cardId),
  );
  const reviewedCount = reviewedEntries.length;
  const masteredCount = getMasteredCount(progress.cards);
  const levelLabel: 'A1' | 'A2' | 'B1' =
    masteredCount < 15 ? 'A1' : masteredCount < 50 ? 'A2' : 'B1';

  const weakCandidates = reviewedEntries
    .filter((card) => card.lapses > 0 || card.easeFactor < 2.5)
    .sort((a, b) => {
      if (b.lapses !== a.lapses) return b.lapses - a.lapses;
      if (a.easeFactor !== b.easeFactor) return a.easeFactor - b.easeFactor;
      return a.intervalMinutes - b.intervalMinutes;
    })
    .slice(0, 6);

  const focusWords: LearnerWeaknessItem[] = [];
  for (const card of weakCandidates) {
    const vocab = vocabById.get(card.cardId);
    if (!vocab) continue;
    focusWords.push({
      target: vocab.target,
      english: vocab.english,
      lapses: card.lapses,
      easeFactor: card.easeFactor,
    });
  }

  const weakVerbs = Object.values(progress.verbCards)
    .filter((card) => card.lapses > 0 || card.easeFactor < 2.4)
    .sort((a, b) => b.lapses - a.lapses || a.easeFactor - b.easeFactor)
    .slice(0, 3)
    .map((card) => card.cardId.split(':')[0])
    .filter(Boolean);

  let promptNote = '';
  if (focusWords.length > 0 || weakVerbs.length > 0) {
    const parts: string[] = [
      `Learner level: ${levelLabel} (${masteredCount} mastered).`,
    ];
    if (focusWords.length > 0) {
      parts.push(`Review words: ${focusWords.map((w) => w.target).join(', ')}.`);
    }
    if (weakVerbs.length > 0) {
      parts.push(`Weak verbs: ${Array.from(new Set(weakVerbs)).join(', ')}.`);
    }
    parts.push('Weave 1-2 into replies & focus corrections on them.');
    promptNote = parts.join(' ');
    if (promptNote.length > 260) {
      promptNote = `${promptNote.slice(0, 257)}...`;
    }
  }

  return {
    focusWords,
    reviewedCount,
    masteredCount,
    levelLabel,
    promptNote,
  };
}

export async function prepareBuiltinAISession(params: {
  lang: LanguageCode;
  scenario: RoleplayScenarioId;
  learnerContext?: string;
  onDownloadProgress?: (loaded: number) => void;
}): Promise<boolean> {
  const { lang, scenario, learnerContext, onDownloadProgress } = params;
  if (!isDesktopBrowser()) return false;
  const lm = getLanguageModelGlobal();
  if (!lm) return false;

  const normalizedContext = learnerContext?.trim() ?? '';
  const key = `${lang}:${scenario}:${normalizedContext}`;
  if (activeBuiltinSession && activeBuiltinSessionKey === key) {
    return true;
  }

  destroyBuiltinAISession();

  try {
    const session = await lm.create({
      ...BUILTIN_AI_IO_OPTIONS,
      initialPrompts: [
        { role: 'system', content: buildSystemPrompt(lang, scenario, normalizedContext) },
      ],
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => {
          if (typeof e.loaded === 'number') {
            onDownloadProgress?.(e.loaded);
          }
        });
      },
    });
    activeBuiltinSession = session;
    activeBuiltinSessionKey = key;
    return true;
  } catch {
    destroyBuiltinAISession();
    return false;
  }
}

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export const ROLEPLAY_SCENARIOS: RoleplayScenario[] = [
  {
    id: 'cafe',
    title: 'Ordering at a café',
    subtitle: 'Order coffee, pastries, and ask for the bill politely.',
    starter: {
      es: {
        reply: '¡Hola! Bienvenido al café. ¿Qué le gustaría tomar hoy?',
        translation: 'Hello! Welcome to the café. What would you like to have today?',
      },
      fr: {
        reply: 'Bonjour ! Bienvenue au café. Qu’est-ce que vous désirez aujourd’hui ?',
        translation: 'Hello! Welcome to the café. What would you like today?',
      },
    },
  },
  {
    id: 'directions',
    title: 'Asking for directions',
    subtitle: 'Navigate streets, landmarks, and public transit.',
    starter: {
      es: {
        reply: '¡Buenos días! Parece que busca algo. ¿A dónde necesita ir?',
        translation: 'Good morning! It looks like you are looking for something. Where do you need to go?',
      },
      fr: {
        reply: 'Bonjour ! Vous avez l’air de chercher votre chemin. Où souhaitez-vous aller ?',
        translation: 'Hello! You look like you are looking for your way. Where would you like to go?',
      },
    },
  },
  {
    id: 'small_talk',
    title: 'Casual small talk',
    subtitle: 'Chat about your day, hobbies, and weekend plans.',
    starter: {
      es: {
        reply: '¡Hola! Qué gusto verte por aquí. ¿Cómo va tu semana?',
        translation: 'Hi! So nice to see you around. How is your week going?',
      },
      fr: {
        reply: 'Salut ! Ça fait plaisir de te voir. Comment se passe ta semaine ?',
        translation: 'Hi! Nice to see you. How is your week going?',
      },
    },
  },
];

export function getProviderLabel(provider: AIProvider): string {
  switch (provider) {
    case 'demo':
      return 'Offline Demo';
    case 'openai':
      return 'OpenAI';
    case 'gemini':
      return 'Gemini';
    case 'custom':
      return 'Custom';
  }
}

interface DemoScriptTurn {
  reply: string;
  translation: string;
}

const DEMO_SCRIPTS: Record<LanguageCode, Record<RoleplayScenarioId, DemoScriptTurn[]>> = {
  es: {
    cafe: [
      {
        reply: '¡Perfecto! ¿Lo quiere caliente o con hielo? También tenemos medialunas recién hechas.',
        translation: 'Perfect! Would you like it hot or iced? We also have freshly baked croissants.',
      },
      {
        reply: 'Excelente elección. ¿Algo más para acompañar, o le traigo la cuenta en un momento?',
        translation: 'Excellent choice. Anything else to go with it, or shall I bring you the bill in a moment?',
      },
      {
        reply: 'Aquí tiene su pedido. Son cuatro euros con cincuenta. ¿Paga con tarjeta o en efectivo?',
        translation: 'Here is your order. That is four euros fifty. Are you paying by card or cash?',
      },
      {
        reply: '¡Muchas gracias! Que disfrute mucho su café y tenga un excelente día.',
        translation: 'Thank you very much! Enjoy your coffee and have an excellent day.',
      },
    ],
    directions: [
      {
        reply: 'Es muy fácil llegar. Siga todo recto por esta calle dos cuadras y gire a la izquierda.',
        translation: 'It is very easy to get there. Go straight down this street for two blocks and turn left.',
      },
      {
        reply: 'Verá una plaza grande con una fuente. La estación está justo enfrente de la farmacia.',
        translation: 'You will see a large square with a fountain. The station is right across from the pharmacy.',
      },
      {
        reply: 'A pie tardará unos cinco minutos. Si prefiere, el autobús número cuatro también pasa por ahí.',
        translation: 'On foot it will take about five minutes. If you prefer, bus number four also goes by there.',
      },
      {
        reply: '¡De nada! Con mucho gusto. ¡Que tenga un buen paseo por la ciudad!',
        translation: 'You are welcome! Glad to help. Have a nice walk around the city!',
      },
    ],
    small_talk: [
      {
        reply: '¡Qué bien! Yo también he estado bastante ocupado, pero hoy por fin tengo tiempo libre.',
        translation: 'That is great! I have also been quite busy, but today I finally have some free time.',
      },
      {
        reply: '¿Tienes planes interesantes para este fin de semana? El clima va a estar muy agradable.',
        translation: 'Do you have interesting plans for this weekend? The weather is going to be very pleasant.',
      },
      {
        reply: '¡Suena genial! A mí me encanta salir a caminar o leer un buen libro en el parque.',
        translation: 'Sounds great! I love going for a walk or reading a good book in the park.',
      },
      {
        reply: 'Me dio mucho gusto platicar contigo. ¡Nos vemos pronto por aquí!',
        translation: 'It was really nice chatting with you. See you around soon!',
      },
    ],
  },
  fr: {
    cafe: [
      {
        reply: 'Très bien ! Vous le préférez allongé ou serré ? Nous avons aussi de bons croissants chauds.',
        translation: 'Very well! Do you prefer it long or strong? We also have warm croissants.',
      },
      {
        reply: 'C’est noté ! Vous souhaitez autre chose avec ça, ou je vous prépare l’addition ?',
        translation: 'Noted! Would you like anything else with that, or shall I prepare the bill?',
      },
      {
        reply: 'Voici votre commande. Ça fait cinq euros vingt. Vous réglez par carte ou en espèces ?',
        translation: 'Here is your order. That comes to five euros twenty. Are you paying by card or cash?',
      },
      {
        reply: 'Merci beaucoup ! Bonne dégustation et passez une excellente journée.',
        translation: 'Thank you very much! Enjoy and have an excellent day.',
      },
    ],
    directions: [
      {
        reply: 'C’est tout près d’ici. Continuez tout droit pendant deux cents mètres, puis tournez à droite.',
        translation: 'It is very close to here. Continue straight ahead for two hundred meters, then turn right.',
      },
      {
        reply: 'Vous allez voir une boulangerie au coin de la rue. Le musée se trouve juste en face.',
        translation: 'You will see a bakery on the corner. The museum is right across the street.',
      },
      {
        reply: 'À pied, ça prend environ cinq minutes. Sinon, la ligne de métro est juste au bout de l’avenue.',
        translation: 'On foot, it takes about five minutes. Otherwise, the metro line is right at the end of the avenue.',
      },
      {
        reply: 'Je vous en prie ! Bonne visite et profitez bien de votre journée.',
        translation: 'You are welcome! Enjoy your visit and have a great day.',
      },
    ],
    small_talk: [
      {
        reply: 'Super ! Moi aussi j’ai eu une semaine chargée, mais je profite enfin d’un peu de calme.',
        translation: 'Great! I also had a busy week, but I am finally enjoying a bit of calm.',
      },
      {
        reply: 'Tu as prévu quelque chose de sympa pour ce week-end ? Il va faire beau apparemment.',
        translation: 'Have you planned something nice for this weekend? Apparently the weather will be lovely.',
      },
      {
        reply: 'C’est une excellente idée ! J’adore me promener ou retrouver des amis autour d’un café.',
        translation: 'That is an excellent idea! I love going for a walk or meeting friends over coffee.',
      },
      {
        reply: 'C’était vraiment chouette de discuter avec toi. À très bientôt !',
        translation: 'It was really nice chatting with you. See you very soon!',
      },
    ],
  },
};

interface DemoCorrectionRule {
  pattern: RegExp;
  corrected: (match: string) => string;
  explanation: string;
}

const DEMO_CORRECTION_RULES: Record<LanguageCode, DemoCorrectionRule[]> = {
  es: [
    {
      pattern: /\byo querer\b/i,
      corrected: () => 'yo quiero',
      explanation: 'Conjugate "querer" in the first-person present tense: "yo quiero".',
    },
    {
      pattern: /\b(donde|dónde) es (el|la|los|las)\b/i,
      corrected: (m) => m.replace(/es/i, 'está').replace(/donde/i, 'dónde'),
      explanation: 'Use "estar" (not "ser") for physical location: "¿Dónde está...?".',
    },
    {
      pattern: /\bgracias para\b/i,
      corrected: () => 'gracias por',
      explanation: 'Use "por" (not "para") after "gracias" to express gratitude for something.',
    },
    {
      pattern: /\b(estoy|soy) bien\b/i,
      corrected: (m) => (/^soy/i.test(m) ? 'estoy bien' : m),
      explanation: 'Use "estar" ("estoy bien") for temporary states and feelings, not "ser".',
    },
    {
      pattern: /\bun cafe\b/i,
      corrected: () => 'un café',
      explanation: 'Remember the acute accent on "café" so the stress falls on the final syllable.',
    },
  ],
  fr: [
    {
      pattern: /\bje veux un\b/i,
      corrected: () => 'je voudrais un',
      explanation: 'In cafés and shops, "je voudrais" (I would like) is much more polite than "je veux".',
    },
    {
      pattern: /\bou est\b/i,
      corrected: () => 'où est',
      explanation: '"où" (where) takes a grave accent to distinguish it from "ou" (or).',
    },
    {
      pattern: /\bje suis bien\b/i,
      corrected: () => 'je vais bien',
      explanation: 'Use the verb "aller" ("je vais bien") rather than "être" to say you are doing well.',
    },
    {
      pattern: /\bun cafe\b/i,
      corrected: () => 'un café',
      explanation: 'Remember the acute accent on "café" (é) to preserve the /e/ sound.',
    },
    {
      pattern: /\btres\b/i,
      corrected: () => 'très',
      explanation: '"très" (very) requires a grave accent on the "è".',
    },
  ],
};

function runDemoTutor(
  lang: LanguageCode,
  scenario: RoleplayScenarioId,
  history: ChatMessageInput[],
  userMessage: string,
): TutorResponse {
  const userTurnCount = history.filter((m) => m.role === 'user').length;
  const turns = DEMO_SCRIPTS[lang][scenario];
  const turn = turns[userTurnCount % turns.length];

  let correction: TutorCorrection | null = null;
  for (const rule of DEMO_CORRECTION_RULES[lang]) {
    const match = userMessage.match(rule.pattern);
    if (match) {
      const original = match[0];
      const fixed = rule.corrected(original);
      if (original.toLowerCase() !== fixed.toLowerCase() || original !== fixed) {
        correction = {
          original,
          corrected: fixed,
          explanation: rule.explanation,
        };
        break;
      }
    }
  }

  return {
    reply: turn.reply,
    translation: turn.translation,
    correction,
  };
}

function buildSystemPrompt(
  lang: LanguageCode,
  scenario: RoleplayScenarioId,
  learnerContext?: string,
): string {
  const langName = lang === 'es' ? 'Spanish' : 'French';
  const scenarioTitle =
    ROLEPLAY_SCENARIOS.find((s) => s.id === scenario)?.title ?? 'Everyday conversation';

  const lines = [
    `You are a friendly, natural ${langName} conversation partner for a language learner.`,
    `Current roleplay scenario: "${scenarioTitle}".`,
    `Keep your ${langName} reply concise (1-3 sentences) at an accessible A2-B1 level and keep the conversation moving naturally.`,
    `If the user's latest message has a grammar, spelling, or phrasing mistake in ${langName}, provide a gentle correction; otherwise set correction to null.`,
  ];
  if (learnerContext && learnerContext.trim()) {
    lines.push(learnerContext.trim());
  }
  lines.push(
    `Respond ONLY with valid JSON matching this exact schema (no markdown, no extra text):`,
    `{"reply":"<your ${langName} reply>","translation":"<natural English translation of your reply>","correction":{"original":"<mistaken phrase>","corrected":"<corrected phrase>","explanation":"<brief 1-sentence English explanation>"} | null}`,
  );
  return lines.join('\n');
}

function parseTutorJson(rawText: string): TutorResponse {
  const trimmed = rawText.trim();
  const candidates: string[] = [trimmed];

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    candidates.push(fenceMatch[1].trim());
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as Partial<TutorResponse>;
      if (typeof parsed.reply === 'string' && parsed.reply.trim().length > 0) {
        const rawCorr = parsed.correction;
        const correction: TutorCorrection | null =
          rawCorr &&
          typeof rawCorr === 'object' &&
          typeof rawCorr.original === 'string' &&
          typeof rawCorr.corrected === 'string' &&
          typeof rawCorr.explanation === 'string'
            ? {
                original: rawCorr.original,
                corrected: rawCorr.corrected,
                explanation: rawCorr.explanation,
              }
            : null;

        return {
          reply: parsed.reply.trim(),
          translation: typeof parsed.translation === 'string' ? parsed.translation.trim() : '',
          correction,
        };
      }
    } catch {
      // Try next candidate
    }
  }

  return {
    reply: trimmed || 'Lo siento, no pude generar una respuesta.',
    translation: '',
    correction: null,
  };
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  history: ChatMessageInput[],
  userMessage: string,
  requireKey: boolean,
): Promise<TutorResponse> {
  if (requireKey && !apiKey) {
    throw new Error('Missing API key. Open Settings to add your API key.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ];

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`API error (${response.status}): ${errText.slice(0, 180) || response.statusText}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response received from AI provider.');
  }

  return parseTutorJson(content);
}

async function callGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  history: ChatMessageInput[],
  userMessage: string,
): Promise<TutorResponse> {
  if (!apiKey) {
    throw new Error('Missing Gemini API key. Open Settings to add your API key.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    {
      role: 'user',
      parts: [{ text: userMessage }],
    },
  ];

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents,
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini error (${response.status}): ${errText.slice(0, 180) || response.statusText}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) {
    throw new Error('Empty response received from Gemini.');
  }

  return parseTutorJson(content);
}

export async function sendTutorMessage(params: {
  lang: LanguageCode;
  scenario: RoleplayScenarioId;
  history: ChatMessageInput[];
  userMessage: string;
  aiSettings: AISettings;
  signal?: AbortSignal;
  useBuiltinAI?: boolean;
  learnerContext?: string;
}): Promise<TutorResponse> {
  const {
    lang,
    scenario,
    history,
    userMessage,
    aiSettings,
    signal,
    useBuiltinAI,
    learnerContext,
  } = params;
  const trimmedMessage = userMessage.trim();
  if (!trimmedMessage) {
    throw new Error('Please enter a message first.');
  }

  if (aiSettings.provider === 'demo') {
    if (useBuiltinAI && isDesktopBrowser() && getLanguageModelGlobal()) {
      const ready = await prepareBuiltinAISession({ lang, scenario, learnerContext });
      if (ready && activeBuiltinSession) {
        try {
          const raw = await activeBuiltinSession.prompt(trimmedMessage, {
            responseConstraint: TUTOR_RESPONSE_SCHEMA,
            signal,
          });
          const parsed = parseTutorJson(raw);
          return { ...parsed, source: 'builtin-ai' };
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            throw err;
          }
          destroyBuiltinAISession();
        }
      }
    }

    return {
      ...runDemoTutor(lang, scenario, history, trimmedMessage),
      source: 'scripted-demo',
    };
  }

  const systemPrompt = buildSystemPrompt(lang, scenario, learnerContext);
  const apiKey = aiSettings.apiKey.trim();

  if (aiSettings.provider === 'openai') {
    const model = aiSettings.model.trim() || 'gpt-4o-mini';
    return callOpenAICompatible(
      'https://api.openai.com/v1/chat/completions',
      apiKey,
      model,
      systemPrompt,
      history,
      trimmedMessage,
      true,
    );
  }

  if (aiSettings.provider === 'gemini') {
    const model = aiSettings.model.trim() || 'gemini-2.5-flash';
    return callGemini(apiKey, model, systemPrompt, history, trimmedMessage);
  }

  const baseUrl = aiSettings.customBaseUrl.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error('Missing Custom Base URL. Open Settings to configure your endpoint.');
  }
  const endpoint = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;
  const model = aiSettings.model.trim() || 'gpt-4o-mini';

  return callOpenAICompatible(
    endpoint,
    apiKey,
    model,
    systemPrompt,
    history,
    trimmedMessage,
    false,
  );
}
