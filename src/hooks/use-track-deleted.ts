'use client';

import { useEffect, useRef } from 'react';

/**
 * Écoute les suppressions de morceaux (évt `sonora:track-deleted` émis par le menu morceau)
 * et retire immédiatement le morceau d'une liste locale — sans attendre un rechargement.
 */
export function useTrackDeleted(onDelete: (trackId: string) => void) {
  const cb = useRef(onDelete);
  cb.current = onDelete;
  useEffect(() => {
    const h = (e: Event) => cb.current((e as CustomEvent<string>).detail);
    window.addEventListener('sonora:track-deleted', h);
    return () => window.removeEventListener('sonora:track-deleted', h);
  }, []);
}
