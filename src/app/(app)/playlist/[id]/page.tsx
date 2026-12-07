'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Play, Shuffle, Heart, MoreVertical, Save, Link2, Trash2, GripVertical, Pencil, Globe, Lock, Link as LinkIcon, Music, Plus } from 'lucide-react';
import { PlaylistJSON, TrackJSON } from '@/lib/types';
import { apiGet, apiPatch, apiDelete, apiPost, apiPostForm } from '@/lib/fetcher';
import { Spinner, Cover, PopMenu, Modal, EmptyState } from '@/components/ui';
import { TrackRow } from '@/components/tracks/track-list';
import { usePlayer } from '@/stores/player';
import { fmtTime } from '@/lib/format';
import { toast } from '@/stores/toast';
import { confirmDialog } from '@/stores/dialog';

export default function PlaylistPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [playlist, setPlaylist] = useState<PlaylistJSON | null>(null);
  const [tracks, setTracks] = useState<TrackJSON[] | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const p = usePlayer.getState();

  const load = () => {
    apiGet<{ playlist: PlaylistJSON; tracks: TrackJSON[] }>(`/api/playlists/${id}`)
      .then((d) => {
        setPlaylist(d.playlist);
        setTracks(d.tracks);
      })
      .catch(() => setNotFound(true));
  };

  useEffect(load, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (notFound) {
    return <EmptyState icon={<Music size={36} />} title="Playlist introuvable" hint="Elle est privée ou a été supprimée." />;
  }
  if (!playlist || tracks === null) return <Spinner className="mx-auto my-24" size={26} />;

  const totalDur = playlist.totalDuration || tracks.reduce((s, t) => s + t.durationSec, 0);

  const play = (startShuffled = false) => {
    if (tracks.length === 0) return;
    usePlayer.setState({ shuffle: startShuffled });
    const idx = startShuffled ? Math.floor(Math.random() * tracks.length) : 0;
    p.playQueue(tracks, idx, playlist.name);
  };

  const saveToLibrary = async () => {
    try {
      if (playlist.isSaved) {
        await apiDelete(`/api/playlists/${playlist.id}/save`);
        setPlaylist({ ...playlist, isSaved: false });
        toast('Retirée de votre bibliothèque', 'success');
      } else {
        await apiPost(`/api/playlists/${playlist.id}/save`);
        setPlaylist({ ...playlist, isSaved: true });
        toast('Playlist enregistrée dans votre bibliothèque', 'success');
      }
      window.dispatchEvent(new CustomEvent('sonora:playlists-changed'));
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/share/${playlist.shareSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Lien de partage copié', 'success');
    } catch {
      toast(url, 'info');
    }
  };

  const removeTrack = async (track: TrackJSON) => {
    try {
      await apiDelete(`/api/playlists/${playlist.id}/tracks?trackId=${track.id}`);
      setTracks((ts) => (ts ? ts.filter((t) => t.id !== track.id) : ts));
      window.dispatchEvent(new CustomEvent('sonora:playlists-changed'));
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const onReorder = async (from: number, to: number) => {
    if (to < 0 || to >= tracks.length) return;
    const reordered = [...tracks];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    setTracks(reordered);
    try {
      await apiPatch(`/api/playlists/${playlist.id}/tracks`, { orderedIds: reordered.map((t) => t.id) });
    } catch (e: any) {
      toast(e.message, 'error');
      load();
    }
  };

  const uploadCover = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiPostForm<{ coverUrl: string }>(`/api/playlists/${playlist.id}/cover`, fd);
      setPlaylist({ ...playlist, coverUrl: res.coverUrl });
      toast('Pochette mise à jour', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const visibilityBadge = {
    private: { label: 'Privée', icon: Lock },
    public: { label: 'Publique', icon: Globe },
    link: { label: 'Par lien', icon: LinkIcon },
  }[playlist.visibility] || { label: '', icon: Lock };

  const VisIcon = visibilityBadge.icon;

  return (
    <div className="flex flex-col gap-6 anim-fade-up">
      <header className="flex flex-col md:flex-row items-center md:items-end gap-5">
        <div className="relative group cursor-pointer" onClick={() => playlist.isOwner && coverInputRef.current?.click()}>
          <Cover src={playlist.coverUrl} seed={playlist.id + playlist.name} className="w-40 h-40 md:w-48 md:h-48 shadow-2xl" rounded="rounded-2xl" iconSize={48} />
          {playlist.isOwner && (
            <span className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs gap-1">
              <Pencil size={16} /> Pochette
            </span>
          )}
          <input ref={coverInputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
            onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])} />
        </div>
        <div className="text-center md:text-left flex-1 min-w-0">
          <p className="text-xs uppercase tracking-widest text-muted flex items-center justify-center md:justify-start gap-1">
            <VisIcon size={12} /> Playlist {visibilityBadge.label.toLowerCase()}
          </p>
          <h1 className="font-display font-extrabold text-3xl md:text-4xl break-words">{playlist.name}</h1>
          {playlist.description && <p className="text-sm text-muted mt-1 max-w-xl">{playlist.description}</p>}
          <p className="text-sm text-muted mt-1">
            par <a className="hover:underline" href={`/u/${playlist.ownerUsername}`}>@{playlist.ownerUsername}</a>
            {' · '}{playlist.trackCount} morceau{playlist.trackCount > 1 ? 'x' : ''} · {fmtTime(totalDur)}
          </p>
          <div className="flex flex-wrap justify-center md:justify-start gap-2 mt-4">
            <button className="btn btn-accent" onClick={() => play(false)} disabled={tracks.length === 0}>
              <Play size={16} fill="currentColor" /> Lire
            </button>
            <button className="btn btn-ghost" onClick={() => play(true)} disabled={tracks.length < 2}>
              <Shuffle size={16} /> Aléatoire
            </button>
            {!playlist.isOwner && (
              <button className="btn btn-ghost" onClick={saveToLibrary}>
                <Save size={16} /> {playlist.isSaved ? 'Enregistrée' : 'Enregistrer'}
              </button>
            )}
            {playlist.isOwner && playlist.shareSlug && (
              <button className="btn btn-ghost" onClick={copyLink}>
                <Link2 size={16} /> Copier le lien
              </button>
            )}
            {playlist.isOwner && (
              <PopMenu button={<button className="btn btn-ghost btn-sm !px-2.5"><MoreVertical size={16} /></button>}>
                {(close) => (
                  <>
                    <button className="menu-item" onClick={() => { close(); setEditOpen(true); }}>
                      <Pencil size={15} /> Modifier (nom, visibilité…)
                    </button>
                    <button
                      className="menu-item menu-item-danger"
                      onClick={async () => { close(); if (await confirmDialog({ title: 'Supprimer la playlist', message: `Supprimer la playlist « ${playlist.name} » ?`, danger: true, confirmLabel: 'Supprimer' })) deletePlaylist(); }}
                    >
                      <Trash2 size={15} /> Supprimer la playlist
                    </button>
                  </>
                )}
              </PopMenu>
            )}
          </div>
        </div>
      </header>

      {tracks.length === 0 ? (
        <EmptyState
          icon={<Music size={36} />}
          title="Playlist vide"
          hint="Ajoutez des morceaux depuis votre bibliothèque via le menu ⋯ d'un morceau."
          action={<a href="/library" className="btn btn-accent btn-sm"><Plus size={14} /> Parcourir ma bibliothèque</a>}
        />
      ) : (
        <div className="flex flex-col gap-0.5">
          {tracks.map((t, i) => (
            <div
              key={t.id}
              draggable={playlist.isOwner}
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (dragIndex !== null && playlist.isOwner) onReorder(dragIndex, i); setDragIndex(null); }}
              className={`flex items-center ${playlist.isOwner ? 'cursor-grab' : ''}`}
            >
              {playlist.isOwner && <GripVertical size={14} className="text-muted shrink-0 -mr-2" />}
              <div className="flex-1 min-w-0">
                <TrackRow
                  track={t}
                  index={i}
                  context={tracks}
                  label={playlist.name}
                  options={{
                    onPlayContext: (idx) => p.playQueue(tracks, idx, playlist.name),
                    onRemove: playlist.isOwner ? removeTrack : undefined,
                    showIndex: true,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <EditPlaylistModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        playlist={playlist}
        onSaved={(pl) => { setPlaylist({ ...pl, isSaved: playlist.isSaved }); window.dispatchEvent(new CustomEvent('sonora:playlists-changed')); }}
      />
    </div>
  );

  async function deletePlaylist() {
    try {
      await apiDelete(`/api/playlists/${playlist!.id}`);
      toast('Playlist supprimée', 'success');
      window.dispatchEvent(new CustomEvent('sonora:playlists-changed'));
      router.push('/library?tab=playlists');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  }
}

function EditPlaylistModal({
  open, onClose, playlist, onSaved,
}: {
  open: boolean;
  onClose: () => void;
  playlist: PlaylistJSON;
  onSaved: (pl: PlaylistJSON) => void;
}) {
  const [name, setName] = useState(playlist.name);
  const [description, setDescription] = useState(playlist.description);
  const [visibility, setVisibility] = useState(playlist.visibility);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(playlist.name);
      setDescription(playlist.description);
      setVisibility(playlist.visibility);
    }
  }, [open, playlist]);

  const save = async () => {
    setSaving(true);
    try {
      const pl = await apiPatch<PlaylistJSON>(`/api/playlists/${playlist.id}`, { name, description, visibility });
      onSaved(pl);
      toast('Playlist mise à jour', 'success');
      onClose();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Modifier la playlist">
      <div className="flex flex-col gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">Nom</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Description</label>
          <textarea className="input min-h-[70px] resize-none" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">Visibilité</label>
          <div className="flex flex-col gap-2">
            {([
              { id: 'private', label: 'Privée', desc: 'Visible uniquement par vous.' },
              { id: 'public', label: 'Publique', desc: 'Visible dans la communauté et par tous les membres.' },
              { id: 'link', label: 'Accessible par lien', desc: 'Toute personne ayant le lien de partage.' },
            ] as const).map((v) => (
              <button
                key={v.id}
                className={`flex items-start gap-3 p-3 rounded-xl border text-left ${visibility === v.id ? 'border-accent bg-raised' : 'border-line hover:border-accent/40'}`}
                onClick={() => setVisibility(v.id)}
              >
                {v.id === 'private' ? <Lock size={16} className="mt-0.5" /> : v.id === 'public' ? <Globe size={16} className="mt-0.5" /> : <LinkIcon size={16} className="mt-0.5" />}
                <span>
                  <span className="text-sm font-medium block">{v.label}</span>
                  <span className="text-xs text-muted">{v.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn btn-accent" onClick={save} disabled={saving || !name.trim()}>
            {saving ? <Spinner size={14} /> : 'Enregistrer'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
