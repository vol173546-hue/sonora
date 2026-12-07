'use client';

import { ChevronDown, Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Heart, ListMusic, MoreHorizontal } from 'lucide-react';
import { usePlayer, currentTrackSelector } from '@/stores/player';
import { Cover, Equalizer, PopMenu } from '@/components/ui';
import { fmtTime } from '@/lib/format';
import { apiPost, apiDelete } from '@/lib/fetcher';
import { toast } from '@/stores/toast';
import { TrackMenuItems } from '@/components/tracks/track-menu';

/** Vue agrandie du morceau en cours (plein écran). */
export function NowPlaying() {
  const track = usePlayer(currentTrackSelector);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const currentTime = usePlayer((s) => s.currentTime);
  const duration = usePlayer((s) => s.duration);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const queueOpen = usePlayer((s) => s.queueOpen);
  const nowPlayingOpen = usePlayer((s) => s.nowPlayingOpen);
  const contextLabel = usePlayer((s) => s.contextLabel);
  const p = usePlayer.getState();

  if (!track || !nowPlayingOpen) return null;

  const dur = duration || track.durationSec;
  const pct = dur > 0 ? (currentTime / dur) * 100 : 0;

  const toggleFavorite = async () => {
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
  };

  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;

  return (
    <div className="fixed inset-0 z-[70] anim-sheet overflow-y-auto" style={{ background: 'var(--bg)' }}>
      {/* Fond dégradé diffus */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-1/4 left-1/2 -translate-x-1/2 w-[42rem] h-[42rem] rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }} />
        <div className="absolute bottom-0 left-0 w-[30rem] h-[30rem] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent-2), transparent 65%)' }} />
      </div>

      <div className="relative z-10 min-h-full flex flex-col items-center px-6 py-5 max-w-lg mx-auto">
        <div className="w-full flex items-center justify-between">
          <button className="p-2 rounded-full hover:bg-raised" onClick={() => p.setNowPlayingOpen(false)} aria-label="Réduire">
            <ChevronDown size={22} />
          </button>
          <div className="text-center">
            <p className="text-[11px] uppercase tracking-widest text-muted">En cours de lecture</p>
            {contextLabel && <p className="text-xs text-muted truncate max-w-[180px]">{contextLabel}</p>}
          </div>
          <button
            className={`p-2 rounded-full hover:bg-raised ${queueOpen ? 'text-accent' : ''}`}
            onClick={() => p.setQueueOpen(!queueOpen)}
            aria-label="File d'attente"
          >
            <ListMusic size={20} />
          </button>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center w-full gap-6 py-8">
          <div className="relative anim-fade-up">
            <Cover
              src={track.coverUrl}
              seed={track.id + track.title}
              className="w-64 h-64 md:w-72 md:h-72 shadow-2xl"
              rounded="rounded-3xl"
              iconSize={64}
            />
          </div>
          <div className="w-full text-center anim-fade-up">
            <h2 className="font-display font-bold text-2xl leading-snug break-words">{track.title}</h2>
            <p className="text-muted mt-1">
              {track.artist}
              {track.album ? ` · ${track.album}` : ''}
            </p>
          </div>

          {/* Progression */}
          <div className="w-full flex flex-col gap-1">
            <input
              type="range"
              className="slider w-full"
              min={0}
              max={dur || 1}
              step={0.1}
              value={currentTime}
              style={{ ['--fill' as string]: `${pct}%` }}
              onChange={(e) => {
                const v = Number(e.target.value);
                p.seek(v);
                const a = document.querySelector('audio');
                if (a) a.currentTime = v;
              }}
              aria-label="Progression"
            />
            <div className="flex justify-between text-[11px] text-muted tabular-nums">
              <span>{fmtTime(currentTime)}</span>
              <span>{fmtTime(dur)}</span>
            </div>
          </div>

          {/* Contrôles */}
          <div className="flex items-center gap-5">
            <button className={`p-2 rounded-full ${shuffle ? 'text-accent' : 'text-muted hover:text-ink'}`} onClick={p.toggleShuffle} aria-label="Aléatoire">
              <Shuffle size={19} />
            </button>
            <button className="p-2 text-muted hover:text-ink" onClick={p.prev} aria-label="Précédent">
              <SkipBack size={24} fill="currentColor" />
            </button>
            <button
              className="w-16 h-16 rounded-full flex items-center justify-center text-white shadow-2xl"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}
              onClick={p.toggle}
              aria-label={isPlaying ? 'Pause' : 'Lecture'}
            >
              {isPlaying ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" className="ml-1" />}
            </button>
            <button className="p-2 text-muted hover:text-ink" onClick={() => p.next()} aria-label="Suivant">
              <SkipForward size={24} fill="currentColor" />
            </button>
            <button className={`p-2 rounded-full ${repeat !== 'off' ? 'text-accent' : 'text-muted hover:text-ink'}`} onClick={p.cycleRepeat} aria-label="Répétition">
              <RepeatIcon size={19} />
            </button>
          </div>

          <div className="flex items-center gap-6">
            <button className={`flex items-center gap-1.5 text-sm ${track.isFavorite ? 'text-accent2' : 'text-muted hover:text-ink'}`} onClick={toggleFavorite}>
              <Heart size={16} fill={track.isFavorite ? 'currentColor' : 'none'} />
              {track.isFavorite ? 'Dans vos favoris' : 'Ajouter aux favoris'}
            </button>
            <PopMenu button={<button className="text-muted hover:text-ink p-1" aria-label="Plus d'actions"><MoreHorizontal size={18} /></button>}>
              {(close) => <TrackMenuItems track={track} close={close} />}
            </PopMenu>
          </div>
        </div>

        {isPlaying && (
          <div className="pb-6">
            <Equalizer />
          </div>
        )}
      </div>
    </div>
  );
}
