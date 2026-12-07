import { db } from '@/db';
import { SessionUser } from './session';
import { ApiError } from './api';

export type PlaylistVisibility = 'private' | 'public' | 'link';

export function canViewPlaylist(viewer: SessionUser | null, playlist: { user_id: string; visibility: string }): boolean {
  if (!viewer) return false;
  if (playlist.user_id === viewer.id) return true;
  return playlist.visibility === 'public' || playlist.visibility === 'link';
}

/**
 * Un morceau est écoutable par un visiteur si :
 * - il en est le propriétaire, OU
 * - il a été partagé explicitement (shared_publicly), OU
 * - il figure dans une playlist visible du visiteur, OU
 * - il est joint à une publication visible (les posts sont publics).
 */
export function canStreamTrack(viewer: SessionUser | null, track: { id: string; user_id: string; shared_publicly: number }): boolean {
  if (!viewer) return false;
  if (track.user_id === viewer.id) return true;
  if (track.shared_publicly) return true;
  const inPlaylist = db
    .prepare(
      `SELECT 1 FROM playlist_tracks pt JOIN playlists p ON p.id = pt.playlist_id
       WHERE pt.track_id = ? AND (p.user_id = ? OR p.visibility IN ('public','link')) LIMIT 1`
    )
    .get(track.id, viewer.id);
  if (inPlaylist) return true;
  const inPost = db.prepare(`SELECT 1 FROM posts WHERE track_id = ? AND hidden = 0 LIMIT 1`).get(track.id);
  return !!inPost;
}

export function assertCanStream(viewer: SessionUser | null, track: { id: string; user_id: string; shared_publicly: number }): void {
  if (!canStreamTrack(viewer, track)) {
    throw new ApiError('Ce morceau est privé.', 403, 'forbidden');
  }
}
