'use client';

import { X, Play, Trash2 } from 'lucide-react';
import { usePlayer, currentTrackSelector } from '@/stores/player';
import { Cover, Equalizer } from '@/components/ui';
import { fmtTime } from '@/lib/format';

/** Panneau de file d'attente (drawer à droite, intégré à Now Playing sur mobile). */
export function QueuePanel() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const queueOpen = usePlayer((s) => s.queueOpen);
  const contextLabel = usePlayer((s) => s.contextLabel);
  const p = usePlayer.getState();

  if (!queueOpen) return null;

  const upcoming = queue.slice(index + 1);
  const current = queue[index];

  return (
    <div className="fixed inset-y-0 right-0 z-[75] w-full max-w-sm bg-surface border-l border-line shadow-2xl flex flex-col anim-fade">
      <div className="flex items-center justify-between px-4 py-4 border-b border-line">
        <div>
          <h3 className="font-display font-semibold">File d'attente</h3>
          {contextLabel && <p className="text-xs text-muted">{contextLabel}</p>}
        </div>
        <button className="p-2 rounded-full hover:bg-raised text-muted" onClick={() => p.setQueueOpen(false)} aria-label="Fermer">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {queue.length === 0 && <p className="text-sm text-muted text-center py-10">La file d'attente est vide.</p>}

        {current && (
          <div className="px-2 py-2">
            <p className="text-[11px] uppercase tracking-widest text-muted mb-2 px-2">En cours</p>
            <div className="flex items-center gap-3 p-2 rounded-xl bg-raised">
              <Cover src={current.coverUrl} seed={current.id + current.title} className="w-10 h-10" rounded="rounded-lg" iconSize={14} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{current.title}</p>
                <p className="text-xs text-muted truncate">{current.artist}</p>
              </div>
              {isPlaying ? <Equalizer /> : <Play size={14} className="text-muted" />}
            </div>
          </div>
        )}

        {upcoming.length > 0 && (
          <div className="px-2 py-2">
            <div className="flex items-center justify-between px-2 mb-1">
              <p className="text-[11px] uppercase tracking-widest text-muted">À suivre · {upcoming.length}</p>
              <button className="text-xs text-muted hover:text-ink" onClick={p.clearQueueUpcoming}>Vider</button>
            </div>
            {upcoming.map((t, i) => {
              const realIndex = index + 1 + i;
              return (
                <div key={t.id + realIndex} className="group flex items-center gap-3 p-2 rounded-xl hover:bg-raised">
                  <Cover src={t.coverUrl} seed={t.id + t.title} className="w-10 h-10" rounded="rounded-lg" iconSize={14} />
                  <button className="min-w-0 flex-1 text-left" onClick={() => p.playQueue(queue, realIndex, contextLabel)}>
                    <p className="text-sm truncate">{t.title}</p>
                    <p className="text-xs text-muted truncate">{t.artist}</p>
                  </button>
                  <span className="text-xs text-muted tabular-nums">{fmtTime(t.durationSec)}</span>
                  <button
                    className="opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-danger"
                    onClick={() => p.removeFromQueue(realIndex)}
                    aria-label="Retirer de la file"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
