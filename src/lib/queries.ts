import { db } from '@/db';
import { TrackRow } from './import';
import { SessionUser } from './session';

/* ===== Mappers JSON partagés API/client ===== */

export interface TrackJSON {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  year: number | null;
  trackNo: number | null;
  durationSec: number;
  format: string;
  mime: string;
  sizeBytes: number;
  bitrateKbps: number | null;
  sampleRate: number | null;
  source: string;
  sharedPublicly: boolean;
  playCount: number;
  lastPlayedAt: number | null;
  createdAt: number;
  audioUrl: string;
  coverUrl: string | null;
  hasCover: boolean;
  ownerId: string;
  ownerUsername: string | null;
  ownerDisplayName: string | null;
  isFavorite: boolean;
}

export function trackToJSON(row: TrackRow, viewer: SessionUser | null, owner?: { username: string; display_name: string } | null): TrackJSON {
  let isFavorite = false;
  if (viewer) {
    isFavorite = !!db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND track_id = ?').get(viewer.id, row.id);
  }
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    album: row.album || '',
    genre: row.genre || '',
    year: row.year ?? null,
    trackNo: row.track_no ?? null,
    durationSec: row.duration_sec || 0,
    format: row.format,
    mime: row.mime,
    sizeBytes: row.size_bytes,
    bitrateKbps: row.bitrate_kbps,
    sampleRate: row.sample_rate,
    source: row.source,
    sharedPublicly: !!row.shared_publicly,
    playCount: row.play_count || 0,
    lastPlayedAt: row.last_played_at ?? null,
    createdAt: row.created_at,
    audioUrl: `/api/tracks/${row.id}/audio`,
    coverUrl: row.cover_path ? `/api/tracks/${row.id}/cover?v=${row.updated_at}` : null,
    hasCover: !!row.cover_path,
    ownerId: row.user_id,
    ownerUsername: owner?.username ?? null,
    ownerDisplayName: owner?.display_name ?? null,
    isFavorite,
  };
}

export interface PlaylistJSON {
  id: string;
  name: string;
  description: string;
  visibility: string;
  shareSlug: string | null;
  trackCount: number;
  totalDuration: number;
  createdAt: number;
  updatedAt: number;
  coverUrl: string | null;
  ownerId: string;
  ownerUsername: string;
  ownerDisplayName: string;
  isOwner: boolean;
  isSaved: boolean;
}

export function playlistToJSON(p: any, viewer: SessionUser | null): PlaylistJSON {
  let isSaved = false;
  if (viewer && p.user_id !== viewer.id) {
    isSaved = !!db.prepare('SELECT 1 FROM saved_playlists WHERE user_id = ? AND playlist_id = ?').get(viewer.id, p.id);
  }
  return {
    id: p.id,
    name: p.name,
    description: p.description || '',
    visibility: p.visibility,
    // Le slug de partage n'a de sens que pour une playlist visible du demandeur.
    shareSlug: (viewer?.id === p.user_id || p.visibility !== 'private') ? (p.share_slug || null) : null,
    trackCount: p.track_count || 0,
    totalDuration: p.total_duration || 0,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    coverUrl: p.cover_path ? `/api/playlists/${p.id}/cover?v=${p.updated_at}` : null,
    ownerId: p.user_id,
    ownerUsername: p.username,
    ownerDisplayName: p.display_name || p.username,
    isOwner: viewer?.id === p.user_id,
    isSaved,
  };
}

export interface UserPublicJSON {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl?: string | null;
  createdAt: number;
  followers: number;
  following: number;
  isFollowing: boolean;
  tracksCount?: number;
  playlistsCount?: number;
}

export function userPublicJSON(u: any, viewer: SessionUser | null): UserPublicJSON {
  const followers = (db.prepare('SELECT COUNT(*) AS c FROM follows WHERE following_id = ?').get(u.id) as any).c;
  const following = (db.prepare('SELECT COUNT(*) AS c FROM follows WHERE follower_id = ?').get(u.id) as any).c;
  const isFollowing = viewer
    ? !!db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(viewer.id, u.id)
    : false;
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name || u.username,
    bio: u.bio || '',
    avatarUrl: u.avatar_path ? `/api/users/${u.username}/avatar?v=${u.created_at}` : null,
    coverUrl: u.cover_path ? `/api/users/${u.username}/cover?v=${u.updated_at ?? u.created_at}` : null,
    createdAt: u.created_at,
    followers,
    following,
    isFollowing,
  };
}

export function getTrackWithOwner(id: string): { row: TrackRow; owner: { username: string; display_name: string } } | null {
  const row = db
    .prepare(
      `SELECT t.*, u.username, u.display_name FROM tracks t JOIN users u ON u.id = t.user_id WHERE t.id = ?`
    )
    .get(id) as any;
  if (!row) return null;
  const owner = { username: row.username, display_name: row.display_name };
  return { row, owner };
}
