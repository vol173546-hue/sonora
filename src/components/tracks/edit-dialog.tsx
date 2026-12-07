'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TrackJSON } from '@/lib/types';
import { apiPatch, apiPostForm } from '@/lib/fetcher';
import { toast } from '@/stores/toast';
import { usePlayer } from '@/stores/player';
import { Modal, Cover, Spinner } from '@/components/ui';

/** Édition des métadonnées + pochette d'un morceau. */
export function EditTrackDialog({ open, onClose, track }: { open: boolean; onClose: () => void; track: TrackJSON | null }) {
  const [form, setForm] = useState({ title: '', artist: '', album: '', genre: '', year: '' });
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (track) {
      setForm({
        title: track.title,
        artist: track.artist,
        album: track.album || '',
        genre: track.genre || '',
        year: track.year ? String(track.year) : '',
      });
      setCoverFile(null);
    }
  }, [track, open]);

  // Aperçu de la nouvelle pochette : un seul objectURL par fichier, révoqué proprement.
  const coverPreview = useMemo(
    () => (coverFile ? URL.createObjectURL(coverFile) : null),
    [coverFile]
  );
  useEffect(() => () => { if (coverPreview) URL.revokeObjectURL(coverPreview); }, [coverPreview]);

  if (!track) return null;

  const save = async () => {
    setSaving(true);
    try {
      await apiPatch(`/api/tracks/${track.id}`, {
        title: form.title.trim(),
        artist: form.artist.trim(),
        album: form.album.trim(),
        genre: form.genre.trim(),
        year: form.year ? Number(form.year) : null,
      });
      if (coverFile) {
        const fd = new FormData();
        fd.append('file', coverFile);
        await apiPostForm(`/api/tracks/${track.id}/cover-art`, fd);
      }
      // Mise à jour immédiate partout : liste affichée + file du lecteur.
      usePlayer.getState().updateTrack({
        ...track,
        title: form.title.trim(),
        artist: form.artist.trim(),
        album: form.album.trim(),
        genre: form.genre.trim(),
        year: form.year ? Number(form.year) : null,
        ...(coverFile
          ? { coverUrl: `/api/tracks/${track.id}/cover?v=${Date.now()}`, hasCover: true }
          : {}),
      });
      toast('Informations mises à jour', 'success');
      onClose();
      router.refresh();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal open={open} onClose={onClose} title="Modifier le morceau">
      <div className="flex gap-4 mb-4">
        <Cover src={coverPreview || track.coverUrl} seed={track.id + track.title} className="w-24 h-24 shrink-0" iconSize={28} />
        <div className="flex flex-col justify-end gap-2">
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
            onChange={(e) => setCoverFile(e.target.files?.[0] || null)} />
          <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
            {coverFile ? 'Pochette choisie ✓' : 'Changer la pochette'}
          </button>
          <p className="text-xs text-muted">JPG, PNG ou WEBP · 8 Mo max</p>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div>
          <label className="text-sm font-medium mb-1 block">Titre</label>
          <input className="input" value={form.title} onChange={set('title')} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Artiste</label>
          <input className="input" value={form.artist} onChange={set('artist')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium mb-1 block">Album</label>
            <input className="input" value={form.album} onChange={set('album')} />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Année</label>
            <input className="input" type="number" value={form.year} onChange={set('year')} min={1000} max={3000} />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Genre</label>
          <input className="input" value={form.genre} onChange={set('genre')} />
        </div>
        <div className="flex justify-end gap-2 mt-2">
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn btn-accent" onClick={save} disabled={saving}>
            {saving ? <Spinner size={15} /> : 'Enregistrer'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
