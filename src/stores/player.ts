'use client';

import { create } from 'zustand';
import { TrackJSON } from '@/lib/types';

export type RepeatMode = 'off' | 'one' | 'all';

interface PlayerState {
  queue: TrackJSON[];
  index: number;
  contextLabel: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  history: number[];
  nowPlayingOpen: boolean;
  queueOpen: boolean;

  playQueue: (tracks: TrackJSON[], startIndex?: number, label?: string) => void;
  playTrack: (track: TrackJSON, context?: TrackJSON[], label?: string) => void;
  toggle: () => void;
  pause: () => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  seek: (t: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: TrackJSON, atEnd?: boolean) => void;
  removeFromQueue: (i: number) => void;
  removeTrackById: (trackId: string) => void;
  clearQueueUpcoming: () => void;
  setProgress: (t: number, d?: number) => void;
  setNowPlayingOpen: (b: boolean) => void;
  setQueueOpen: (b: boolean) => void;
  updateTrack: (track: TrackJSON) => void;
}

const clamp = (i: number, len: number) => Math.min(Math.max(0, i), Math.max(0, len - 1));

function persist(prefs: Partial<{ volume: number; muted: boolean; shuffle: boolean; repeat: RepeatMode }>) {
  try {
    const cur = JSON.parse(localStorage.getItem('sonora-player') || '{}');
    localStorage.setItem('sonora-player', JSON.stringify({ ...cur, ...prefs }));
  } catch { /* localStorage indisponible */ }
}

export const usePlayer = create<PlayerState>((set, get) => ({
  queue: [],
  index: 0,
  contextLabel: '',
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 0.9,
  muted: false,
  shuffle: false,
  repeat: 'off',
  history: [],
  nowPlayingOpen: false,
  queueOpen: false,

  playQueue: (tracks, startIndex = 0, label = '') => {
    if (tracks.length === 0) return;
    set({
      queue: tracks,
      index: clamp(startIndex, tracks.length),
      contextLabel: label,
      isPlaying: true,
      currentTime: 0,
      duration: tracks[clamp(startIndex, tracks.length)]?.durationSec || 0,
      history: [],
    });
  },

  playTrack: (track, context, label) => {
    const list = context && context.length > 0 ? context : [track];
    const idx = Math.max(0, list.findIndex((t) => t.id === track.id));
    get().playQueue(list, idx, label || (context ? 'Lecture' : ''));
  },

  toggle: () => {
    const { queue, isPlaying } = get();
    if (queue.length === 0) return;
    set({ isPlaying: !isPlaying });
  },

  pause: () => set({ isPlaying: false }),

  next: (auto = false) => {
    const { queue, index, shuffle, repeat, history } = get();
    if (queue.length === 0) return;
    // à la fin de la file
    if (auto && index >= queue.length - 1) {
      if (repeat === 'one') { set({ currentTime: 0, isPlaying: true }); return; }
      if (repeat === 'all') {
        const nextIndex = shuffle ? Math.floor(Math.random() * queue.length) : 0;
        set({ index: nextIndex, currentTime: 0, history: [...history, index].slice(-50), isPlaying: true });
        return;
      }
      set({ isPlaying: false, currentTime: 0 });
      return;
    }
    let nextIndex: number;
    if (shuffle && queue.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * queue.length);
      } while (nextIndex === index);
    } else {
      nextIndex = clamp(index + 1, queue.length);
    }
    set({ index: nextIndex, currentTime: 0, isPlaying: true, history: [...history, index].slice(-50) });
  },

  prev: () => {
    const { queue, index, history, currentTime } = get();
    if (queue.length === 0) return;
    if (currentTime > 3 || history.length === 0) {
      set({ currentTime: 0 });
      return;
    }
    const prevIndex = history[history.length - 1];
    set({ index: clamp(prevIndex, queue.length), history: history.slice(0, -1), currentTime: 0, isPlaying: true });
  },

  seek: (t) => set({ currentTime: t }),

  setVolume: (v) => {
    const vol = Math.min(1, Math.max(0, v));
    set({ volume: vol, muted: vol === 0 });
    persist({ volume: vol, muted: vol === 0 });
  },

  toggleMute: () => {
    const muted = !get().muted;
    set({ muted });
    persist({ muted });
  },

  toggleShuffle: () => {
    const shuffle = !get().shuffle;
    set({ shuffle });
    persist({ shuffle });
  },

  cycleRepeat: () => {
    const order: RepeatMode[] = ['off', 'all', 'one'];
    const repeat = order[(order.indexOf(get().repeat) + 1) % order.length];
    set({ repeat });
    persist({ repeat });
  },

  addToQueue: (track, atEnd = true) => {
    const { queue } = get();
    if (queue.some((t) => t.id === track.id)) return;
    if (queue.length === 0) {
      set({ queue: [track], index: 0 });
      return;
    }
    if (atEnd) set({ queue: [...queue, track] });
    else set({ queue: [...queue.slice(0, get().index + 1), track, ...queue.slice(get().index + 1)] });
  },

  removeFromQueue: (i) => {
    const { queue, index } = get();
    if (i === index) return; // ne pas retirer le morceau en cours
    const nq = queue.filter((_, idx) => idx !== i);
    set({ queue: nq, index: i < index ? index - 1 : index });
  },

  /** Retire un morceau supprimé de la file d'attente (sauf s'il est en cours de lecture). */
  removeTrackById: (trackId) => {
    const { queue, index } = get();
    const i = queue.findIndex((t) => t.id === trackId);
    if (i === -1 || i === index) return;
    set({ queue: queue.filter((_, idx) => idx !== i), index: i < index ? index - 1 : index });
  },

  clearQueueUpcoming: () => {
    const { queue, index } = get();
    set({ queue: queue.slice(0, index + 1) });
  },

  setProgress: (t, d) => set((s) => ({ currentTime: t, duration: d ?? s.duration })),

  setNowPlayingOpen: (b) => set({ nowPlayingOpen: b }),
  setQueueOpen: (b) => set({ queueOpen: b }),

  updateTrack: (track) => {
    const { queue, index } = get();
    const i = queue.findIndex((t) => t.id === track.id);
    if (i === -1) return;
    const nq = [...queue];
    nq[i] = track;
    set({ queue: nq });
  },
}));

export const currentTrackSelector = (s: PlayerState) => (s.queue.length > 0 ? s.queue[s.index] : null);
