import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import { PwaRegistrar } from '@/components/PwaRegistrar';
import './globals.css';

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-newsreader',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://lingual.austinmirando.workers.dev'),
  title: 'Lingual — Spanish & French Studio',
  description:
    'A focused editorial studio for mastering Spanish and French vocabulary, cognates, conjugations, drills, and AI roleplay.',
  manifest: '/manifest.webmanifest',
  openGraph: {
    title: 'Lingual — Spanish & French Studio',
    description:
      'Master Spanish and French with SM-2 flashcards, Cognate Bridge, verb conjugations, micro-stories, and private AI roleplay.',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Lingual Spanish & French Studio' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Lingual — Spanish & French Studio',
    description:
      'Master Spanish and French with SM-2 flashcards, Cognate Bridge, verb conjugations, micro-stories, and private AI roleplay.',
    images: ['/og-image.png'],
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'Lingual',
    statusBarStyle: 'default',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF9F6' },
    { media: '(prefers-color-scheme: dark)', color: '#0F1115' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
