'use client';

import { Heart, SkipBack, SkipForward, Play, Pause, Shuffle, Repeat, Repeat1, Volume2, VolumeX, ListMusic, ChevronUp, MoreHorizontal } from 'lucide-react';
import { useCallback } from 'react';
import { usePlayer, currentTrackSelector } from '@/stores/player';
import { Cover, Equalizer, PopMenu } from '@/components/ui';
import { fmtTime } from '@/lib/format';
import { apiPost, apiDelete } from '@/lib/fetcher';
import { TrackMenuItems } from '@/components/tracks/track-menu';
import { toast } from '@/stores/toast';

function Slider({ value, max, onChange, className = '' }: { value: number; max: number; onChange: (v: number) => void; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <input
      type="range"
      className={`slider w-full ${className}`}
      min={0}
      max={max || 1}
      step={0.1}
      value={value}
      style={{ ['--fill' as string]: `${pct}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label="Progression"
    />
  );
}

export function PlayerBar() {
  const track = usePlayer(currentTrackSelector);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const currentTime = usePlayer((s) => s.currentTime);
  const duration = usePlayer((s) => s.duration);
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const queueOpen = usePlayer((s) => s.queueOpen);
  const p = usePlayer.getState();

  const toggleFavorite = useCallback(async () => {
    if (!track) return;
    try {
      if (track.isFavorite) {
        await apiDelete(`/api/tracks/${track.id}/favorite`);
        usePlayer.getState().updateTrack({ ...track, isFavorite: false });
      } else {
        await apiPost(`/api/tracks/${track.id}/favorite`);
        usePlayer.getState().updateTrack({ ...track, isFavorite: true });
      }
    } catch {
      toast('Action impossible', 'error');
    }
  }, [track]);

  if (!track) {
    return (
      <div className="fixed bottom-0 inset-x-0 z-40 h-[72px] border-t border-line bg-surface/95 backdrop-blur hidden md:flex items-center justify-center text-sm text-muted">
        Sélectionnez un morceau pour commencer l'écoute
      </div>
    );
  }

  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;

  return (
    <>
      {/* ===== Barre desktop ===== */}
      <div className="fixed bottom-0 inset-x-0 z-40 h-[72px] border-t border-line bg-surface/95 backdrop-blur-md hidden md:flex items-center gap-4 px-4">
        {/* Morceau en cours */}
        <button className="flex items-center gap-3 w-64 min-w-0 text-left group" onClick={() => p.setNowPlayingOpen(true)}>
          <div className="relative shrink-0">
            <Cover src={track.coverUrl} seed={track.id + track.title} className="w-12 h-12" rounded="rounded-lg" iconSize={20} />
            <span className="absolute inset-0 rounded-lg bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <ChevronUp size={16} className="text-white" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate hover:underline">{track.title}</p>
            <p className="text-xs text-muted truncate">{track.artist}</p>
          </div>
        </button>

        <button
          className={`p-1.5 rounded-full ${track.isFavorite ? 'text-accent2' : 'text-muted hover:text-ink'}`}
          onClick={toggleFavorite}
          aria-label="Favori"
        >
          <Heart size={17} fill={track.isFavorite ? 'currentColor' : 'none'} />
        </button>

        {/* Contrôles */}
        <div className="flex-1 flex flex-col items-center gap-1">
          <div className="flex items-center gap-3">
            <button className={`p-1.5 rounded-full ${shuffle ? 'text-accent' : 'text-muted hover:text-ink'}`} onClick={p.toggleShuffle} aria-label="Lecture aléatoire">
              <Shuffle size={16} />
            </button>
            <button className="p-1.5 text-muted hover:text-ink" onClick={p.prev} aria-label="Précédent">
              <SkipBack size={18} fill="currentColor" />
            </button>
            <button
              className="w-10 h-10 rounded-full flex items-center justify-center text-white shadow-lg"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}
              onClick={p.toggle}
              aria-label={isPlaying ? 'Pause' : 'Lecture'}
            >
              {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
            </button>
            <button className="p-1.5 text-muted hover:text-ink" onClick={() => p.next()} aria-label="Suivant">
              <SkipForward size={18} fill="currentColor" />
            </button>
            <button className={`p-1.5 rounded-full ${repeat !== 'off' ? 'text-accent' : 'text-muted hover:text-ink'}`} onClick={p.cycleRepeat} aria-label="Répétition">
              <RepeatIcon size={16} />
            </button>
          </div>
          <div className="w-full max-w-xl flex items-center gap-2">
            <span className="text-[11px] text-muted w-10 text-right tabular-nums">{fmtTime(currentTime)}</span>
            <Slider value={currentTime} max={duration || track.durationSec} onChange={(v) => { p.seek(v); const a = document.querySelector('audio'); if (a) a.currentTime = v; }} />
            <span className="text-[11px] text-muted w-10 tabular-nums">{fmtTime(duration || track.durationSec)}</span>
          </div>
        </div>

        {/* File + volume */}
        <div className="flex items-center gap-2 w-56 justify-end">
          <PopMenu
            button={<button className="p-1.5 text-muted hover:text-ink" aria-label="Plus"><MoreHorizontal size={17} /></button>}
          >
            {(close) => <TrackMenuItems track={track} close={close} />}
          </PopMenu>
          <button
            className={`p-1.5 rounded-full ${queueOpen ? 'text-accent' : 'text-muted hover:text-ink'}`}
            onClick={() => p.setQueueOpen(!queueOpen)}
            aria-label="File d'attente"
          >
            <ListMusic size={17} />
          </button>
          <button className="p-1.5 text-muted hover:text-ink" onClick={p.toggleMute} aria-label="Volume">
            {muted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <div className="w-24">
            <Slider
              value={muted ? 0 : volume}
              max={1}
              onChange={(v) => p.setVolume(v)}
            />
          </div>
        </div>
      </div>

      {/* ===== Barre mobile compacte ===== */}
      <button
        className="md:hidden fixed bottom-14 inset-x-2 z-40 h-14 rounded-2xl border border-line bg-surface/95 backdrop-blur-md shadow-xl flex items-center gap-3 px-3 text-left"
        onClick={() => p.setNowPlayingOpen(true)}
      >
        <Cover src={track.coverUrl} seed={track.id + track.title} className="w-10 h-10" rounded="rounded-lg" iconSize={16} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">{track.title}</p>
          <p className="text-xs text-muted truncate">{track.artist}</p>
        </div>
        {isPlaying && <Equalizer />}
        <span
          onClick={(e) => { e.stopPropagation(); p.toggle(); }}
          className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0"
          style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}
        >
          {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
        </span>
        <span
          onClick={(e) => { e.stopPropagation(); p.next(); }}
          className="p-1.5 text-muted shrink-0"
        >
          <SkipForward size={17} fill="currentColor" />
        </span>
      </button>
    </>
  );
}
