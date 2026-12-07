'use client';

import { useEffect } from 'react';

/** Enregistre le service worker (lecture hors ligne des morceaux déjà joués)
 *  et vérifie périodiquement les mises à jour (app installée laissée ouverte). */
export function SwRegister() {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    let reg: ServiceWorkerRegistration | null = null;
    const onLoad = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((r) => {
          reg = r;
        })
        .catch(() => {
          /* hors-ligne ou contexte non sécurisé : silencieux */
        });
    };
    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad);

    // Une PWA musicale reste ouverte des heures : on cherche une nouvelle
    // version du SW toutes les heures (skipWaiting + claim font le reste).
    const timer = setInterval(() => reg?.update().catch(() => {}), 3600_000);

    return () => {
      window.removeEventListener('load', onLoad);
      clearInterval(timer);
    };
  }, []);

  return null;
}
