'use client';

import { useState } from 'react';
import { Heart, ListPlus, Pencil, Play, Share2, Trash2, ListEnd, User as UserIcon, Disc3, Flag } from 'lucide-react';
import { usePlayer } from '@/stores/player';
import { TrackJSON } from '@/lib/types';
import { apiPost, apiDelete } from '@/lib/fetcher';
import { toast } from '@/stores/toast';
import { confirmDialog, promptDialog } from '@/stores/dialog';
import { useSession } from '@/hooks/use-session';
import { Modal } from '@/components/ui';
import { AddToPlaylistContent } from '@/components/tracks/add-to-playlist';
import { EditTrackDialog } from '@/components/tracks/edit-dialog';
import { useRouter } from 'next/navigation';

const REPORT_REASONS = ['Contenu inapproprié', 'Violation de droits d’auteur', 'Spam', 'Autre'];

/** Actions contextuelles d'un morceau (utilisée par la barre de lecture et les listes). */
export function TrackMenuItems({ track, close }: { track: TrackJSON; close: () => void }) {
  const player = usePlayer.getState();
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  // Le serveur remplit ownerId pour tous : c'est le propriétaire DU morceau,
  // pas le visiteur. Comparer à la session pour éviter d'afficher des actions
  // qui échoueraient (modifier/supprimer un morceau partagé par un autre).
  const selfId = useSession((s) => s.self?.id);
  const isOwner = !!track.ownerId && track.ownerId === selfId;

  const doFavorite = async () => {
    close();
    try {
      if (track.isFavorite) {
        await apiDelete(`/api/tracks/${track.id}/favorite`);
        player.updateTrack({ ...track, isFavorite: false });
        toast('Retiré des favoris', 'success');
      } else {
        await apiPost(`/api/tracks/${track.id}/favorite`);
        player.updateTrack({ ...track, isFavorite: true });
        toast('Ajouté aux favoris', 'success');
      }
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const doShare = async () => {
    close();
    try {
      await apiPost('/api/posts', { type: 'track', trackId: track.id, content: '' });
      toast('Morceau partagé avec la communauté 🎉', 'success');
      player.updateTrack({ ...track, sharedPublicly: true });
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const doDelete = async () => {
    close();
    if (!(await confirmDialog({ title: 'Supprimer le morceau', message: `Supprimer « ${track.title} » de votre bibliothèque ? Cette action est définitive.`, danger: true, confirmLabel: 'Supprimer' }))) return;
    try {
      await apiDelete(`/api/tracks/${track.id}`);
      toast('Morceau supprimé', 'success');
      window.dispatchEvent(new CustomEvent('sonora:track-deleted', { detail: track.id }));
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const doReport = async () => {
    close();
    const reason = await promptDialog({ title: 'Motif du signalement ?', defaultValue: 'Contenu inapproprié', confirmLabel: 'Signaler' });
    if (!reason) return;
    try {
      await apiPost('/api/reports', { trackId: track.id, reason });
      toast('Signalement transmis. Merci.', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <button className="menu-item" onClick={() => { close(); player.playTrack(track, undefined, 'Lecture'); }}>
        <Play size={15} /> Lire maintenant
      </button>
      <button className="menu-item" onClick={() => { close(); player.addToQueue(track, false); toast('Sera lue ensuite'); }}>
        <ListEnd size={15} /> Lire ensuite
      </button>
      <button className="menu-item" onClick={() => { close(); player.addToQueue(track, true); toast('Ajouté à la file d’attente'); }}>
        <ListPlus size={15} /> Ajouter à la file
      </button>
      <div className="h-px bg-line my-1" />
      <button className="menu-item" onClick={doFavorite}>
        <Heart size={15} fill={track.isFavorite ? 'currentColor' : 'none'} />
        {track.isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      </button>
      {isOwner && (
        <button className="menu-item" onClick={() => { close(); setAddOpen(true); }}>
          <ListPlus size={15} /> Ajouter à une playlist
        </button>
      )}
      {isOwner && !track.sharedPublicly && (
        <button className="menu-item" onClick={doShare}>
          <Share2 size={15} /> Partager avec la communauté
        </button>
      )}
      {isOwner && (
        <button className="menu-item" onClick={() => { close(); setEditOpen(true); }}>
          <Pencil size={15} /> Modifier les infos
        </button>
      )}
      {!isOwner && (
        <>
          {track.ownerUsername && (
            <button className="menu-item" onClick={() => { close(); router.push(`/u/${track.ownerUsername}`); }}>
              <UserIcon size={15} /> Par @{track.ownerUsername}
            </button>
          )}
          <button className="menu-item menu-item-danger" onClick={doReport}>
            <Flag size={15} /> Signaler
          </button>
        </>
      )}
      {isOwner && (
        <>
          {track.album && (
            <button className="menu-item" onClick={() => { close(); router.push(`/library/album/${encodeURIComponent(track.album + '::' + track.artist)}`); }}>
              <Disc3 size={15} /> Voir l'album
            </button>
          )}
          <div className="h-px bg-line my-1" />
          <button className="menu-item menu-item-danger" onClick={doDelete}>
            <Trash2 size={15} /> Supprimer
          </button>
        </>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={`Ajouter « ${track.title} » à…`}>
        <AddToPlaylistContent trackId={track.id} onDone={() => { setAddOpen(false); close(); }} />
      </Modal>
      <EditTrackDialog open={editOpen} onClose={() => setEditOpen(false)} track={track} />
    </>
  );
}
