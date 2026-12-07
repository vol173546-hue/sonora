import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser } from '@/lib/api';
import { db } from '@/db';
import { trackToJSON, playlistToJSON, userPublicJSON } from '@/lib/queries';

function like(q: string): string {
  return `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
}

/** GET /api/search?q=... — résultats groupés par catégorie. */
export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    const q = (new URL(req.url).searchParams.get('q') || '').trim();
    if (!q) {
      return json({ q, tracks: [], communityTracks: [], playlists: [], users: [], albums: [], artists: [] });
    }
    const L = like(q);
    const limit = 12;

    const tracks = db
      .prepare(
        `SELECT t.*, u.username, u.display_name FROM tracks t JOIN users u ON u.id = t.user_id
         WHERE t.user_id = ? AND (t.title LIKE ? ESCAPE '\\' OR t.artist LIKE ? ESCAPE '\\' OR t.album LIKE ? ESCAPE '\\')
         ORDER BY t.created_at DESC LIMIT ?`
      )
      .all(user.id, L, L, L, limit) as any[];

    const communityTracks = db
      .prepare(
        `SELECT t.*, u.username, u.display_name FROM tracks t JOIN users u ON u.id = t.user_id
         WHERE t.user_id != ? AND t.shared_publicly = 1 AND (t.title LIKE ? ESCAPE '\\' OR t.artist LIKE ? ESCAPE '\\')
         ORDER BY t.created_at DESC LIMIT ?`
      )
      .all(user.id, L, L, limit) as any[];

    const playlists = db
      .prepare(
        `SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id
         WHERE p.visibility IN ('public','link') AND (p.name LIKE ? ESCAPE '\\' OR u.username LIKE ? ESCAPE '\\')
         ORDER BY p.updated_at DESC LIMIT ?`
      )
      .all(L, L, limit) as any[];

    const users = db
      .prepare(
        `SELECT * FROM users WHERE (username LIKE ? ESCAPE '\\' OR display_name LIKE ? ESCAPE '\\') AND suspended_at IS NULL
         ORDER BY created_at ASC LIMIT ?`
      )
      .all(L, L, limit) as any[];

    const albums = db
      .prepare(
        `SELECT t.album AS name, t.artist AS artist, COUNT(*) AS count,
                (SELECT t2.id FROM tracks t2 WHERE t2.user_id = t.user_id AND t2.album = t.album AND t2.cover_path IS NOT NULL LIMIT 1) AS coverTrackId
         FROM tracks t WHERE t.user_id = ? AND t.album != '' AND t.album LIKE ? ESCAPE '\\'
         GROUP BY t.album, t.artist ORDER BY MAX(t.created_at) DESC LIMIT ?`
      )
      .all(user.id, L, limit) as any[];

    const artists = db
      .prepare(
        `SELECT t.artist AS name, COUNT(*) AS count,
                (SELECT t2.id FROM tracks t2 WHERE t2.user_id = t.user_id AND t2.artist = t.artist AND t2.cover_path IS NOT NULL LIMIT 1) AS coverTrackId
         FROM tracks t WHERE t.user_id = ? AND t.artist LIKE ? ESCAPE '\\'
         GROUP BY t.artist ORDER BY count DESC LIMIT ?`
      )
      .all(user.id, L, limit) as any[];

    return json({
      q,
      tracks: tracks.map((r) => trackToJSON(r, user, { username: r.username, display_name: r.display_name })),
      communityTracks: communityTracks.map((r) => trackToJSON(r, user, { username: r.username, display_name: r.display_name })),
      playlists: playlists.map((p) => playlistToJSON(p, user)),
      users: users.map((u) => userPublicJSON(u, user)),
      albums: albums.map((a) => ({ key: `${a.artist}::${a.name}`, name: a.name, artist: a.artist, count: a.count, coverTrackId: a.coverTrackId })),
      artists: artists.map((a) => ({ key: a.name, name: a.name, count: a.count, coverTrackId: a.coverTrackId })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
