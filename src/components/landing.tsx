'use client';

import Link from 'next/link';
import { Logo, ThemeToggle, Cover, Equalizer } from '@/components/ui';
import { Library, Play, Users, Send, Heart, SkipBack, SkipForward, Pause } from 'lucide-react';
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

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function LandingContent({ tracks }: { tracks: LandingTrack[] }) {
  const active = tracks[0];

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
        <section className="grid lg:grid-cols-[1.05fr_1fr] gap-14 items-center pt-12 pb-20">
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

          {/* Maquette de l'application avec vraies pochettes */}
          <div className="relative anim-fade" aria-hidden>
            <div className="absolute -inset-6 rounded-[2rem] opacity-25 blur-2xl"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }} />
            <div className="relative rounded-2xl border border-line overflow-hidden"
              style={{ background: 'var(--surface)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', boxShadow: 'var(--shadow)' }}>
              {/* Barre de fenêtre */}
              <div className="flex items-center gap-2 px-4 py-3 border-b border-line">
                <span className="w-2.5 h-2.5 rounded-full bg-danger/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-muted/40" />
                <span className="w-2.5 h-2.5 rounded-full bg-ok/60" />
                <span className="ml-3 text-xs text-muted">SONORA — Bibliothèque</span>
              </div>

              {/* File de morceaux */}
              <div className="p-2">
                {tracks.map((t, i) => (
                  <div
                    key={t.title}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl ${i === 0 ? 'bg-raised' : ''}`}
                  >
                    <span className="w-5 text-center text-xs text-muted tabular-nums">{i + 1}</span>
                    <Cover src={t.coverUrl} seed={t.title} alt={t.album} className="w-10 h-10 shrink-0" rounded="rounded-lg" iconSize={16} />
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm truncate ${i === 0 ? 'font-semibold text-accent' : 'font-medium'}`}>{t.title}</p>
                      <p className="text-xs text-muted truncate">{t.artist}</p>
                    </div>
                    {i === 0 && <Equalizer />}
                    <span className="text-xs text-muted tabular-nums">{fmt(t.duration)}</span>
                  </div>
                ))}
              </div>

              {/* Barre de lecture */}
              {active && (
                <div className="border-t border-line px-4 py-3 flex items-center gap-3">
                  <Cover src={active.coverUrl} seed={active.title} alt={active.album} className="w-11 h-11 shrink-0" rounded="rounded-lg" iconSize={18} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{active.title}</p>
                    <div className="mt-1.5 h-1 rounded-full bg-raised overflow-hidden">
                      <div className="h-full rounded-full w-[42%]"
                        style={{ background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted">
                    <SkipBack size={16} />
                    <span className="w-9 h-9 rounded-full flex items-center justify-center text-white"
                      style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
                      <Pause size={16} />
                    </span>
                    <SkipForward size={16} />
                  </div>
                  <Heart size={16} className="text-accent" fill="currentColor" />
                </div>
              )}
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
