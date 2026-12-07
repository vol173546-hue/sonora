import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser } from '@/lib/api';
import { db } from '@/db';
import { playlistToJSON, trackToJSON, userPublicJSON } from '@/lib/queries';

/** Découverte : playlists populaires, morceaux récemment partagés, profils suggérés. */
export async function GET(req: NextRequest) {
  try {
    const viewer = requireUser(req);

    const popularPlaylists = db
      .prepare(
        `SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id
         WHERE p.visibility = 'public' ORDER BY p.track_count DESC, p.updated_at DESC LIMIT 10`
      )
      .all() as any[];

    const recentShared = db
      .prepare(
        `SELECT t.*, u.username, u.display_name FROM tracks t JOIN users u ON u.id = t.user_id
         WHERE t.shared_publicly = 1 AND t.user_id != ? ORDER BY t.updated_at DESC LIMIT 12`
      )
      .all(viewer.id) as any[];

    const recentPlaylists = db
      .prepare(
        `SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id
         WHERE p.visibility = 'public' ORDER BY p.created_at DESC LIMIT 8`
      )
      .all() as any[];

    const activeUsers = db
      .prepare(
        `SELECT u.*, (SELECT COUNT(*) FROM follows f WHERE f.following_id = u.id) AS followers
         FROM users u WHERE u.id != ? AND u.suspended_at IS NULL
         ORDER BY followers DESC, u.created_at ASC LIMIT 8`
      )
      .all(viewer.id) as any[];

    return json({
      popularPlaylists: popularPlaylists.map((p) => playlistToJSON(p, viewer)),
      recentPlaylists: recentPlaylists.map((p) => playlistToJSON(p, viewer)),
      recentShared: recentShared.map((t) => trackToJSON(t, viewer, { username: t.username, display_name: t.display_name })),
      users: activeUsers.map((u) => userPublicJSON(u, viewer)),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
