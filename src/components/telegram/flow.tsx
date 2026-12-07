'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, Copy, Check, AlertTriangle, Unlink, ExternalLink, Loader2 } from 'lucide-react';
import { TelegramStatus } from '@/lib/types';
import { apiGet, apiPost, apiDelete } from '@/lib/fetcher';
import { Spinner } from '@/components/ui';
import { toast } from '@/stores/toast';
import { useSession } from '@/hooks/use-session';

interface LinkInfo {
  token: string;
  deepLink: string;
  expiresAt: number;
  /** true si Telegram a été ouvert automatiquement au clic sur « Connecter ». */
  autoOpened: boolean;
}

/** Flux complet de connexion Telegram : bouton unique, ouverture du bot, liaison automatique. */
export function TelegramFlow() {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [link, setLink] = useState<LinkInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const linkRef = useRef<LinkInfo | null>(null);
  linkRef.current = link;
  const { refresh } = useSession();

  const load = async () => {
    try {
      const s = await apiGet<TelegramStatus>('/api/telegram/status');
      setStatus(s);
      // Reprise : un code est en attente (page rechargée pendant la liaison)
      if (!s.linked && s.configured && s.pendingToken && !linkRef.current && s.botUsername) {
        setLink({
          token: s.pendingToken.token,
          expiresAt: s.pendingToken.expiresAt,
          deepLink: `https://t.me/${s.botUsername}?start=${s.pendingToken.token}`,
          autoOpened: false,
        });
      }
    } catch {
      setStatus(null);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Attente active : tant que la liaison n'est pas confirmée, on interroge le serveur. */
  useEffect(() => {
    if (!link) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (cancelled) return;
      try {
        const s = await apiGet<TelegramStatus>('/api/telegram/status');
        if (s.linked) {
          setLink(null);
          setShowManual(false);
          setStatus(s);
          toast('Compte Telegram connecté', 'success');
          refresh();
          return;
        }
        if (Date.now() > (linkRef.current?.expiresAt ?? 0)) {
          setLink(null);
          setStatus(s);
          toast('Code de connexion expiré — relancez la connexion', 'error');
          return;
        }
      } catch {
        /* erreur réseau passagère : on retente */
      }
      if (!cancelled) timer = setTimeout(tick, 2500);
    };
    timer = setTimeout(tick, 2500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);

  if (status === null) return <Spinner className="mx-auto my-16" />;

  /* 1. Bot non configuré sur le serveur */
  if (!status.configured) {
    return (
      <div className="card p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="text-muted mt-0.5 shrink-0" />
          <div className="text-sm flex flex-col gap-3">
            <p>
              Le bot Telegram n'est <strong>pas configuré</strong> sur ce serveur. L'import manuel
              (page <a href="/upload" className="gradient-text font-semibold">Importer</a>) reste entièrement fonctionnel.
            </p>
            <div>
              <p className="font-semibold mb-1">Pour l'activer, l'administrateur doit :</p>
              <ol className="list-decimal ml-5 space-y-1 text-muted">
                <li>Copier le token du bot (depuis <code className="text-xs bg-raised px-1 rounded">@BotFather</code>) dans <code className="text-xs bg-raised px-1 rounded">.env</code> : <code className="text-xs bg-raised px-1 rounded">TELEGRAM_BOT_TOKEN</code></li>
                <li>Renseigner <code className="text-xs bg-raised px-1 rounded">TELEGRAM_BOT_USERNAME</code> (nom du bot sans @)</li>
                <li>Démarrer le worker : <code className="text-xs bg-raised px-1 rounded">npm run telegram:poll</code> (local) ou configurer le webhook <code className="text-xs bg-raised px-1 rounded">/api/telegram/webhook</code> (production)</li>
              </ol>
            </div>
            <p className="text-xs text-muted">
              Important : un bot ne peut pas lire les messages privés d'un autre bot. Pour importer un fichier
              reçu de votre bot de recherche, transférez-le simplement au bot SONORA.
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* 2. Déjà connecté */
  if (status.linked && !link) {
    return (
      <div className="flex flex-col gap-4">
        <div className="card p-5 flex items-center gap-4">
          <span className="w-11 h-11 rounded-full flex items-center justify-center text-white shrink-0" style={{ background: 'linear-gradient(135deg, #229ED9, #1c7fb0)' }}>
            <Send size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-sm flex items-center gap-1.5">
              Compte lié <Check size={15} className="text-ok" />
            </p>
            <p className="text-sm text-muted truncate">
              {status.telegramUsername ? `@${status.telegramUsername}` : 'Compte Telegram'}
            </p>
          </div>
          <button
            className="btn btn-danger btn-sm"
            onClick={async () => {
              if (!confirm('Délier votre compte Telegram ?')) return;
              await apiDelete('/api/telegram/link');
              setLink(null);
              await load();
              await refresh();
              toast('Compte Telegram délié', 'success');
            }}
          >
            <Unlink size={14} /> Délier
          </button>
        </div>

        <div className="card p-5 text-sm flex flex-col gap-2">
          <p className="font-semibold">Importer des musiques</p>
          <ol className="list-decimal ml-5 space-y-1.5 text-muted">
            <li>Ouvrez Telegram et retrouvez <strong>@{status.botUsername}</strong></li>
            <li>
              Depuis votre bot de recherche : ouvrez la musique reçue, appuyez sur <strong>Partager / Transférer</strong>,
              choisissez <strong>@{status.botUsername}</strong>
            </li>
            <li>Le fichier est ajouté automatiquement à votre bibliothèque SONORA (titre, artiste et pochette extraits)</li>
          </ol>
          <p className="text-xs text-muted flex items-center gap-1.5 mt-1">
            <AlertTriangle size={13} />
            Limite de l'API Telegram : fichiers de 20 Mo maximum via le bot. Au-delà, utilisez l'import manuel.
          </p>
        </div>
      </div>
    );
  }

  /* 3. Non connecté */

  /* Bouton unique : génère le jeton puis ouvre directement Telegram sur le bot. */
  const connect = async () => {
    setLoading(true);
    // Ouvre l'onglet immédiatement (dans le geste utilisateur) pour contourner les bloqueurs de pop-up.
    const win = window.open('about:blank', '_blank');
    try {
      const res = await apiPost<{ token: string; deepLink: string; expiresAt: number }>('/api/telegram/link');
      setLink({ ...res, autoOpened: true });
      if (win && !win.closed) {
        win.location.href = res.deepLink;
      } else {
        window.open(res.deepLink, '_blank', 'noopener');
      }
    } catch (e: any) {
      try { win?.close(); } catch { /* ignoré */ }
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  /* Écran d'attente : Telegram est ouvert, l'utilisateur doit appuyer sur DÉMARRER. */
  if (link) {
    return (
      <div className="flex flex-col gap-4">
        <div className="card p-6 flex flex-col items-center text-center gap-3">
          <span className="relative w-14 h-14 rounded-full flex items-center justify-center text-white" style={{ background: 'linear-gradient(135deg, #229ED9, #1c7fb0)' }}>
            <Send size={24} />
            <span className="absolute inset-0 rounded-full animate-ping opacity-30" style={{ background: 'linear-gradient(135deg, #229ED9, #1c7fb0)' }} />
          </span>
          <div>
            <p className="font-semibold flex items-center justify-center gap-2">
              En attente de Telegram <Loader2 size={15} className="animate-spin text-muted" />
            </p>
            <p className="text-sm text-muted mt-1">
              Telegram s'est ouvert sur <strong>@{status.botUsername}</strong>. Appuyez sur
              <strong> DÉMARRER</strong> : la connexion avec SONORA se fait automatiquement et cette
              page se met à jour toute seule.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a href={link.deepLink} target="_blank" rel="noreferrer" className="btn btn-accent btn-sm">
              <ExternalLink size={13} /> Rouvrir Telegram
            </a>
            <button className="btn btn-ghost btn-sm" onClick={() => { setLink(null); setShowManual(false); }}>
              Annuler
            </button>
          </div>
        </div>

        <div className="card p-4 text-sm">
          <button className="flex items-center gap-1.5 text-muted hover:text-ink transition-colors" onClick={() => setShowManual((v) => !v)}>
            <AlertTriangle size={14} />
            Telegram ne s'est pas ouvert ? Connexion manuelle
          </button>
          {showManual && (
            <ol className="list-decimal ml-5 space-y-2 mt-3">
              <li>
                Ouvrez <a href={link.deepLink} target="_blank" rel="noreferrer" className="gradient-text font-semibold">@{status.botUsername}</a> dans Telegram, ou cherchez-le dans la recherche.
              </li>
              <li>
                Envoyez-lui ce message :
                <div className="mt-1.5 flex items-center gap-2">
                  <code className="bg-raised rounded-xl px-3 py-2 font-mono text-xs select-all flex-1 truncate">/start {link.token}</code>
                  <button
                    className="btn btn-ghost btn-sm shrink-0"
                    onClick={async () => {
                      await navigator.clipboard.writeText(`/start ${link.token}`);
                      toast('Message copié', 'success');
                    }}
                  >
                    <Copy size={13} /> Copier
                  </button>
                </div>
              </li>
              <li>La liaison est immédiate — cette page se mettra à jour automatiquement.</li>
            </ol>
          )}
        </div>
      </div>
    );
  }

  /* Écran initial : un seul bouton de connexion. */
  return (
    <div className="flex flex-col gap-4">
      <div className="card p-5 flex items-center gap-4">
        <span className="w-11 h-11 rounded-full flex items-center justify-center text-white shrink-0" style={{ background: 'linear-gradient(135deg, #229ED9, #1c7fb0)' }}>
          <Send size={20} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">Connecter votre compte Telegram</p>
          <p className="text-sm text-muted">
            Importez en un geste les fichiers audio que vous recevez sur Telegram.
          </p>
        </div>
      </div>

      <button className="btn btn-accent self-start" onClick={connect} disabled={loading}>
        {loading ? <Spinner size={15} /> : <><Send size={15} /> Se connecter avec Telegram</>}
      </button>
      <p className="text-xs text-muted -mt-2">
        Vous serez redirigé vers <strong>@{status.botUsername}</strong> : appuyez sur <strong>DÉMARRER</strong>,
        la liaison est automatique (code sécurisé à usage unique, valable 24 h).
      </p>

      <div className="card p-5 text-sm text-muted flex flex-col gap-2">
        <p className="font-semibold text-ink">Comment ça marche ensuite ?</p>
        <p>
          Une fois le compte lié, <strong>transférez</strong> n'importe quel fichier audio au bot
          (@{status.botUsername}) : il est importé dans votre bibliothèque SONORA avec ses métadonnées.
        </p>
        <p className="text-xs">
          Note technique : un bot Telegram ne peut pas lire les conversations privées d'un autre bot.
          Le transfert vers le bot SONORA est donc le mécanisme officiel d'import.
        </p>
      </div>
    </div>
  );
}
