import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { MarketingThemeToggle } from '@/components/marketing/MarketingThemeToggle';

export default function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div
      data-lang="es"
      className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)] transition-colors duration-200"
    >
      {/* Marketing Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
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

          <nav aria-label="Marketing navigation" className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/#features"
              className="hidden min-h-[40px] items-center px-2.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)] sm:inline-flex"
            >
              Features
            </Link>
            <Link
              href="/faq"
              className="inline-flex min-h-[40px] items-center px-2.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
            >
              FAQ
            </Link>
            <MarketingThemeToggle />
            <Link
              href="/learn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-sm font-semibold text-[var(--accent-contrast)] shadow-xs transition-colors hover:bg-[var(--accent-hover)]"
            >
              <span>Start Learning</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Editorial Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)]/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-serif text-sm font-semibold text-[var(--text)]">Lingual</span>
            <span>·</span>
            <span>Spanish &amp; French Editorial Learning Studio</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/#features" className="hover:text-[var(--text)]">
              Features
            </Link>
            <Link href="/faq" className="hover:text-[var(--text)]">
              FAQ
            </Link>
            <Link href="/learn" className="font-medium text-[var(--accent)] hover:underline">
              Open Studio
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
