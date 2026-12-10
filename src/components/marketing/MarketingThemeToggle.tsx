'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const STORAGE_KEY = 'lingual_state_v1';
const THEME_KEY = 'lingual_theme';

export function MarketingThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    let initial: 'light' | 'dark' = 'light';
    try {
      const rawState = window.localStorage.getItem(STORAGE_KEY);
      if (rawState) {
        const parsed = JSON.parse(rawState) as { settings?: { theme?: unknown } };
        if (parsed?.settings?.theme === 'dark' || parsed?.settings?.theme === 'light') {
          initial = parsed.settings.theme;
        }
      } else {
        const savedTheme = window.localStorage.getItem(THEME_KEY);
        if (savedTheme === 'dark' || savedTheme === 'light') {
          initial = savedTheme;
        } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
          initial = 'dark';
        }
      }
    } catch {
      // Ignore storage read errors
    }

    setTheme(initial);
    document.documentElement.classList.toggle('dark', initial === 'dark');
  }, []);

  const handleToggle = () => {
    const next: 'light' | 'dark' = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');

    try {
      window.localStorage.setItem(THEME_KEY, next);
      const rawState = window.localStorage.getItem(STORAGE_KEY);
      if (rawState) {
        const parsed = JSON.parse(rawState) as {
          updatedAt?: number;
          settings?: Record<string, unknown>;
        };
        if (parsed && typeof parsed === 'object' && parsed.settings) {
          parsed.settings.theme = next;
          parsed.updatedAt = Date.now();
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        }
      }
    } catch {
      // Ignore storage write errors
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] cursor-pointer"
    >
      {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
