'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Play, Shuffle } from 'lucide-react';
import { TrackJSON, Paged } from '@/lib/types';
import { apiGet } from '@/lib/fetcher';
import { Spinner, Cover, EmptyState } from '@/components/ui';
import { TrackList } from '@/components/tracks/track-list';
import { usePlayer } from '@/stores/player';
import { useTrackDeleted } from '@/hooks/use-track-deleted';
import { fmtTime } from '@/lib/format';

function decodeKey(key: string): { artist: string; album: string } {
  const [artist, album] = decodeURIComponent(key).split('::');
  return { artist: artist || '', album: album || '' };
}

export function AlbumDetail({ kind }: { kind: 'album' | 'artist' }) {
  const params = useParams<{ key: string }>();
  const key = params.key;
  const decoded = decodeKey(key);
  const [tracks, setTracks] = useState<TrackJSON[] | null>(null);
  const p = usePlayer.getState();

  useEffect(() => {
    const sp = new URLSearchParams({ limit: '500', sort: kind === 'album' ? 'album' : 'artist' });
    if (kind === 'album') {
      sp.set('album', decoded.album);
      if (decoded.artist) sp.set('artist', decoded.artist);
    } else {
      sp.set('artist', key);
    }
    apiGet<Paged<TrackJSON>>(`/api/tracks?${sp.toString()}`)
      .then((d) => setTracks(d.items))
      .catch(() => setTracks([]));
  }, [key, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  // Suppression instantanée dans la liste affichée.
  useTrackDeleted((id) => setTracks((prev) => (prev ? prev.filter((t) => t.id !== id) : prev)));

  if (tracks === null) return <Spinner className="mx-auto my-24" size={26} />;

  const name = kind === 'album' ? decoded.album : key;
  const subtitle = kind === 'album' ? decoded.artist : `${tracks.length} morceau${tracks.length > 1 ? 'x' : ''}`;
  const totalDur = tracks.reduce((s, t) => s + t.durationSec, 0);
  const coverTrack = tracks.find((t) => t.hasCover);

  return (
    <div className="flex flex-col gap-6 anim-fade-up">
      <Link href={`/library?tab=${kind === 'album' ? 'albums' : 'artists'}`} className="text-sm text-muted hover:text-ink inline-flex items-center gap-1 w-fit">
        <ArrowLeft size={15} /> Bibliothèque
      </Link>

      <header className="flex flex-col md:flex-row items-center md:items-end gap-5">
        <Cover src={coverTrack ? coverTrack.coverUrl : null} seed={name} className="w-40 h-40 md:w-48 md:h-48 shadow-2xl" rounded="rounded-2xl" iconSize={48} />
        <div className="text-center md:text-left">
          <p className="text-xs uppercase tracking-widest text-muted">{kind === 'album' ? 'Album' : 'Artiste'}</p>
          <h1 className="font-display font-extrabold text-3xl md:text-4xl">{name}</h1>
          <p className="text-sm text-muted mt-1">
            {subtitle} · {fmtTime(totalDur)}
          </p>
          <div className="flex justify-center md:justify-start gap-2 mt-4">
            <button className="btn btn-accent" disabled={tracks.length === 0} onClick={() => p.playQueue(tracks, 0, name)}>
              <Play size={16} fill="currentColor" /> Lire
            </button>
            <button className="btn btn-ghost" disabled={tracks.length < 2} onClick={() => {
              usePlayer.setState({ shuffle: true });
              p.playQueue(tracks, Math.floor(Math.random() * tracks.length), name);
            }}>
              <Shuffle size={16} /> Aléatoire
            </button>
          </div>
        </div>
      </header>

      {tracks.length === 0 ? (
        <EmptyState title="Aucun morceau" />
      ) : (
        <TrackList tracks={tracks} label={name} options={{ showAlbum: kind === 'artist' }} />
      )}
    </div>
  );
}
