'use client';

import { useEffect, useState } from 'react';
import { Send, Copy, Link2, Check, AlertTriangle, Unlink, MessageSquare } from 'lucide-react';
import { TelegramStatus } from '@/lib/types';
import { apiGet, apiPost, apiDelete } from '@/lib/fetcher';
import { Spinner } from '@/components/ui';
import { toast } from '@/stores/toast';
import { useSession } from '@/hooks/use-session';

/** Flux complet de connexion Telegram : état, génération de code, instructions, déconnexion. */
export function TelegramFlow() {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [link, setLink] = useState<{ deepLink: string; token: string; expiresAt: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const { refresh } = useSession();

  const load = () => apiGet<TelegramStatus>('/api/telegram/status').then(setStatus).catch(() => setStatus(null));

  useEffect(() => { load(); }, []);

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
                <li>Créer un bot avec <code className="text-xs bg-raised px-1 rounded">@BotFather</code> sur Telegram</li>
                <li>Renseigner <code className="text-xs bg-raised px-1 rounded">TELEGRAM_BOT_TOKEN</code> et <code className="text-xs bg-raised px-1 rounded">TELEGRAM_BOT_USERNAME</code> dans le fichier <code className="text-xs bg-raised px-1 rounded">.env</code></li>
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
  if (status.linked) {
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

  /* 3. Non connecté → génération du code */
  const generate = async () => {
    setLoading(true);
    try {
      const res = await apiPost<{ deepLink: string; token: string; expiresAt: number }>('/api/telegram/link');
      setLink(res);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-5 flex items-center gap-4">
        <span className="w-11 h-11 rounded-full flex items-center justify-center text-white shrink-0" style={{ background: 'linear-gradient(135deg, #229ED9, #1c7fb0)' }}>
          <Send size={20} />
        </span>
        <div className="flex-1">
          <p className="font-semibold text-sm">Connecter votre compte Telegram</p>
          <p className="text-sm text-muted">Liaison sécurisée par code à usage unique, valable 24 h.</p>
        </div>
      </div>

      {!link ? (
        <button className="btn btn-accent self-start" onClick={generate} disabled={loading}>
          {loading ? <Spinner size={15} /> : <><Link2 size={15} /> Générer mon code de connexion</>}
        </button>
      ) : (
        <div className="card p-5 flex flex-col gap-4">
          <p className="text-sm font-semibold">Trois étapes :</p>
          <ol className="list-decimal ml-5 space-y-2 text-sm">
            <li>
              Ouvrez ce lien dans Telegram (ou cherchez <strong>@{status.botUsername}</strong>) :
              <div className="flex items-center gap-2 mt-1.5">
                <a href={link.deepLink} target="_blank" rel="noreferrer" className="btn btn-accent btn-sm">
                  <Send size={13} /> Ouvrir dans Telegram
                </a>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(link.token);
                    toast('Code copié', 'success');
                  }}
                >
                  <Copy size={13} /> Copier le code
                </button>
              </div>
            </li>
            <li>
              Envoyez ce message au bot :
              <div className="mt-1.5 bg-raised rounded-xl px-3 py-2 font-mono text-xs select-all">/start {link.token}</div>
            </li>
            <li>Revenez ici — la liaison est immédiate.</li>
          </ol>
          <button className="btn btn-ghost btn-sm self-start" onClick={load}>
            <MessageSquare size={14} /> J'ai envoyé le code — vérifier
          </button>
        </div>
      )}

      <div className="card p-5 text-sm text-muted flex flex-col gap-2">
        <p className="font-semibold text-ink">Comment ça marche ensuite ?</p>
        <p>
          Une fois le compte lié, <strong>transférez</strong> n'importe quel fichier audio au bot
          (@{status.botUsername}) : il est importé dans votre bibliothèque SONORA avec ses métadonnées.
        </p>
        <p className="text-xs">
          Note technique : un bot Telegram ne peut pas lire les conversations privées d'un autre bot.
          Le transfert manuel vers le bot SONORA est donc le mécanisme officiel d'import.
        </p>
      </div>
    </div>
  );
}
