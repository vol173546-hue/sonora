'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Play, Shuffle, Save, Link2 } from 'lucide-react';
import { PlaylistJSON, TrackJSON } from '@/lib/types';
import { apiGet, apiPost, apiDelete } from '@/lib/fetcher';
import { Spinner, Cover, EmptyState } from '@/components/ui';
import { TrackList } from '@/components/tracks/track-list';
import { usePlayer } from '@/stores/player';
import { fmtTime } from '@/lib/format';
import { toast } from '@/stores/toast';

/** Vue publique d'une playlist via lien de partage. */
export default function SharePlaylistPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<{ playlist: PlaylistJSON; tracks: TrackJSON[] } | null>(null);
  const [notFound, setNotFound] = useState(false);
  const p = usePlayer.getState();

  useEffect(() => {
    apiGet<{ playlist: PlaylistJSON; tracks: TrackJSON[] }>(`/api/playlists/slug/${slug}`)
      .then(setData)
      .catch(() => setNotFound(true));
  }, [slug]);

  if (notFound) return <EmptyState icon={<Link2 size={36} />} title="Lien invalide ou playlist privée" />;
  if (!data) return <Spinner className="mx-auto my-24" size={26} />;

  const { playlist, tracks } = data;
  const totalDur = playlist.totalDuration || tracks.reduce((s, t) => s + t.durationSec, 0);

  const toggleSave = async () => {
    try {
      if (playlist.isSaved) {
        await apiDelete(`/api/playlists/${playlist.id}/save`);
        setData({ ...data, playlist: { ...playlist, isSaved: false } });
        toast('Retirée de votre bibliothèque', 'success');
      } else {
        await apiPost(`/api/playlists/${playlist.id}/save`);
        setData({ ...data, playlist: { ...playlist, isSaved: true } });
        toast('Playlist enregistrée', 'success');
      }
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-6 anim-fade-up">
      <header className="flex flex-col md:flex-row items-center md:items-end gap-5">
        <Cover src={playlist.coverUrl} seed={playlist.id + playlist.name} className="w-40 h-40 md:w-48 md:h-48 shadow-2xl" rounded="rounded-2xl" iconSize={48} />
        <div className="text-center md:text-left">
          <p className="text-xs uppercase tracking-widest text-muted">Playlist partagée</p>
          <h1 className="font-display font-extrabold text-3xl md:text-4xl">{playlist.name}</h1>
          {playlist.description && <p className="text-sm text-muted mt-1 max-w-xl">{playlist.description}</p>}
          <p className="text-sm text-muted mt-1">
            par <a className="hover:underline" href={`/u/${playlist.ownerUsername}`}>@{playlist.ownerUsername}</a>
            {' · '}{playlist.trackCount} morceaux · {fmtTime(totalDur)}
          </p>
          <div className="flex flex-wrap justify-center md:justify-start gap-2 mt-4">
            <button className="btn btn-accent" disabled={tracks.length === 0}
              onClick={() => p.playQueue(tracks, 0, playlist.name)}>
              <Play size={16} fill="currentColor" /> Lire
            </button>
            <button className="btn btn-ghost" disabled={tracks.length < 2}
              onClick={() => { usePlayer.setState({ shuffle: true }); p.playQueue(tracks, Math.floor(Math.random() * tracks.length), playlist.name); }}>
              <Shuffle size={16} /> Aléatoire
            </button>
            <button className="btn btn-ghost" onClick={toggleSave}>
              <Save size={16} /> {playlist.isSaved ? 'Enregistrée' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </header>
      <TrackList tracks={tracks} label={playlist.name} options={{ showAlbum: true }} />
    </div>
  );
}
