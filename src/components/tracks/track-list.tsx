'use client';

import { Heart, MoreHorizontal, Play } from 'lucide-react';
import { usePlayer, currentTrackSelector } from '@/stores/player';
import { TrackJSON } from '@/lib/types';
import { Cover, Equalizer, PopMenu } from '@/components/ui';
import { fmtTime } from '@/lib/format';
import { apiPost, apiDelete } from '@/lib/fetcher';
import { toast } from '@/stores/toast';
import { TrackMenuItems } from '@/components/tracks/track-menu';

export interface TrackRowOptions {
  showAlbum?: boolean;
  showOwner?: boolean;
  showIndex?: boolean;
  onRemove?: (track: TrackJSON) => void;
  onPlayContext?: (index: number) => void;
  draggable?: boolean;
  onReorder?: (from: number, to: number) => void;
}

export function TrackRow({
  track,
  index,
  context,
  label,
  options = {},
}: {
  track: TrackJSON;
  index: number;
  context: TrackJSON[];
  label: string;
  options?: TrackRowOptions;
}) {
  const current = usePlayer(currentTrackSelector);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const p = usePlayer.getState();
  const isCurrent = current?.id === track.id;

  const toggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (track.isFavorite) {
        await apiDelete(`/api/tracks/${track.id}/favorite`);
        p.updateTrack({ ...track, isFavorite: false });
      } else {
        await apiPost(`/api/tracks/${track.id}/favorite`);
        p.updateTrack({ ...track, isFavorite: true });
      }
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <div
      className={`group flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer transition-colors ${
        isCurrent ? 'bg-raised' : 'hover:bg-raised/70'
      }`}
      onClick={() => (options.onPlayContext ? options.onPlayContext(index) : p.playQueue(context, index, label))}
    >
      {options.showIndex !== false && (
        <div className="w-7 text-center shrink-0">
          {isCurrent && isPlaying ? (
            <Equalizer />
          ) : (
            <>
              <span className="text-xs text-muted tabular-nums group-hover:hidden">{index + 1}</span>
              <Play size={14} className="hidden group-hover:block mx-auto" fill="currentColor" />
            </>
          )}
        </div>
      )}
      <Cover src={track.coverUrl} seed={track.id + track.title} className="w-11 h-11 shrink-0" rounded="rounded-lg" iconSize={18} />
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium truncate ${isCurrent ? 'text-accent' : ''}`}>
          {track.title}
          {isCurrent && isPlaying && <span className="ml-2 text-[10px] uppercase tracking-wider text-muted">en lecture</span>}
        </p>
        <p className="text-xs text-muted truncate">
          {track.artist}
          {options.showAlbum !== false && track.album ? ` · ${track.album}` : ''}
          {options.showOwner && track.ownerUsername ? ` · par @${track.ownerUsername}` : ''}
          {!options.showAlbum && track.format ? ` · ${track.format.toUpperCase()}` : ''}
        </p>
      </div>
      {track.source === 'telegram' && <span className="chip !text-[10px] !py-0.5 hidden md:inline-flex">Telegram</span>}
      {track.sharedPublicly && <span className="chip !text-[10px] !py-0.5 hidden md:inline-flex">Partagé</span>}
      <span className="text-xs text-muted tabular-nums w-10 text-right">{fmtTime(track.durationSec)}</span>
      <button
        className={`p-1.5 rounded-full shrink-0 ${track.isFavorite ? 'text-accent2' : 'text-muted opacity-0 group-hover:opacity-100 hover:text-ink'}`}
        onClick={toggleFavorite}
        aria-label="Favori"
      >
        <Heart size={16} fill={track.isFavorite ? 'currentColor' : 'none'} />
      </button>
      <PopMenu button={<button className="p-1.5 text-muted hover:text-ink" aria-label="Actions"><MoreHorizontal size={17} /></button>}>
        {(close) => <TrackMenuItems track={track} close={close} />}
      </PopMenu>
      {options.onRemove && (
        <button
          className="p-1.5 text-muted hover:text-danger opacity-0 group-hover:opacity-100"
          onClick={(e) => { e.stopPropagation(); options.onRemove!(track); }}
          aria-label="Retirer"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export function TrackList({
  tracks,
  label,
  options = {},
}: {
  tracks: TrackJSON[];
  label: string;
  options?: TrackRowOptions;
}) {
  if (tracks.length === 0) {
    return <p className="text-sm text-muted text-center py-8">Aucun morceau ici pour le moment.</p>;
  }
  return (
    <div className="flex flex-col gap-0.5">
      {tracks.map((t, i) => (
        <TrackRow key={t.id} track={t} index={i} context={tracks} label={label} options={options} />
      ))}
    </div>
  );
}
