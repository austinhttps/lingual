'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { useLingual } from '@/context/LingualContext';
import {
  isSpeechRecognitionSupported,
  speakText,
  startSpeechRecognition,
} from '@/lib/speech';
import type { LanguageCode } from '@/types/lingual';

export interface SpeechControlsProps {
  text: string;
  lang?: LanguageCode;
  variant?: string;
  expectedText?: string;
  showMic?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function SpeechControls({
  text,
  lang,
  variant,
  expectedText,
  showMic = false,
  size = 'sm',
  className = '',
}: SpeechControlsProps) {
  const { state, updateSettings } = useLingual();
  const activeLang = lang ?? state.settings.activeLang;
  const activeVariant = variant ?? state.settings.voiceVariant[activeLang];
  const isSlow = state.settings.slowAudio;

  const [listening, setListening] = useState(false);
  const [micSupported, setMicSupported] = useState(true);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMicSupported(isSpeechRecognitionSupported());
  }, []);

  useEffect(() => {
    return () => {
      stopRef.current?.();
      stopRef.current = null;
    };
  }, []);

  const handleSpeak = (slowOverride?: boolean) => {
    const useSlow = slowOverride ?? isSlow;
    speakText(text, activeLang, activeVariant, useSlow);
  };

  const handleToggleSlow = () => {
    const nextSlow = !isSlow;
    updateSettings({ slowAudio: nextSlow });
  };

  const handleMicToggle = () => {
    if (!micSupported) {
      setError('Pronunciation check requires Web Speech Recognition (Chrome/Edge/Safari).');
      return;
    }

    if (listening) {
      stopRef.current?.();
      stopRef.current = null;
      setListening(false);
      return;
    }

    setError(null);
    setTranscript(null);
    setScore(null);
    setListening(true);

    stopRef.current = startSpeechRecognition(
      activeVariant,
      {
        onResult: (heard, matchScore) => {
          setTranscript(heard);
          setScore(matchScore);
        },
        onError: (msg) => {
          setError(msg);
          setListening(false);
        },
        onEnd: () => {
          setListening(false);
          stopRef.current = null;
        },
      },
      expectedText ?? text,
    );
  };

  const btnPadding = size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-10 px-3 text-sm';
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <div className={`inline-flex flex-col gap-1.5 ${className}`}>
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleSpeak()}
          aria-label="Listen"
          title={`Speak (${activeVariant})`}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] font-medium text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] cursor-pointer ${btnPadding}`}
        >
          <Volume2 className={iconSize} />
          <span>Speak</span>
        </button>

        <button
          type="button"
          onClick={handleToggleSlow}
          aria-pressed={isSlow}
          title="Toggle 0.75x slow playback"
          className={`inline-flex items-center rounded-lg border font-mono font-medium transition-colors cursor-pointer ${btnPadding} ${
            isSlow
              ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          0.75x
        </button>

        {showMic && (
          <button
            type="button"
            onClick={handleMicToggle}
            aria-pressed={listening}
            aria-label={listening ? 'Stop pronunciation check' : 'Check pronunciation'}
            title={
              micSupported
                ? listening
                  ? 'Stop listening'
                  : 'Check pronunciation'
                : 'Speech recognition not supported in this browser'
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition-colors cursor-pointer ${btnPadding} ${
              listening
                ? 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
                : !micSupported
                  ? 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] opacity-75'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent-border)] hover:text-[var(--accent)]'
            }`}
          >
            {listening ? <MicOff className={iconSize} /> : <Mic className={iconSize} />}
            <span>{listening ? 'Listening...' : 'Mic'}</span>
          </button>
        )}
      </div>

      {showMic && !micSupported && (
        <p className="text-xs text-[var(--text-muted)]">
          Mic check unavailable in this browser.
        </p>
      )}

      {showMic && error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}

      {showMic && transcript !== null && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs">
          <span className="text-[var(--text-muted)]">Heard:</span>
          <span className="font-medium text-[var(--text)]">&ldquo;{transcript}&rdquo;</span>
          {score !== null && (
            <span
              className={`ml-auto rounded-full px-2 py-0.5 font-mono font-semibold ${
                score >= 80
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : score >= 50
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-red-500/15 text-red-700 dark:text-red-300'
              }`}
            >
              {score}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}
