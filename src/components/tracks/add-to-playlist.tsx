'use client';

import { useEffect, useState } from 'react';
import { Plus, Check } from 'lucide-react';
import { PlaylistJSON } from '@/lib/types';
import { apiGet, apiPost } from '@/lib/fetcher';
import { toast } from '@/stores/toast';
import { Spinner } from '@/components/ui';

/** Liste « Ajouter à une playlist » (création rapide incluse). */
export function AddToPlaylistContent({ trackId, onDone }: { trackId: string; onDone: () => void }) {
  const [playlists, setPlaylists] = useState<PlaylistJSON[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    apiGet<{ own: PlaylistJSON[] }>('/api/playlists')
      .then((d) => setPlaylists(d.own))
      .catch(() => setPlaylists([]));
  }, []);

  const add = async (playlistId: string, name: string) => {
    setBusyId(playlistId);
    try {
      await apiPost(`/api/playlists/${playlistId}/tracks`, { trackId });
      toast(`Ajouté à « ${name} »`, 'success');
      onDone();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const createAndAdd = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const pl = await apiPost<PlaylistJSON>('/api/playlists', { name: newName.trim() });
      await apiPost(`/api/playlists/${pl.id}/tracks`, { trackId });
      toast(`Ajouté à « ${pl.name} »`, 'success');
      onDone();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  if (playlists === null) return <Spinner className="mx-auto my-6" />;

  return (
    <div className="flex flex-col gap-2">
      {playlists.map((p) => (
        <button
          key={p.id}
          className="menu-item !rounded-xl border border-line justify-between"
          disabled={busyId === p.id}
          onClick={() => add(p.id, p.name)}
        >
          <span className="truncate">{p.name}</span>
          <span className="text-xs text-muted">{p.trackCount} · {busyId === p.id ? '…' : '+'}</span>
        </button>
      ))}
      <div className="h-px bg-line my-1" />
      <div className="flex gap-2">
        <input
          className="input"
          placeholder="Nouvelle playlist…"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && createAndAdd()}
        />
        <button className="btn btn-accent btn-sm shrink-0" onClick={createAndAdd} disabled={creating || !newName.trim()}>
          {creating ? <Spinner size={14} /> : <Plus size={15} />}
        </button>
      </div>
    </div>
  );
}
