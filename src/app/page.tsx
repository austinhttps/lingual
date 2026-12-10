'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import type { LanguageCode, NavTab } from '@/types/lingual';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [activeLang, setActiveLang] = useState<LanguageCode>('es');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      activeLang={activeLang}
      onLangChange={setActiveLang}
      theme={theme}
      onThemeToggle={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      onOpenSettings={() => {}}
    >
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs sm:p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
          {activeLang === 'es' ? 'Spanish Studio' : 'French Studio'}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight">
          Welcome to Lingual
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-muted)]">
          Clean Editorial Studio scaffold ready. Active tab:{' '}
          <span className="font-mono text-[var(--text)]">{activeTab}</span>.
        </p>
      </section>
    </AppShell>
  );
}
