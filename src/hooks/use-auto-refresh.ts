'use client';

import { useEffect, useRef } from 'react';

/**
 * Ré-exécute le callback quand l'onglet redevient visible (retour sur l'app)
 * et périodiquement tant que la page est visible (optionnel).
 * Utile pour capter ce qui arrive côté serveur (ex. imports Telegram) sans rechargement.
 */
export function useAutoRefresh(refresh: () => void, intervalMs?: number) {
  const cb = useRef(refresh);
  cb.current = refresh;
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') cb.current();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    let timer: ReturnType<typeof setInterval> | undefined;
    if (intervalMs) {
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') cb.current();
      }, intervalMs);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      if (timer) clearInterval(timer);
    };
  }, [intervalMs]);
}
