'use client';

import Link from 'next/link';
import { Logo, ThemeToggle, Cover } from '@/components/ui';
import { Library, Play, Users, Send } from 'lucide-react';
import { LandingTrack } from '@/lib/landing-covers';

const FEATURES = [
  {
    icon: Library,
    title: 'Bibliothèque personnelle',
    text: 'MP3, FLAC, WAV, OGG, M4A — métadonnées et pochettes extraites à l\u2019import.',
  },
  {
    icon: Play,
    title: 'Lecteur complet',
    text: 'File d\u2019attente, aléatoire, répétition : la lecture ne s\u2019interrompt jamais.',
  },
  {
    icon: Users,
    title: 'Communauté',
    text: 'Suivez des profils, partagez morceaux et playlists, découvrez de la musique.',
  },
  {
    icon: Send,
    title: 'Import Telegram',
    text: 'Transférez vos fichiers au bot : ils rejoignent votre bibliothèque seuls.',
  },
];

export function LandingContent({ tracks }: { tracks: LandingTrack[] }) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Décor d'arrière-plan (discret) */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-48 left-[8%] w-[30rem] h-[30rem] rounded-full opacity-[0.13] blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }} />
        <div className="absolute top-[30%] -right-40 w-[26rem] h-[26rem] rounded-full opacity-[0.10] blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent-2), transparent 65%)' }} />
      </div>

      <header className="relative z-10 max-w-6xl mx-auto flex items-center justify-between px-6 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <Link href="/login" className="btn btn-ghost">Se connecter</Link>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-6">
        <section className="grid lg:grid-cols-[1fr_1fr] gap-12 items-center pt-12 pb-24">
          <div className="anim-fade-up">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent mb-5">
              Plateforme musicale personnelle
            </p>
            <h1 className="font-display font-extrabold text-4xl md:text-[3.4rem] leading-[1.06] tracking-tight">
              Votre musique,<br />votre bibliothèque.
            </h1>
            <p className="mt-5 text-muted text-lg max-w-md leading-relaxed">
              Importez vos fichiers, écoutez-les partout et partagez vos découvertes
              avec la communauté. Un lecteur complet, sans publicité.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/register" className="btn btn-accent text-base !px-7 !py-3">
                Créer un compte gratuit
              </Link>
              <Link href="/login" className="btn btn-ghost text-base !px-7 !py-3">
                Se connecter
              </Link>
            </div>
            <p className="mt-5 text-xs text-muted">
              Fichiers audio importés par vos soins — respectez les droits d'auteur.
            </p>
          </div>

          {/* Mur de pochettes réelles, en diagonale */}
          <div className="relative anim-fade lg:-mr-14" aria-hidden>
            <div className="grid grid-cols-4 gap-3 rotate-6 scale-[1.06]">
              {tracks.map((t, i) => (
                <div key={t.title} className={i % 2 ? 'translate-y-7' : '-translate-y-1'}>
                  <Cover
                    src={t.coverUrl}
                    seed={t.title}
                    alt={t.album}
                    className="aspect-square w-full shadow-2xl border border-white/5"
                    rounded="rounded-2xl"
                    iconSize={22}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-24">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-5 hover:border-accent/40 transition-colors">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3 bg-raised text-accent">
                <f.icon size={19} />
              </div>
              <h3 className="font-display font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-muted">{f.text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="relative z-10 border-t border-line py-6 text-center text-xs text-muted">
        SONORA · Plateforme musicale auto-hébergée — importez uniquement des fichiers que vous êtes autorisé à utiliser.
      </footer>
    </div>
  );
}
