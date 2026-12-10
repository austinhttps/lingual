'use client';

import { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { CognatesView } from '@/components/CognatesView';
import { ConjugationView } from '@/components/ConjugationView';
import { DashboardView } from '@/components/DashboardView';
import { DrillsView } from '@/components/DrillsView';
import { FlashcardsView } from '@/components/FlashcardsView';
import { RoleplayView } from '@/components/RoleplayView';
import { SettingsModal } from '@/components/SettingsModal';
import { useLingual } from '@/context/LingualContext';
import type { NavTab } from '@/types/lingual';

export default function LearnPage() {
  const { state, packLoading, setLanguage, updateSettings } = useLingual();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { activeLang, theme } = state.settings;

  const handleThemeToggle = () => {
    updateSettings({ theme: theme === 'light' ? 'dark' : 'light' });
  };

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      activeLang={activeLang}
      onLangChange={setLanguage}
      theme={theme}
      onThemeToggle={handleThemeToggle}
      onOpenSettings={() => setSettingsOpen(true)}
    >
      {packLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading language pack"
          className="space-y-5 animate-pulse"
        >
          <div className="h-32 rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-24 rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              />
            ))}
          </div>
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} />}
          {activeTab === 'flashcards' && <FlashcardsView onNavigate={setActiveTab} />}
          {activeTab === 'cognates' && <CognatesView />}
          {activeTab === 'conjugation' && <ConjugationView />}
          {activeTab === 'drills' && <DrillsView />}
          {activeTab === 'roleplay' && (
            <RoleplayView onOpenSettings={() => setSettingsOpen(true)} />
          )}
        </>
      )}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </AppShell>
  );
}
