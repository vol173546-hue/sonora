'use client';

import Link from 'next/link';
import { Logo, ThemeToggle, Cover } from '@/components/ui';
import { Library, Play, Users, Send, Heart } from 'lucide-react';

const FEATURES = [
  {
    icon: <Library size={20} />,
    title: 'Bibliothèque personnelle',
    text: "Importez vos fichiers MP3, FLAC, WAV, OGG ou M4A : métadonnées et pochettes extraites automatiquement.",
  },
  {
    icon: <Play size={20} />,
    title: 'Lecteur complet',
    text: "File d'attente, aléatoire, répétition, navigation sans interruption de la lecture.",
  },
  {
    icon: <Users size={20} />,
    title: 'Communauté musicale',
    text: "Suivez des profils, partagez vos morceaux et playlists, découvrez de nouvelles musiques.",
  },
  {
    icon: <Send size={20} />,
    title: 'Import Telegram',
    text: "Transférez vos fichiers audio au bot SONORA : ils rejoignent votre bibliothèque automatiquement.",
  },
];

const SEEDS = ['Aurore', 'Néon', 'Rivage', 'Studio', 'Polar', 'Sonata', 'Voltage', 'Bleu nuit', 'Aria', 'Pulse', 'Echo', 'Cordes'];

export function LandingContent() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Décor d'arrière-plan */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-40 -left-40 w-[34rem] h-[34rem] rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }} />
        <div className="absolute -bottom-48 -right-32 w-[38rem] h-[38rem] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent-2), transparent 65%)' }} />
      </div>

      <header className="relative z-10 max-w-6xl mx-auto flex items-center justify-between px-6 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className="btn btn-ghost">Se connecter</Link>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-6">
        <section className="grid lg:grid-cols-2 gap-10 items-center pt-14 pb-20">
          <div className="anim-fade-up">
            <p className="chip chip-active mb-5 !cursor-default">Plateforme musicale personnelle &amp; communautaire</p>
            <h1 className="font-display font-extrabold text-4xl md:text-6xl leading-[1.05] tracking-tight">
              Votre musique.
              <br />
              <span className="gradient-text">Votre communauté.</span>
            </h1>
            <p className="mt-5 text-muted text-lg max-w-lg">
              SONORA réunit votre bibliothèque personnelle, un lecteur complet et un espace communautaire
              pour partager vos découvertes musicales.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="btn btn-accent text-base !px-7 !py-3">
                Créer un compte gratuit
              </Link>
              <Link href="/login" className="btn btn-ghost text-base !px-7 !py-3">
                J'ai déjà un compte
              </Link>
            </div>
            <p className="mt-4 text-xs text-muted">
              Fichiers audio importés par vos soins — respectez les droits d'auteur.
            </p>
          </div>

          {/* Mur de pochettes décoratif */}
          <div className="relative anim-fade" aria-hidden>
            <div className="grid grid-cols-4 gap-3 rotate-3 opacity-90">
              {SEEDS.map((s, i) => (
                <div key={s} className={i % 2 ? 'translate-y-4' : ''}>
                  <Cover src={null} seed={s} className="aspect-square w-full shadow-2xl" iconSize={22} />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-24">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-5 hover:border-accent/40 transition-colors">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3 text-white"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
                {f.icon}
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
