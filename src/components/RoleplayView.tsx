'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Brain,
  Check,
  Languages,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Square,
} from 'lucide-react';
import { SpeechControls } from '@/components/SpeechControls';
import { useLingual } from '@/context/LingualContext';
import {
  buildLearnerWeaknessSummary,
  checkBuiltinAIAvailability,
  destroyBuiltinAISession,
  getProviderLabel,
  prepareBuiltinAISession,
  ROLEPLAY_SCENARIOS,
  sendTutorMessage,
  type BuiltinAIStatus,
  type ChatMessageInput,
  type RoleplayScenarioId,
  type TutorCorrection,
} from '@/lib/aiTutor';
import {
  isSpeechRecognitionSupported,
  startSpeechRecognition,
} from '@/lib/speech';
import type { LanguageCode } from '@/types/lingual';

export interface RoleplayViewProps {
  onOpenSettings: () => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  translation?: string;
  correction?: TutorCorrection | null;
}

function createStarterTurn(lang: LanguageCode, scenarioId: RoleplayScenarioId): ChatTurn {
  const scenario =
    ROLEPLAY_SCENARIOS.find((s) => s.id === scenarioId) ?? ROLEPLAY_SCENARIOS[0];
  const starter = scenario.starter[lang];
  return {
    id: `starter-${lang}-${scenarioId}-${Date.now()}`,
    role: 'assistant',
    text: starter.reply,
    translation: starter.translation,
  };
}

