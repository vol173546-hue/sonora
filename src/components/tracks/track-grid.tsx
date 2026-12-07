'use client';

import Link from 'next/link';
import { Play } from 'lucide-react';
import { usePlayer } from '@/stores/player';
import { TrackJSON, PlaylistJSON } from '@/lib/types';
import { Cover, Equalizer } from '@/components/ui';
import { fmtTime } from '@/lib/format';

/** Carte morceau (grille d'écoute rapide). */
export function TrackCard({ track, context, label }: { track: TrackJSON; context: TrackJSON[]; label: string }) {
  const current = usePlayer((s) => (s.queue.length > 0 ? s.queue[s.index] : null));
  const isPlaying = usePlayer((s) => s.isPlaying);
  const p = usePlayer.getState();
  const isCurrent = current?.id === track.id;

  return (
    <button className="group text-left" onClick={() => p.playQueue(context, Math.max(0, context.findIndex((t) => t.id === track.id)), label)}>
      <div className="relative">
        <Cover src={track.coverUrl} seed={track.id + track.title} className="aspect-square w-full" rounded="rounded-2xl" iconSize={40} />
        <span className={`absolute inset-0 bg-black/35 flex items-center justify-center rounded-2xl transition-opacity ${isCurrent && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
          {isCurrent && isPlaying ? <Equalizer /> : <Play size={26} className="text-white" fill="currentColor" />}
        </span>
      </div>
      <p className={`mt-2 text-sm font-medium truncate ${isCurrent ? 'text-accent' : ''}`}>{track.title}</p>
      <p className="text-xs text-muted truncate">{track.artist}</p>
    </button>
  );
}

/** Rangée horizontale scrollable. */
export function TrackRowScroll({ tracks, label }: { tracks: TrackJSON[]; label: string }) {
  if (tracks.length === 0) return null;
  return (
    <div className="flex gap-4 overflow-x-auto no-scrollbar pb-1">
      {tracks.map((t) => (
        <div key={t.id} className="w-40 md:w-44 shrink-0">
          <TrackCard track={t} context={tracks} label={label} />
        </div>
      ))}
    </div>
  );
}

export function PlaylistCard({ playlist }: { playlist: PlaylistJSON }) {
  return (
    <Link href={`/playlist/${playlist.id}`} className="group block">
      <div className="relative">
        <Cover src={playlist.coverUrl} seed={playlist.id + playlist.name} className="aspect-square w-full" rounded="rounded-2xl" iconSize={40} />
        <span className="absolute inset-0 rounded-2xl bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Play size={26} className="text-white" fill="currentColor" />
        </span>
        {playlist.visibility === 'public' && (
          <span className="absolute top-2 left-2 chip chip-active !text-[10px] !py-0.5 !cursor-default">Public</span>
        )}
        {playlist.visibility === 'link' && (
          <span className="absolute top-2 left-2 chip !text-[10px] !py-0.5 !cursor-default">Par lien</span>
        )}
      </div>
      <p className="mt-2 text-sm font-medium truncate">{playlist.name}</p>
      <p className="text-xs text-muted truncate">
        {playlist.trackCount} morceau{playlist.trackCount > 1 ? 'x' : ''} · {fmtTime(playlist.totalDuration)}
        {!playlist.isOwner ? ` · par @${playlist.ownerUsername}` : ''}
      </p>
    </Link>
  );
}

export function PlaylistGrid({ playlists }: { playlists: PlaylistJSON[] }) {
  if (playlists.length === 0) return <p className="text-sm text-muted text-center py-8">Aucune playlist.</p>;
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
      {playlists.map((pl) => <PlaylistCard key={pl.id} playlist={pl} />)}
    </div>
  );
}

/** Carte entité (album, artiste) — cover via trackId, clic → détail. */
export function EntityCard({
  name,
  subtitle,
  href,
  coverTrackId,
  count,
}: {
  name: string;
  subtitle?: string;
  href: string;
  coverTrackId: string | null;
  count: number;
}) {
  const coverUrl = coverTrackId ? `/api/tracks/${coverTrackId}/cover` : null;
  return (
    <Link href={href} className="group block">
      <div className="relative">
        <Cover src={coverUrl} seed={name} className="aspect-square w-full" rounded={subtitle === undefined ? 'rounded-full' : 'rounded-2xl'} iconSize={40} />
        <span className="absolute inset-0 rounded-[inherit] bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Play size={26} className="text-white" fill="currentColor" />
        </span>
      </div>
      <p className="mt-2 text-sm font-medium truncate text-center">{name}</p>
      <p className="text-xs text-muted text-center truncate">
        {subtitle ? `${subtitle} · ` : ''}{count} morceau{count > 1 ? 'x' : ''}
      </p>
    </Link>
  );
}
