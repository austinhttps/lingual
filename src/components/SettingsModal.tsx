'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { useLingual } from '@/context/LingualContext';
import { pullStateFromCloud, pushStateToCloud } from '@/lib/cloudSync';
import { exportBackupJson } from '@/lib/storage';
import type { AIProvider } from '@/types/lingual';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_MODELS: Record<AIProvider, string> = {
  demo: '',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash',
  custom: 'gpt-4o-mini',
};

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { state, updateSettings, exportBackup, importBackup, resetProgress } = useLingual();
  const { settings } = state;

  const [showKey, setShowKey] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [syncBusy, setSyncBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleProviderChange = (provider: AIProvider) => {
    const prevDefault = DEFAULT_MODELS[settings.ai.provider];
    const currentModel = settings.ai.model.trim();
    const shouldReplaceModel = !currentModel || currentModel === prevDefault;
    updateSettings({
      ai: {
        ...settings.ai,
        provider,
        model: shouldReplaceModel ? DEFAULT_MODELS[provider] : settings.ai.model,
      },
    });
  };

  const handleExport = () => {
    const json = exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `lingual-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMsg({ type: 'success', text: 'Backup downloaded as JSON.' });
  };

  const handleCloudPush = async () => {
    setSyncBusy(true);
    try {
      const syncedAt = await pushStateToCloud(state, settings.sync.endpoint, settings.sync.token);
      updateSettings({ sync: { ...settings.sync, lastSyncedAt: syncedAt } });
      setStatusMsg({ type: 'success', text: 'Progress pushed to your Cloudflare Sync Worker.' });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Cloud sync push failed.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCloudPull = async () => {
    setSyncBusy(true);
    try {
      const result = await pullStateFromCloud(state, settings.sync.endpoint, settings.sync.token);
      const importRes = importBackup(exportBackupJson(result.state), 'merge');
      if (!importRes.ok) {
        throw new Error(importRes.error);
      }
      updateSettings({ sync: { ...settings.sync, lastSyncedAt: result.syncedAt } });
      setStatusMsg({
        type: 'success',
        text: 'Cloud backup pulled and merged (kept newest reviews & highest progress).',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Cloud sync pull failed.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = importBackup(text, importMode);
      if (result.ok) {
        setStatusMsg({
          type: 'success',
          text:
            importMode === 'merge'
              ? 'Backup merged cleanly (kept newest card reviews & highest progress).'
              : 'Backup restored (replaced current state).',
        });
      } else {
        setStatusMsg({ type: 'error', text: result.error });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Failed to read the selected file.' });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-6 py-4 backdrop-blur-md">
          <div>
            <h2 id="settings-modal-title" className="font-serif text-xl font-semibold">
              Studio Settings
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Audio, study goals, BYOK AI tutor, and local JSON backup.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] transition-colors hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Voice & Study Preferences */}
          <section className="space-y-4">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              Voice & Study Preferences
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Spanish Voice Accent
                </span>
                <select
                  value={settings.voiceVariant.es}
                  onChange={(e) =>
                    updateSettings({
                      voiceVariant: {
                        ...settings.voiceVariant,
                        es: e.target.value as 'es-MX' | 'es-ES',
                      },
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)]"
                >
                  <option value="es-MX">Latin America (es-MX)</option>
                  <option value="es-ES">Spain (es-ES)</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  French Voice Accent
                </span>
                <select
                  value={settings.voiceVariant.fr}
                  onChange={(e) =>
                    updateSettings({
                      voiceVariant: {
                        ...settings.voiceVariant,
                        fr: e.target.value as 'fr-FR' | 'fr-CA',
                      },
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)]"
                >
                  <option value="fr-FR">France (fr-FR)</option>
                  <option value="fr-CA">Québec / Canada (fr-CA)</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Daily New Card Limit
                </span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={settings.dailyNewCardLimit}
                  onChange={(e) =>
                    updateSettings({
                      dailyNewCardLimit: Math.max(1, Math.min(100, Number(e.target.value) || 20)),
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Daily XP Goal
                </span>
                <input
                  type="number"
                  min={10}
                  max={500}
                  step={10}
                  value={settings.dailyXpGoal}
                  onChange={(e) =>
                    updateSettings({
                      dailyXpGoal: Math.max(10, Math.min(500, Number(e.target.value) || 50)),
                    })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)]"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm cursor-pointer">
                <span>Include vosotros</span>
                <input
                  type="checkbox"
                  checked={settings.includeVosotros}
                  onChange={(e) => updateSettings({ includeVosotros: e.target.checked })}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>

              <label className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm cursor-pointer">
                <span>Lenient accents</span>
                <input
                  type="checkbox"
                  checked={settings.lenientAccents}
                  onChange={(e) => updateSettings({ lenientAccents: e.target.checked })}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>

              <label className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm cursor-pointer">
                <span>Slow audio (0.75×)</span>
                <input
                  type="checkbox"
                  checked={settings.slowAudio}
                  onChange={(e) => updateSettings({ slowAudio: e.target.checked })}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>
            </div>
          </section>

          {/* BYOK AI Tutor */}
          <section className="space-y-4 border-t border-[var(--border)] pt-5">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                AI Roleplay Tutor (BYOK)
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <KeyRound className="h-3 w-3" />
                Stored only in localStorage
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: 'demo', label: 'Offline Demo' },
                  { id: 'openai', label: 'OpenAI' },
                  { id: 'gemini', label: 'Gemini' },
                  { id: 'custom', label: 'Custom' },
                ] as { id: AIProvider; label: string }[]
              ).map((p) => {
                const active = settings.ai.provider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleProviderChange(p.id)}
                    className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {settings.ai.provider === 'demo' ? (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                Uses Chrome&apos;s Built-in AI (Gemini Nano) on supported desktop browsers, with
                automatic fallback to the scripted offline tutor.
              </p>
            ) : (
              <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-muted)]">
                      API Key
                    </label>
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <input
                          type={showKey ? 'text' : 'password'}
                          value={settings.ai.apiKey}
                          onChange={(e) =>
                            updateSettings({
                              ai: { ...settings.ai, apiKey: e.target.value },
                            })
                          }
                          placeholder={
                            settings.ai.provider === 'gemini' ? 'AIza...' : 'sk-...'
                          }
                          className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-3 pr-10 font-mono text-xs text-[var(--text)]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowKey((s) => !s)}
                          aria-label={showKey ? 'Hide API key' : 'Show API key'}
                          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                        >
                          {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateSettings({
                            ai: { ...settings.ai, apiKey: '' },
                          })
                        }
                        className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                      >
                        Clear Key
                      </button>
                    </div>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--text-muted)]">Model</span>
                    <input
                      type="text"
                      value={settings.ai.model}
                      onChange={(e) =>
                        updateSettings({
                          ai: { ...settings.ai, model: e.target.value },
                        })
                      }
                      placeholder={DEFAULT_MODELS[settings.ai.provider]}
                      className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)]"
                    />
                  </label>
                </div>

                {settings.ai.provider === 'custom' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Custom Base URL (OpenAI-compatible)
                    </span>
                    <input
                      type="url"
                      value={settings.ai.customBaseUrl}
                      onChange={(e) =>
                        updateSettings({
                          ai: { ...settings.ai, customBaseUrl: e.target.value },
                        })
                      }
                      placeholder="https://api.example.com/v1"
                      className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)]"
                    />
                  </label>
                )}
              </div>
            )}
          </section>

          {/* JSON Backup & Restore */}
          <section className="space-y-4 border-t border-[var(--border)] pt-5">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              Backup & Restore
            </h3>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Download className="h-4 w-4" />
                Export JSON Backup
              </button>

              <div className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5">
                {(['merge', 'replace'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setImportMode(mode)}
                    className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                      importMode === mode
                        ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {mode === 'merge' ? 'Merge (keep newest)' : 'Replace All'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--text)] hover:border-[var(--accent-border)] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Import JSON Backup
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {statusMsg && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                  statusMsg.type === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                {statusMsg.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{statusMsg.text}</span>
              </div>
            )}

            {/* Optional Cloud Sync (Workers + KV) */}
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                  <Cloud className="h-4 w-4 text-[var(--accent)]" />
                  Optional Cloud Sync (Cloudflare Worker + KV)
                </span>
                {settings.sync.lastSyncedAt && (
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Last synced: {new Date(settings.sync.lastSyncedAt).toLocaleString()}
                  </span>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Sync Worker URL
                  </span>
                  <input
                    type="url"
                    value={settings.sync.endpoint}
                    onChange={(e) =>
                      updateSettings({
                        sync: { ...settings.sync, endpoint: e.target.value },
                      })
                    }
                    placeholder="https://lingual-sync.you.workers.dev"
                    className="min-h-[40px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Sync Passphrase / Token
                  </span>
                  <input
                    type="password"
                    value={settings.sync.token}
                    onChange={(e) =>
                      updateSettings({
                        sync: { ...settings.sync, token: e.target.value },
                      })
                    }
                    placeholder="Private sync passphrase"
                    className="min-h-[40px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={() => void handleCloudPush()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Push to Cloud
                </button>
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={() => void handleCloudPull()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent-border)] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Pull &amp; Merge
                </button>
              </div>
            </div>

            {/* Reset active language progress */}
            <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
              <div>
                <p className="text-xs font-medium text-[var(--text)]">
                  Reset {settings.activeLang === 'es' ? 'Spanish' : 'French'} Progress
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Clears XP, streak, and card reviews for the active language only.
                </p>
              </div>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetProgress(settings.activeLang);
                      setConfirmReset(false);
                      setStatusMsg({
                        type: 'success',
                        text: `Reset ${settings.activeLang.toUpperCase()} progress.`,
                      });
                    }}
                    className="min-h-[36px] rounded-md bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[36px] rounded-md border border-[var(--border)] px-3 text-xs text-[var(--text-muted)] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border)] px-3 text-xs font-medium text-[var(--text-muted)] hover:text-rose-600 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
