import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser } from '@/lib/api';
import { db } from '@/db';
import { userPublicJSON } from '@/lib/queries';

/** Utilisateurs suggérés : les plus suivis + similarité de goûts (artistes partagés). */
export async function GET(req: NextRequest) {
  try {
    const me = requireUser(req);

    const candidates = db
      .prepare(
        `SELECT u.*, (SELECT COUNT(*) FROM follows f WHERE f.following_id = u.id) AS followers
         FROM users u WHERE u.id != ? AND u.suspended_at IS NULL
         ORDER BY followers DESC, u.created_at ASC LIMIT 60`
      )
      .all(me.id) as any[];

    // Artistes de ma bibliothèque/favoris
    const myArtists = new Set<string>(
      (
        db.prepare(
          `SELECT DISTINCT artist FROM tracks WHERE user_id = ? AND play_count > 0
           UNION SELECT t.artist FROM favorites f JOIN tracks t ON t.id = f.track_id WHERE f.user_id = ?`
        ).all(me.id, me.id) as any[]
      ).map((r) => r.artist.toLowerCase())
    );

    const items = candidates.map((u) => {
      const theirArtists = (
        db.prepare(
          `SELECT DISTINCT artist FROM tracks WHERE user_id = ? AND shared_publicly = 1 AND artist != ''
           UNION SELECT t.artist FROM playlist_tracks pt JOIN playlists p ON p.id = pt.playlist_id JOIN tracks t ON t.id = pt.track_id
           WHERE p.user_id = ? AND p.visibility = 'public'`
        ).all(u.id, u.id) as any[]
      ).map((r) => r.artist.toLowerCase());
      const common = theirArtists.filter((a) => a && myArtists.has(a)).length;
      return { user: userPublicJSON(u, me), sharedArtists: common };
    });

    items.sort((a, b) => b.sharedArtists - a.sharedArtists || b.user.followers - a.user.followers);
    return json({ items: items.slice(0, 12) });
  } catch (e) {
    return errorResponse(e);
  }
}
