import type { Metadata } from 'next';
import { LingualProvider } from '@/context/LingualContext';

export const metadata: Metadata = {
  title: 'Learn — Lingual Studio',
  description:
    'Interactive Spanish and French studio: SM-2 flashcards, cognate bridge, verb conjugations, drills, and AI roleplay.',
};

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <LingualProvider>{children}</LingualProvider>;
}
