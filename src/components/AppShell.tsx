'use client';

import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  BookText,
  GitCompareArrows,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Puzzle,
  Settings,
  Sun,
} from 'lucide-react';
import type { LanguageCode, NavTab } from '@/types/lingual';

export interface AppShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  activeLang: LanguageCode;
  onLangChange: (lang: LanguageCode) => void;
  theme: 'light' | 'dark';
  onThemeToggle: () => void;
  onOpenSettings: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'flashcards', label: 'Flashcards', shortLabel: 'Cards', icon: Layers },
  { id: 'cognates', label: 'Cognates', shortLabel: 'Cognates', icon: GitCompareArrows },
  { id: 'conjugation', label: 'Conjugation', shortLabel: 'Verbs', icon: BookOpen },
  { id: 'drills', label: 'Drills', shortLabel: 'Drills', icon: Puzzle },
  { id: 'stories', label: 'Stories', shortLabel: 'Stories', icon: BookText },
  { id: 'roleplay', label: 'Roleplay', shortLabel: 'AI Chat', icon: MessageSquare },
];

export function AppShell({
  activeTab,
  onTabChange,
  activeLang,
  onLangChange,
  theme,
  onThemeToggle,
  onOpenSettings,
  children,
}: AppShellProps) {
  return (
    <div
      data-lang={activeLang}
      className="min-h-screen bg-[var(--bg)] text-[var(--text)] transition-colors duration-200 pb-20 md:pb-8"
    >
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label="Back to Lingual home"
              className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg font-serif text-lg font-semibold text-[var(--accent-contrast)] shadow-xs"
                style={{ backgroundColor: 'var(--accent)' }}
                aria-hidden="true"
              >
                L
              </div>
              <span className="font-serif text-xl font-semibold tracking-tight text-[var(--text)]">
                Lingual
              </span>
            </Link>
            <span className="hidden rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[var(--accent)] sm:inline-block">
              {activeLang === 'es' ? 'Español' : 'Français'}
            </span>
          </div>

          {/* Right Controls: Language Switcher, Theme Toggle, Settings */}
          <div className="flex items-center gap-2">
            {/* ES / FR Switcher */}
            <div
              role="group"
              aria-label="Active language"
              className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5"
            >
              {(['es', 'fr'] as const).map((lang) => {
                const isActive = activeLang === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onLangChange(lang)}
                    aria-pressed={isActive}
                    className={`min-h-[36px] min-w-[44px] rounded-md px-3 text-xs font-semibold tracking-wide transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                );
              })}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onThemeToggle}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Settings Button */}
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings"
              title="Settings"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Desktop Tab Strip */}
        <nav
          aria-label="Primary navigation"
          className="hidden border-t border-[var(--border)] bg-[var(--surface)] md:block"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-1 px-4 sm:px-6">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex min-h-[44px] items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                  {isActive && (
                    <span
                      className="absolute inset-x-2 bottom-0 h-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      {/* Mobile Bottom Tab Bar (44px+ touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-7">
          {NAV_ITEMS.map(({ id, shortLabel, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[52px] min-w-[44px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="truncate max-w-full">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
