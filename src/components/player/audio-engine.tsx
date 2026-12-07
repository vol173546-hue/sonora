'use client';

import { useEffect, useRef } from 'react';
import { usePlayer, currentTrackSelector } from '@/stores/player';
import { toast } from '@/stores/toast';
import { apiPost } from '@/lib/fetcher';

/**
 * Élément <audio> unique monté dans le layout applicatif :
 * la lecture continue entre les navigations.
 */
export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const track = usePlayer(currentTrackSelector);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const repeat = usePlayer((s) => s.repeat);
  const setProgress = usePlayer((s) => s.setProgress);
  const next = usePlayer((s) => s.next);
  const countedRef = useRef<string | null>(null);

  // Préférences persistées
  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem('sonora-player') || '{}');
      if (typeof prefs.volume === 'number') usePlayer.setState({ volume: prefs.volume });
      if (typeof prefs.muted === 'boolean') usePlayer.setState({ muted: prefs.muted });
      if (typeof prefs.shuffle === 'boolean') usePlayer.setState({ shuffle: prefs.shuffle });
      if (prefs.repeat) usePlayer.setState({ repeat: prefs.repeat });
    } catch { /* ignore */ }
  }, []);

  // Changement de morceau → nouvelle source + lecture + compteur
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !track) return;
    const url = track.audioUrl;
    if (!a.src.endsWith(url)) {
      a.src = url;
      countedRef.current = null;
    }
    a.loop = repeat === 'one';
    if (usePlayer.getState().isPlaying) {
      a.play().catch(() => {
        usePlayer.setState({ isPlaying: false });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id]);

  // Lecture / pause
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !track) return;
    if (isPlaying) {
      a.play().catch(() => usePlayer.setState({ isPlaying: false }));
    } else {
      a.pause();
    }
  }, [isPlaying, track?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const a = audioRef.current;
    if (a) a.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const a = audioRef.current;
    if (a) a.loop = repeat === 'one';
  }, [repeat]);

  // Compteur de lecture (une fois par morceau réellement joué)
  const onPlaying = () => {
    const a = audioRef.current;
    if (!a || !track) return;
    a.loop = repeat === 'one';
    if (countedRef.current !== track.id) {
      countedRef.current = track.id;
      apiPost(`/api/tracks/${track.id}/play`).catch(() => { /* silencieux */ });
    }
    if (!usePlayer.getState().isPlaying) usePlayer.setState({ isPlaying: true });
  };

  // Media Session (contrôles système)
  useEffect(() => {
    if (!track || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'SONORA',
      artwork: track.coverUrl ? [{ src: track.coverUrl, sizes: '512x512' }] : [],
    });
    navigator.mediaSession.setActionHandler('play', () => usePlayer.setState({ isPlaying: true }));
    navigator.mediaSession.setActionHandler('pause', () => usePlayer.setState({ isPlaying: false }));
    navigator.mediaSession.setActionHandler('nexttrack', () => next());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id]);

  const onError = () => {
    if (!track) return;
    toast(`Lecture impossible : ${track.title}`, 'error');
    usePlayer.setState({ isPlaying: false });
  };

  return (
    <audio
      ref={audioRef}
      preload="metadata"
      onPlaying={onPlaying}
      onPause={() => {
        // pause utilisateur (pas la fin de la file)
      }}
      onTimeUpdate={(e) => setProgress((e.target as HTMLAudioElement).currentTime)}
      onLoadedMetadata={(e) => setProgress(0, (e.target as HTMLAudioElement).duration || 0)}
      onEnded={() => {
        const a = audioRef.current;
        if (a && a.loop) return; // repeat 'one' géré par l'élément audio
        next(true);
      }}
      onError={onError}
      hidden
    />
  );
}
