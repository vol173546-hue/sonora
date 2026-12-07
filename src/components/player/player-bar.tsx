'use client';

import { Heart, SkipBack, SkipForward, Play, Pause, Shuffle, Repeat, Repeat1, Volume2, VolumeX, ListMusic, MoreHorizontal } from 'lucide-react';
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
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 hidden md:flex glass rounded-full shadow-2xl h-12 px-6 items-center text-sm text-muted whitespace-nowrap">
        Sélectionnez un morceau pour lancer l'écoute
      </div>
    );
  }

  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;
  const dur = duration || track.durationSec;

  return (
    <>
      {/* ===== Pilule flottante (desktop) ===== */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 hidden md:block w-[min(920px,94vw)] glass rounded-full shadow-2xl">
        <div className="flex items-center gap-2 h-[72px] px-3">
          {/* Transport */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button className="icon-orb" onClick={p.prev} aria-label="Précédent">
              <SkipBack size={18} fill="currentColor" />
            </button>
            <button
              className="w-11 h-11 mx-0.5 rounded-full flex items-center justify-center text-white shadow-lg shrink-0"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}
              onClick={p.toggle}
              aria-label={isPlaying ? 'Pause' : 'Lecture'}
            >
              {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
            </button>
            <button className="icon-orb" onClick={() => p.next()} aria-label="Suivant">
              <SkipForward size={18} fill="currentColor" />
            </button>
          </div>

          {/* Pochette + titre + progression fine */}
          <div className="flex-1 flex items-center gap-3 min-w-0 px-2">
            <button className="shrink-0 relative" onClick={() => p.setNowPlayingOpen(true)} aria-label="Ouvrir la lecture en cours">
              <Cover src={track.coverUrl} seed={track.id + track.title} className="w-11 h-11" rounded="rounded-full" iconSize={18} />
            </button>
            <div className="flex-1 min-w-0 flex flex-col gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <button className="text-sm font-medium truncate hover:underline" onClick={() => p.setNowPlayingOpen(true)}>
                  {track.title}
                </button>
                <span className="text-xs text-muted truncate">{track.artist}</span>
                <span className="ml-auto text-[11px] text-muted tabular-nums shrink-0">
                  {fmtTime(currentTime)} / {fmtTime(dur)}
                </span>
              </div>
              <Slider value={currentTime} max={dur} onChange={(v) => { p.seek(v); const a = document.querySelector('audio'); if (a) a.currentTime = v; }} />
            </div>
            <button
              className={`p-1.5 rounded-full shrink-0 ${track.isFavorite ? 'text-accent2' : 'text-muted hover:text-ink'}`}
              onClick={toggleFavorite}
              aria-label="Favori"
            >
              <Heart size={16} fill={track.isFavorite ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Options */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button className={`icon-orb ${shuffle ? 'icon-orb-active' : ''}`} onClick={p.toggleShuffle} aria-label="Lecture aléatoire">
              <Shuffle size={16} />
            </button>
            <div className="hidden lg:flex items-center gap-1.5 px-1">
              <button className="icon-orb" style={{ width: '2.25rem', height: '2.25rem' }} onClick={p.toggleMute} aria-label="Volume">
                {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <div className="w-16">
                <Slider value={muted ? 0 : volume} max={1} onChange={(v) => p.setVolume(v)} />
              </div>
            </div>
            <button className={`icon-orb ${repeat !== 'off' ? 'icon-orb-active' : ''}`} onClick={p.cycleRepeat} aria-label="Répétition">
              <RepeatIcon size={16} />
            </button>
            <button
              className={`icon-orb ${queueOpen ? 'icon-orb-active' : ''}`}
              onClick={() => p.setQueueOpen(!queueOpen)}
              aria-label="File d'attente"
            >
              <ListMusic size={16} />
            </button>
            <PopMenu
              button={<button className="icon-orb" aria-label="Plus d'options"><MoreHorizontal size={17} /></button>}
            >
              {(close) => <TrackMenuItems track={track} close={close} />}
            </PopMenu>
          </div>
        </div>
      </div>

      {/* ===== Mini-lecteur mobile ===== */}
      <button
        className="md:hidden fixed bottom-20 inset-x-4 z-40 h-14 glass rounded-full shadow-2xl flex items-center gap-3 px-2.5 text-left"
        onClick={() => p.setNowPlayingOpen(true)}
      >
        <Cover src={track.coverUrl} seed={track.id + track.title} className="w-10 h-10" rounded="rounded-full" iconSize={16} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">{track.title}</p>
          <p className="text-xs text-muted truncate">{track.artist}</p>
        </div>
        {isPlaying && <Equalizer />}
        <span
          onClick={(e) => { e.stopPropagation(); p.toggle(); }}
          className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0"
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
