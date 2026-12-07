import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastContainer } from '@/components/ui';
import { DialogHost } from '@/components/dialog-host';
import { SplashGate } from '@/components/splash-gate';
import { SwRegister } from '@/components/sw-register';

export const metadata: Metadata = {
  title: { default: 'SONORA — Votre musique, votre communauté', template: '%s · SONORA' },
  description:
    "SONORA : plateforme musicale personnelle et communautaire. Importez vos fichiers audio, écoutez, créez des playlists et partagez vos découvertes.",
};

export const viewport: Viewport = {
  themeColor: '#0a0a0f',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

const themeInit = `try{var t=localStorage.getItem('sonora-theme')||'dark';document.documentElement.classList.toggle('dark',t==='dark');}catch(e){document.documentElement.classList.add('dark')}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icon.svg" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen">
        <SplashGate />
        {children}
        <ToastContainer />
        <DialogHost />
        <SwRegister />
      </body>
    </html>
  );
}
