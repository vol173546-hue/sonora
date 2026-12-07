'use client';

import { useEffect, useState } from 'react';
import { Send, CheckCircle2, Music2 } from 'lucide-react';
import { TelegramStatus } from '@/lib/types';
import { apiGet, apiPost } from '@/lib/fetcher';
import { toast } from '@/stores/toast';

const DISMISS_KEY = 'sonora.tgGate.dismissed';
const CYBER_DONE_KEY = 'sonora.tgGate.cyberDone';
const STEP2_SEEN_KEY = 'sonora.tgGate.step2Seen';

const cyberAlreadyDone = (): boolean => {
  try {
    return localStorage.getItem(CYBER_DONE_KEY) === '1';
  } catch {
    return false;
  }
};

/** L'étape 2 s'affiche automatiquement une seule fois par navigateur :
 * le serveur ne peut pas savoir si le bot Cyber (tierce partie) a été démarré. */
const step2AlreadySeen = (): boolean => {
  try {
    return localStorage.getItem(STEP2_SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Écran de connexion Telegram — deux étapes simples :
 * 1. Bot SONORA : relie le compte (appuyer sur Démarrer).
 * 2. Bot Cyber : active la recherche de musiques (appuyer sur Démarrer).
 */
export function ConnectGate() {
  const [state, setState] = useState<'loading' | 'off' | 'step1' | 'waiting1' | 'step2'>('loading');
  const [sonoraLink, setSonoraLink] = useState<string | null>(null);
  const [cyberLink, setCyberLink] = useState<string | null>(null);
  const [cyberBotUsername, setCyberBotUsername] = useState<string | null>(null);

  useEffect(() => {
    apiGet<TelegramStatus>('/api/telegram/status')
      .then((s) => {
        setCyberBotUsername(s.cyberBotUsername || null);
        if (!s.configured) setState('off');
        else if (s.linked && (cyberAlreadyDone() || step2AlreadySeen())) setState('off'); // tout est déjà fait
        else if (s.linked) {
          try { localStorage.setItem(STEP2_SEEN_KEY, '1'); } catch { /* ignoré */ }
          setState('step2'); // relié mais bot Cyber pas encore ouvert (une seule fois)
        }
        else if (localStorage.getItem(DISMISS_KEY) === '1') setState('off');
        else setState('step1');
      })
      .catch(() => setState('off'));
  }, []);

  /* Étape 1 en attente : détection automatique de la liaison. */
  useEffect(() => {
    if (state !== 'waiting1') return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (cancelled) return;
      try {
        const s = await apiGet<TelegramStatus>('/api/telegram/status');
        if (s.linked) {
          if (cyberAlreadyDone() || step2AlreadySeen()) {
            setState('off');
          } else {
            try { localStorage.setItem(STEP2_SEEN_KEY, '1'); } catch { /* ignoré */ }
            toast('Telegram connecté ✅', 'success');
            setState('step2');
          }
          return;
        }
      } catch {
        /* réseau : on retente */
      }
      timer = setTimeout(tick, 2500);
    };
    timer = setTimeout(tick, 2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [state]);

  if (state === 'loading' || state === 'off') return null;

  const openSonoraBot = async () => {
    const win = window.open('about:blank', '_blank');
    try {
      const res = await apiPost<{ deepLink: string; cyberDeepLink: string | null }>('/api/telegram/link');
      setSonoraLink(res.deepLink);
      setCyberLink(res.cyberDeepLink);
      if (win && !win.closed) win.location.href = res.deepLink;
      else window.open(res.deepLink, '_blank', 'noopener');
      setState('waiting1');
    } catch (e: any) {
      try {
        win?.close();
      } catch {
        /* ignoré */
      }
      toast(e.message, 'error');
    }
  };

  const openCyberBot = () => {
    const url = cyberLink || (cyberBotUsername ? `https://t.me/${cyberBotUsername}` : null);
    if (url) window.open(url, '_blank', 'noopener');
    try {
      localStorage.setItem(CYBER_DONE_KEY, '1'); // mémorisé : ne se réaffichera plus
    } catch {
      /* ignoré */
    }
    finish();
  };

  const finish = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignoré */
    }
    setState('off');
  };

  const Step = ({ n, label, done }: { n: number; label: string; done?: boolean }) => (
    <div className="flex items-center gap-3 text-left text-sm bg-raised rounded-xl p-3 border border-line">
      <span
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
          done ? 'text-white' : 'text-accent'
        }`}
        style={done ? { background: 'var(--ok)' } : { background: 'color-mix(in srgb, var(--accent) 15%, transparent)' }}
      >
        {done ? <CheckCircle2 size={15} /> : n}
      </span>
      <span className={done ? 'text-muted line-through' : ''}>{label}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="relative card w-full max-w-md p-7 text-center flex flex-col items-center gap-5 anim-fade-up">
        {state === 'waiting1' ? (
          <>
            <span
              className="w-16 h-16 rounded-full flex items-center justify-center text-white animate-pulse shrink-0"
              style={{ background: 'linear-gradient(135deg, #229ED9, #1c7fb0)' }}
            >
              <Send size={28} />
            </span>
            <div>
              <p className="font-display font-semibold text-lg">Appuyez sur Démarrer dans Telegram</p>
              <p className="text-sm text-muted mt-1.5">
                Telegram s'est ouvert sur le bot SONORA. Dès que vous aurez appuyé, la suite se fera
                toute seule — cette fenêtre se mettra à jour.
              </p>
            </div>
            {sonoraLink && (
              <a href={sonoraLink} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                <Send size={14} /> Rouvrir Telegram
              </a>
            )}
            <button className="text-xs text-muted hover:text-ink underline" onClick={finish}>
              Plus tard
            </button>
          </>
        ) : (
          <>
            <span
              className="w-16 h-16 rounded-full flex items-center justify-center text-white shrink-0"
              style={{ background: 'linear-gradient(135deg, #229ED9, #1c7fb0)' }}
            >
              <Send size={28} />
            </span>
            <div>
              <p className="font-display font-semibold text-xl">Bienvenue sur SONORA 👋</p>
              <p className="text-sm text-muted mt-1.5">
                Connectez Telegram pour recevoir vos musiques. Deux petites étapes, une minute :
              </p>
            </div>
            <div className="w-full flex flex-col gap-2">
              <Step n={1} label="Bot SONORA — reliez votre compte (appuyez sur Démarrer)" done={state === 'step2'} />
              <Step n={2} label="Bot Cyber — activez la recherche de musiques (appuyez sur Démarrer)" />
            </div>
            {state === 'step1' ? (
              <button className="btn btn-accent w-full justify-center" onClick={openSonoraBot}>
                <Send size={16} /> Étape 1 — Se connecter
              </button>
            ) : (
              <button className="btn btn-accent w-full justify-center" onClick={openCyberBot}>
                <Music2 size={16} /> Étape 2 — Activer le bot Cyber
              </button>
            )}
            <button className="text-xs text-muted hover:text-ink underline" onClick={finish}>
              {state === 'step2' ? 'Terminer' : 'Passer pour l’instant'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
