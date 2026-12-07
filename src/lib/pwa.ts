'use client';

/**
 * PWA — gestion centralisée de l'installation.
 *
 * Le navigateur n'émet `beforeinstallprompt` que s'il juge l'app installable
 * (manifest + service worker + contexte sécurisé). On capture l'événement une
 * seule fois au chargement de n'importe quelle page, puis tout le reste de
 * l'app s'abonne ici pour proposer l'installation au bon moment.
 */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<(available: boolean) => void>();

let initialized = false;

/** À appeler une fois (idempotent) pour capturer les événements d'installation. */
export function initInstallCapture() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn(true));
  });

  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((fn) => fn(false));
  });
}

/** true si le navigateur peut installer l'app maintenant. */
export function canInstall(): boolean {
  return deferred !== null;
}

/** Affiche la boîte de dialogue d'installation native. Retourne le choix de l'utilisateur. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable';
  const event = deferred;
  deferred = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  listeners.forEach((fn) => fn(false));
  return outcome;
}

/** S'abonne aux changements de disponibilité de l'installation. */
export function subscribeInstall(fn: (available: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** L'app tourne-t-elle déjà comme application installée (standalone) ? */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true // iOS Safari
  );
}
