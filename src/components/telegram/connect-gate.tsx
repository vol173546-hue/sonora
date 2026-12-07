'use client';

import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { TelegramStatus } from '@/lib/types';
import { apiGet, apiPost } from '@/lib/fetcher';
import { toast } from '@/stores/toast';

const DISMISS_KEY = 'sonora.tgGate.dismissed';

/**
 * Écran de connexion Telegram affiché plein écran dès l'arrivée dans
 * l'application (après connexion / inscription) tant que le compte n'est
 * pas lié — masquable via « Passer pour l'instant ».
 */
export function ConnectGate() {
  const [state, setState] = useState<'loading' | 'off' | 'show' | 'waiting'>('loading');
  const [deepLink, setDeepLink] = useState<string | null>(null);

  useEffect(() => {
    apiGet<TelegramStatus>('/api/telegram/status')
      .then((s) => {
        if (!s.configured || s.linked) setState('off');
        else if (localStorage.getItem(DISMISS_KEY) === '1') setState('off');
        else setState('show');
      })
      .catch(() => setState('off'));
  }, []);

  /* Pendant l'attente : détection automatique de la liaison. */
  useEffect(() => {
    if (state !== 'waiting') return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (cancelled) return;
      try {
        const s = await apiGet<TelegramStatus>('/api/telegram/status');
        if (s.linked) {
          setState('off');
          toast('Compte Telegram connecté 🎉', 'success');
          return;
        }
      } catch {
        /* réseau : on retente */
      }
      timer = setTimeout(tick, 2500);
    };
    timer = setTimeout(tick, 2500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [state]);

  if (state === 'loading' || state === 'off') return null;

  const connect = async () => {
    // Ouvre l'onglet dans le geste utilisateur pour contourner les bloqueurs de pop-up.
    const win = window.open('about:blank', '_blank');
    try {
      const res = await apiPost<{ deepLink: string }>('/api/telegram/link');
      setDeepLink(res.deepLink);
      if (win && !win.closed) win.location.href = res.deepLink;
      else window.open(res.deepLink, '_blank', 'noopener');
      setState('waiting');
    } catch (e: any) {
      try {
        win?.close();
      } catch {
        /* ignoré */
      }
      toast(e.message, 'error');
    }
  };

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setState('off');
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="relative card w-full max-w-md p-7 text-center flex flex-col items-center gap-5 anim-fade-up">
        {state === 'waiting' ? (
          <>
            <span
              className="w-16 h-16 rounded-full flex items-center justify-center text-white animate-pulse shrink-0"
              style={{ background: 'linear-gradient(135deg, #229ED9, #1c7fb0)' }}
            >
              <Send size={28} />
            </span>
            <div>
              <p className="font-display font-semibold text-lg">Appuyez sur DÉMARRER dans Telegram</p>
              <p className="text-sm text-muted mt-1.5">
                Telegram s'est ouvert sur le bot SONORA. La connexion se termine automatiquement
                dès que vous avez appuyé — cette page se mettra à jour toute seule.
              </p>
            </div>
            {deepLink && (
              <a href={deepLink} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                <Send size={14} /> Rouvrir Telegram
              </a>
            )}
            <button className="text-xs text-muted hover:text-ink underline" onClick={dismiss}>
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
              <p className="font-display font-semibold text-xl">Connectez votre compte Telegram</p>
              <p className="text-sm text-muted mt-1.5">
                Recherchez des musiques et recevez-les dans le bot, ou transférez-y vos fichiers
                audio : tout arrive dans votre bibliothèque SONORA.
              </p>
            </div>
            <button className="btn btn-accent w-full justify-center" onClick={connect}>
              <Send size={16} /> Se connecter avec Telegram
            </button>
            <button className="text-xs text-muted hover:text-ink underline" onClick={dismiss}>
              Passer pour l'instant
            </button>
          </>
        )}
      </div>
    </div>
  );
}