export function RoleplayView({ onOpenSettings }: RoleplayViewProps) {
  const { state, pack, awardXp, addCustomVocab } = useLingual();
  const [savedCorrectionIds, setSavedCorrectionIds] = useState<Record<string, boolean>>({});
  const activeLang = state.settings.activeLang;
  const activeVariant = state.settings.voiceVariant[activeLang];
  const aiSettings = state.settings.ai;

  const [scenarioId, setScenarioId] = useState<RoleplayScenarioId>('cafe');
  const [messages, setMessages] = useState<ChatTurn[]>(() => [
    createStarterTurn(activeLang, 'cafe'),
  ]);
  const [revealedTranslations, setRevealedTranslations] = useState<Record<string, boolean>>({});
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [xpFlash, setXpFlash] = useState(false);

  const [micSupported, setMicSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const [builtinStatus, setBuiltinStatus] = useState<BuiltinAIStatus>('unsupported');
  const [builtinReady, setBuiltinReady] = useState(false);
  const [downloadingBuiltin, setDownloadingBuiltin] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadAnnouncement, setDownloadAnnouncement] = useState('');
  const [adaptiveFocus, setAdaptiveFocus] = useState(true);

  const weaknessSummary = useMemo(
    () => buildLearnerWeaknessSummary(pack, state.progress[activeLang]),
    [pack, state.progress, activeLang],
  );
  const activeLearnerContext =
    adaptiveFocus && weaknessSummary.promptNote ? weaknessSummary.promptNote : undefined;

  const inputRef = useRef<HTMLInputElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const stopMicRef = useRef<(() => void) | null>(null);
  const baseInputBeforeMicRef = useRef('');
  const abortControllerRef = useRef<AbortController | null>(null);
  const statusRef = useRef<HTMLSpanElement | null>(null);
  const enableBuiltinBtnRef = useRef<HTMLButtonElement | null>(null);
  const stopBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMicSupported(isSpeechRecognitionSupported());
    return () => {
      stopMicRef.current?.();
      stopMicRef.current = null;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      destroyBuiltinAISession();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    destroyBuiltinAISession();
    setBuiltinReady(false);
    setDownloadingBuiltin(false);
    setDownloadProgress(null);

    if (aiSettings.provider !== 'demo') {
      setBuiltinStatus('unsupported');
      return;
    }

    void checkBuiltinAIAvailability().then(async (status) => {
      if (cancelled) return;
      setBuiltinStatus(status);
      if (status === 'available') {
        const ok = await prepareBuiltinAISession({
          lang: activeLang,
          scenario: scenarioId,
          learnerContext: activeLearnerContext,
        });
        if (!cancelled) {
          setBuiltinReady(ok);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [aiSettings.provider, activeLang, scenarioId, activeLearnerContext]);

  useEffect(() => {
    stopMicRef.current?.();
    stopMicRef.current = null;
    setListening(false);
    setMessages([createStarterTurn(activeLang, scenarioId)]);
    setRevealedTranslations({});
    setInput('');
    setError(null);
    setMicError(null);
  }, [activeLang, scenarioId]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, sending]);

  const handleEnableBuiltinAI = async () => {
    if (downloadingBuiltin) return;
    const hadFocus = document.activeElement === enableBuiltinBtnRef.current;
    setDownloadingBuiltin(true);
    setDownloadProgress(0);
    setDownloadAnnouncement('Downloading Chrome Built-in AI model...');

    const ok = await prepareBuiltinAISession({
      lang: activeLang,
      scenario: scenarioId,
      learnerContext: activeLearnerContext,
      onDownloadProgress: (loaded) => setDownloadProgress(loaded),
    });

    setDownloadingBuiltin(false);
    if (ok) {
      setBuiltinStatus('available');
      setBuiltinReady(true);
      setDownloadProgress(1);
      setDownloadAnnouncement('Chrome Built-in AI ready.');
      if (hadFocus) {
        requestAnimationFrame(() => statusRef.current?.focus());
      }
    } else {
      setBuiltinReady(false);
      setDownloadProgress(null);
      setDownloadAnnouncement('Chrome Built-in AI unavailable; using scripted offline demo.');
    }
  };

  const handleResetChat = () => {
    stopMicRef.current?.();
    stopMicRef.current = null;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    destroyBuiltinAISession();
    setListening(false);
    setMessages([createStarterTurn(activeLang, scenarioId)]);
    setRevealedTranslations({});
    setInput('');
    setError(null);
    setMicError(null);

    if (aiSettings.provider === 'demo' && builtinStatus === 'available') {
      void prepareBuiltinAISession({
        lang: activeLang,
        scenario: scenarioId,
        learnerContext: activeLearnerContext,
      }).then((ok) => setBuiltinReady(ok));
    }
  };

  const handleToggleTranslation = (id: string) => {
    setRevealedTranslations((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleInsertAccent = (char: string) => {
    const el = inputRef.current;
    if (!el) {
      setInput((prev) => prev + char);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const nextValue = input.slice(0, start) + char + input.slice(end);
    setInput(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + char.length, start + char.length);
    });
  };

  const handleMicToggle = () => {
    if (!micSupported) {
      setMicError('Speech-to-text requires Web Speech Recognition (Chrome/Edge/Safari).');
      return;
    }

    if (listening) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setListening(false);
      return;
    }

    setMicError(null);
    baseInputBeforeMicRef.current = input.trim();
    setListening(true);

    stopMicRef.current = startSpeechRecognition(activeVariant, {
      onResult: (transcript) => {
        const prefix = baseInputBeforeMicRef.current;
        setInput(prefix ? `${prefix} ${transcript}` : transcript);
      },
      onError: (msg) => {
        setMicError(msg);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
        stopMicRef.current = null;
      },
    });
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    if (listening) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setListening(false);
    }

    const userTurnId = `user-${Date.now()}`;
    const userTurn: ChatTurn = {
      id: userTurnId,
      role: 'user',
      text: trimmed,
    };

    const history: ChatMessageInput[] = messages.map((m) => ({
      role: m.role,
      content: m.text,
    }));

    setMessages((prev) => [...prev, userTurn]);
    setInput('');
    setError(null);
    setSending(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await sendTutorMessage({
        lang: activeLang,
        scenario: scenarioId,
        history,
        userMessage: trimmed,
        aiSettings,
        signal: controller.signal,
        useBuiltinAI: builtinReady,
        learnerContext: activeLearnerContext,
      });

      if (aiSettings.provider === 'demo' && response.source === 'scripted-demo' && builtinReady) {
        setBuiltinReady(false);
      }

      const assistantTurn: ChatTurn = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: response.reply,
        translation: response.translation,
      };

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === userTurnId && response.correction
            ? { ...m, correction: response.correction }
            : m,
        ),
        assistantTurn,
      ]);

      awardXp(15, { aiTurns: 1 });
      setXpFlash(true);
      setTimeout(() => setXpFlash(false), 2200);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unable to reach AI tutor.';
      setError(message);
    } finally {
      abortControllerRef.current = null;
      setSending(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleStopGeneration = () => {
    const hadFocus = document.activeElement === stopBtnRef.current;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (hadFocus) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    void handleSend();
  };

  const providerLabel = getProviderLabel(aiSettings.provider);

  return (
    <div className="space-y-5">
      {/* Header & Scenario Selector */}
      <header className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
              {pack.name} · Conversational Studio
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              AI Roleplay Tutor
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Practice real-world dialogues with instant grammar feedback and native audio.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start">
            {xpFlash && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-3 w-3" />
                +15 XP
              </span>
            )}
            <button
              type="button"
              onClick={handleResetChat}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Chat
            </button>
          </div>
        </div>

        {/* Scenario cards */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
          {ROLEPLAY_SCENARIOS.map((scenario) => {
            const active = scenario.id === scenarioId;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => setScenarioId(scenario.id)}
                className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface-muted)]/50 hover:border-[var(--accent-border)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <MessageSquare
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span className="text-sm font-semibold text-[var(--text)]">
                    {scenario.title}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  {scenario.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </header>

      {/* Active AI Provider Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono uppercase tracking-wider text-[var(--text-muted)]">
            AI Provider:
          </span>
          <span
            ref={statusRef}
            tabIndex={-1}
            className="inline-flex items-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono font-semibold text-[var(--accent)] focus:outline-none"
          >
            {aiSettings.provider === 'demo' && builtinReady
              ? 'Demo · Chrome Built-in AI'
              : providerLabel}
          </span>
          {aiSettings.provider !== 'demo' && aiSettings.model && (
            <span className="font-mono text-[var(--text-muted)]">
              ({aiSettings.model})
            </span>
          )}
          {aiSettings.provider === 'demo' && builtinReady && (
            <span className="text-[var(--text-muted)]">
              On-device Gemini Nano active (desktop) — zero API key required.
            </span>
          )}
          {aiSettings.provider === 'demo' &&
            !builtinReady &&
            (builtinStatus === 'downloadable' || builtinStatus === 'downloading') && (
              <span className="text-[var(--text-muted)]">
                Scripted demo active. Desktop Chrome AI is ready to enable.
              </span>
            )}
          {aiSettings.provider === 'demo' &&
            !builtinReady &&
            builtinStatus !== 'downloadable' &&
            builtinStatus !== 'downloading' && (
              <span className="text-[var(--text-muted)]">
                Scripted offline tutor active — zero API key required.
              </span>
            )}
          <span className="sr-only" role="status" aria-live="polite">
            {downloadAnnouncement}
          </span>
          {weaknessSummary.focusWords.length > 0 && (
            <button
              type="button"
              onClick={() => setAdaptiveFocus((prev) => !prev)}
              aria-pressed={adaptiveFocus}
              title={`Review words: ${weaknessSummary.focusWords.map((w) => w.target).join(', ')}`}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                adaptiveFocus
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]'
              }`}
            >
              <Brain className="h-3 w-3" />
              <span>
                {adaptiveFocus
                  ? `Focusing on ${weaknessSummary.focusWords.length} review word${
                      weaknessSummary.focusWords.length === 1 ? '' : 's'
                    }`
                  : 'Adaptive focus off'}
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {aiSettings.provider === 'demo' &&
            !builtinReady &&
            (builtinStatus === 'downloadable' || builtinStatus === 'downloading') &&
            (downloadingBuiltin ? (
              <div className="flex items-center gap-2">
                <progress
                  max={1}
                  value={downloadProgress ?? 0}
                  aria-label="Downloading Chrome Built-in AI model"
                  className="h-2 w-24 accent-[var(--accent)]"
                />
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {Math.round((downloadProgress ?? 0) * 100)}%
                </span>
              </div>
            ) : (
              <button
                ref={enableBuiltinBtnRef}
                type="button"
                onClick={() => void handleEnableBuiltinAI()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:opacity-90 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Enable Chrome Built-in AI
              </button>
            ))}

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            Configure AI
          </button>
        </div>
      </div>

      {/* Chat Thread */}
      <section className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
        <div
          aria-live="polite"
          aria-busy={sending}
          className="max-h-[440px] space-y-4 overflow-y-auto p-5 sm:p-6"
        >
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const showTranslation = Boolean(revealedTranslations[msg.id]);

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[75%] ${
                    isUser
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'border border-[var(--border)] bg-[var(--surface-muted)]/70 text-[var(--text)]'
                  }`}
                >
                  <p lang={activeLang} className="text-sm leading-relaxed sm:text-base">
                    {msg.text}
                  </p>

                  {!isUser && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[var(--border)]/70 pt-2">
                      <SpeechControls text={msg.text} size="sm" />
                      {msg.translation && (
                        <button
                          type="button"
                          onClick={() => handleToggleTranslation(msg.id)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
                        >
                          <Languages className="h-3.5 w-3.5" />
                          <span>{showTranslation ? 'Hide English' : 'Translate'}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {!isUser && msg.translation && showTranslation && (
                    <p className="mt-2 rounded-lg bg-[var(--surface)]/80 px-3 py-2 text-xs italic text-[var(--text-muted)]">
                      {msg.translation}
                    </p>
                  )}
                </div>

                {/* Gentle inline grammar correction badge on user turns */}
                {isUser && msg.correction && (
                  <div className="mt-1.5 max-w-[85%] rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs sm:max-w-[75%]">
                    <div className="flex flex-wrap items-center gap-1.5 font-medium text-amber-800 dark:text-amber-200">
                      <span className="font-mono uppercase tracking-wider text-[10px] text-amber-700 dark:text-amber-300">
                        Gentle tip:
                      </span>
                      <span className="line-through opacity-75">
                        {msg.correction.original}
                      </span>
                      <span>→</span>
                      <span className="font-semibold underline decoration-amber-500/60">
                        {msg.correction.corrected}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--text-muted)]">
                      {msg.correction.explanation}
                    </p>
                    <div className="mt-2">
                      {savedCorrectionIds[msg.id] ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <Check className="h-3 w-3" />
                          Saved to Flashcards
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!msg.correction) return;
                            addCustomVocab({
                              target: msg.correction.corrected,
                              english: msg.correction.explanation,
                              example: msg.correction.corrected,
                              exampleTranslation: msg.correction.explanation,
                              notes: `From AI Roleplay correction (was: "${msg.correction.original}")`,
                            });
                            setSavedCorrectionIds((prev) => ({ ...prev, [msg.id]: true }));
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-[var(--surface)] px-2 py-1 font-mono text-[11px] font-medium text-amber-800 hover:border-amber-500 dark:text-amber-200 cursor-pointer"
                        >
                          <BookmarkPlus className="h-3 w-3" />
                          Save to Flashcards
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {sending && (
            <div className="flex items-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/70 px-4 py-2.5 text-xs text-[var(--text-muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                <span>Tutor is replying...</span>
              </div>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Error notice */}
        {error && (
          <div className="mx-5 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="rounded-md border border-red-500/30 bg-[var(--surface)] px-2.5 py-1 font-medium text-red-700 dark:text-red-300 hover:bg-red-500/10 cursor-pointer"
            >
              Open Settings
            </button>
          </div>
        )}

        {/* Composer */}
        <div className="border-t border-[var(--border)] p-4 sm:p-5">
          {pack.accentChars.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-mono text-xs text-[var(--text-muted)]">
                Accents:
              </span>
              {pack.accentChars.map((char) => (
                <button
                  key={char}
                  type="button"
                  onClick={() => handleInsertAccent(char)}
                  disabled={sending}
                  className="inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-40 cursor-pointer"
                >
                  {char}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMicToggle}
              disabled={sending}
              aria-pressed={listening}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              title={
                micSupported
                  ? listening
                    ? 'Stop voice input'
                    : `Speak in ${pack.name}`
                  : 'Speech recognition not supported in this browser'
              }
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                listening
                  ? 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
                  : !micSupported
                    ? 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] opacity-60'
                    : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)] hover:border-[var(--accent-border)] hover:text-[var(--accent)]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={sending}
              placeholder={
                listening
                  ? `Listening (${activeVariant})...`
                  : `Reply in ${pack.name} (Enter to send)...`
              }
              aria-label={`Reply in ${pack.name}`}
              className="h-11 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
            />

            {sending ? (
              <button
                ref={stopBtnRef}
                type="button"
                onClick={handleStopGeneration}
                aria-label="Stop response"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 text-sm font-semibold text-[var(--text)] transition-colors hover:border-red-500/40 hover:text-red-600 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span className="hidden sm:inline">Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={!input.trim()}
                aria-label="Send message"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            )}
          </div>

          {micError && (
            <p className="mt-2 text-xs text-red-600 dark:text-red-400">{micError}</p>
          )}
        </div>
      </section>
    </div>
  );
}
