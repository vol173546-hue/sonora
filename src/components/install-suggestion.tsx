'use client';

import { useEffect, useState } from 'react';
import { Download, X, Music2 } from 'lucide-react';
import { canInstall, isStandalone, promptInstall, subscribeInstall } from '@/lib/pwa';

const DISMISS_KEY = 'sonora.install.dismissed';

/**
 * Suggestion d'installation façon Telegram : une carte discrète qui glisse
 * en bas de l'écran, proposant d'ajouter SONORA à l'écran d'accueil.
 * Disparaît définitivement après refus (« Plus tard ») et ne s'affiche pas
 * si l'app tourne déjà en standalone.
 */
export function InstallSuggestion() {
  const [available, setAvailable] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === '1';
    } catch { /* ignore */ }

    if (isStandalone() || dismissed) return;

    const unsub = subscribeInstall((ok) => setAvailable(ok));
    setAvailable(canInstall());
    return unsub;
  }, []);

  useEffect(() => {
    if (!available) return setVisible(false);
    // Petit délai : on laisse la page se poser avant de glisser la carte.
    const t = setTimeout(() => setVisible(true), 2500);
    return () => clearTimeout(t);
  }, [available]);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
  };

  const install = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') setVisible(false);
    // dismissed : on laisse la carte, l'utilisateur peut réessayer ou refermer.
  };

  return (
    <div
      className="fixed inset-x-4 bottom-24 z-[90] md:bottom-8 md:left-auto md:right-6 md:max-w-sm animate-slide-up"
      role="dialog"
      aria-label="Installer SONORA"
    >
      <div className="glass rounded-2xl p-4 shadow-xl border border-white/10 flex items-start gap-3">
        <div className="shrink-0 w-11 h-11 rounded-xl bg-gradient-to-br from-[#a385ff] to-[#e884f7] flex items-center justify-center">
          <Music2 size={20} className="text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display font-semibold text-sm">Installez SONORA</p>
          <p className="text-muted text-xs mt-0.5">
            Accédez à votre musique en un geste, comme une vraie application.
          </p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={install}
              className="btn-accent px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5"
            >
              <Download size={13} /> Installer
            </button>
            <button onClick={dismiss} className="btn-ghost px-3.5 py-1.5 text-xs">
              Plus tard
            </button>
          </div>
        </div>
        <button
          onClick={dismiss}
          aria-label="Fermer"
          className="shrink-0 text-muted hover:text-foreground transition-colors"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
