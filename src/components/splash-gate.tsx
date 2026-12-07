'use client';

import { useEffect, useState } from 'react';
import { Logo } from '@/components/ui';

const KEY = 'sonora.splash.v1';
const VISIBLE_MS = 2300; // écran plein
const FADE_MS = 600; // fondu de sortie

/**
 * Écran de lancement (splash) — logo + nom avec motion design, ~3 s au total.
 * Affiché une fois par session de l'app (chaque démarrage du WebView relance
 * la session) ; un simple rechargement de page dans le navigateur ne le
 * réaffiche pas.
 */
export function SplashGate() {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(KEY) === '1';
    } catch {
      /* stockage indisponible : on affiche quand même */
    }
    if (seen) {
      setPhase('done');
      return;
    }
    const t1 = setTimeout(() => setPhase('fading'), VISIBLE_MS);
    const t2 = setTimeout(() => {
      setPhase('done');
      try {
        sessionStorage.setItem(KEY, '1');
      } catch {
        /* ignoré */
      }
    }, VISIBLE_MS + FADE_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      className="splash fixed inset-0 z-[200] flex flex-col items-center justify-center gap-7"
      style={{
        background: 'var(--bg)',
        opacity: phase === 'fading' ? 0 : 1,
        transition: `opacity ${FADE_MS}ms ease`,
        pointerEvents: phase === 'fading' ? 'none' : 'auto',
      }}
      aria-hidden
    >
      {/* Halo animé derrière le logo */}
      <div className="splash-halo pointer-events-none absolute w-[22rem] h-[22rem] rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }} />

      <div className="splash-logo relative">
        <Logo size={64} withText={false} />
      </div>

      <div className="flex flex-col items-center gap-3">
        <h1 className="font-display font-extrabold text-3xl tracking-tight splash-title">SONORA</h1>
        <p className="text-xs uppercase tracking-[0.3em] text-muted splash-sub">Votre musique, votre bibliothèque</p>
      </div>

      {/* Barre de progression */}
      <div className="w-40 h-[3px] rounded-full bg-raised overflow-hidden">
        <div className="splash-bar h-full rounded-full"
          style={{ background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }} />
      </div>
    </div>
  );
}
