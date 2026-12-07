import { db } from '@/db';
import { SessionUser } from './session';
import { trackToJSON, playlistToJSON, TrackJSON, PlaylistJSON } from './queries';

export interface PostUserLite {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface PostJSONShape {
  id: string;
  type: 'text' | 'track' | 'playlist';
  content: string;
  createdAt: number;
  user: PostUserLite;
  track: TrackJSON | null;
  playlist: PlaylistJSON | null;
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  isOwn: boolean;
}

export function postToJSON(row: any, viewer: SessionUser | null): PostJSONShape {
  const user: PostUserLite = {
    id: row.user_id,
    username: row.username,
    displayName: row.display_name || row.username,
    avatarUrl: row.avatar_path ? `/api/users/${row.username}/avatar` : null,
  };
  let track: TrackJSON | null = null;
  if (row.track_id) {
    const t = db
      .prepare('SELECT t.*, u.username, u.display_name FROM tracks t JOIN users u ON u.id = t.user_id WHERE t.id = ?')
      .get(row.track_id) as any;
    if (t) track = trackToJSON(t, viewer, { username: t.username, display_name: t.display_name });
  }
  let playlist: PlaylistJSON | null = null;
  if (row.playlist_id) {
    const p = db
      .prepare('SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id WHERE p.id = ?')
      .get(row.playlist_id) as any;
    if (p) playlist = playlistToJSON(p, viewer);
  }
  const isLiked = viewer
    ? !!db.prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?').get(row.id, viewer.id)
    : false;
  return {
    id: row.id,
    type: row.type,
    content: row.content || '',
    createdAt: row.created_at,
    user,
    track,
    playlist,
    likeCount: row.like_count || 0,
    commentCount: row.comment_count || 0,
    isLiked,
    isOwn: viewer?.id === row.user_id,
  };
}

export const POST_SELECT = `
  SELECT p.*, u.username, u.display_name, u.avatar_path FROM posts p
  JOIN users u ON u.id = p.user_id`;
