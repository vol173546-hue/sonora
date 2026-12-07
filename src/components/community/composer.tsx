'use client';

import { useEffect, useState } from 'react';
import { ListPlus, Music, Send } from 'lucide-react';
import { TrackJSON, PlaylistJSON } from '@/lib/types';
import { apiGet, apiPost } from '@/lib/fetcher';
import { toast } from '@/stores/toast';
import { Modal, Spinner } from '@/components/ui';

/** Compositeur de publication : texte + morceau ou playlist facultatif. */
export function Composer({ onPosted }: { onPosted: () => void }) {
  const [content, setContent] = useState('');
  const [attachOpen, setAttachOpen] = useState(false);
  const [attached, setAttached] = useState<{ kind: 'track' | 'playlist'; id: string; name: string } | null>(null);
  const [sending, setSending] = useState(false);

  const publish = async () => {
    if (!content.trim() && !attached) {
      toast("Écrivez quelque chose ou joignez une musique.", 'error');
      return;
    }
    setSending(true);
    try {
      await apiPost('/api/posts', {
        type: attached?.kind ?? 'text',
        content: content.trim(),
        trackId: attached?.kind === 'track' ? attached.id : undefined,
        playlistId: attached?.kind === 'playlist' ? attached.id : undefined,
      });
      setContent('');
      setAttached(null);
      toast('Publication partagée 🎉', 'success');
      onPosted();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="card p-4">
      <div className="flex gap-3">
        <textarea
          className="input min-h-[44px] resize-none"
          rows={2}
          placeholder="Partagez une découverte, une humeur musicale…"
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
      </div>
      <div className="flex items-center justify-between mt-3">
        <div className="flex items-center gap-2">
          <button className="chip" onClick={() => setAttachOpen(true)}>
            <ListPlus size={14} /> {attached ? attached.name : 'Joindre une musique'}
          </button>
          {attached && (
            <button className="text-xs text-muted hover:text-danger" onClick={() => setAttached(null)}>
              retirer
            </button>
          )}
        </div>
        <button className="btn btn-accent btn-sm" onClick={publish} disabled={sending}>
          {sending ? <Spinner size={14} /> : <><Send size={14} /> Publier</>}
        </button>
      </div>

      <AttachPicker open={attachOpen} onClose={() => setAttachOpen(false)} onPick={(a) => { setAttached(a); setAttachOpen(false); }} />
    </div>
  );
}

function AttachPicker({
  open, onClose, onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (a: { kind: 'track' | 'playlist'; id: string; name: string }) => void;
}) {
  const [tab, setTab] = useState<'track' | 'playlist'>('track');
  const [tracks, setTracks] = useState<TrackJSON[] | null>(null);
  const [playlists, setPlaylists] = useState<PlaylistJSON[] | null>(null);

  useEffect(() => {
    if (!open) return;
    if (tab === 'track' && tracks === null) {
      apiGet<{ items: TrackJSON[] }>('/api/tracks?limit=50').then((d) => setTracks(d.items)).catch(() => setTracks([]));
    }
    if (tab === 'playlist' && playlists === null) {
      apiGet<{ own: PlaylistJSON[] }>('/api/playlists').then((d) => setPlaylists(d.own)).catch(() => setPlaylists([]));
    }
  }, [open, tab, tracks, playlists]);

  return (
    <Modal open={open} onClose={onClose} title="Joindre à la publication" wide>
      <div className="flex gap-2 mb-4">
        <button className={`chip ${tab === 'track' ? 'chip-active' : ''}`} onClick={() => setTab('track')}>Mes morceaux</button>
        <button className={`chip ${tab === 'playlist' ? 'chip-active' : ''}`} onClick={() => setTab('playlist')}>Mes playlists</button>
      </div>
      <div className="flex flex-col gap-1 max-h-80 overflow-y-auto">
        {tab === 'track' &&
          (tracks === null ? (
            <Spinner className="mx-auto my-6" />
          ) : tracks.length === 0 ? (
            <p className="text-sm text-muted text-center py-6">Aucun morceau. Importez d'abord des fichiers audio.</p>
          ) : (
            tracks.map((t) => (
              <button key={t.id} className="menu-item !rounded-xl border border-line" onClick={() => onPick({ kind: 'track', id: t.id, name: t.title })}>
                <Music size={15} />
                <span className="truncate flex-1">{t.title} — {t.artist}</span>
              </button>
            ))
          ))}
        {tab === 'playlist' &&
          (playlists === null ? (
            <Spinner className="mx-auto my-6" />
          ) : playlists.filter((p) => p.visibility !== 'private').length === 0 ? (
            <p className="text-sm text-muted text-center py-6">
              Aucune playlist publique ou « par lien ». Modifiez d'abord la visibilité d'une playlist.
            </p>
          ) : (
            playlists.filter((p) => p.visibility !== 'private').map((pl) => (
              <button key={pl.id} className="menu-item !rounded-xl border border-line" onClick={() => onPick({ kind: 'playlist', id: pl.id, name: pl.name })}>
                <ListPlus size={15} />
                <span className="truncate flex-1">{pl.name} ({pl.trackCount})</span>
              </button>
            ))
          ))}
      </div>
    </Modal>
  );
}
