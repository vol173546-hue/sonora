import { NextRequest } from 'next/server';
import { errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { userPublicJSON } from '@/lib/queries';

type Params = { params: Promise<{ username: string }> };

/** Profil public + goûts musicaux déduits des morceaux partagés et playlists publiques. */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const viewer = requireUser(req);
    const { username } = await params;
    const u = db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE AND suspended_at IS NULL').get(username) as any;
    if (!u) throw new ApiError('Utilisateur introuvable.', 404, 'not_found');

    const base = userPublicJSON(u, viewer);
    const sharedTracks = (db.prepare('SELECT COUNT(*) AS c FROM tracks WHERE user_id = ? AND shared_publicly = 1').get(u.id) as any).c;
    const publicPlaylists = (db.prepare("SELECT COUNT(*) AS c FROM playlists WHERE user_id = ? AND visibility = 'public'").get(u.id) as any).c;

    const topArtists = db
      .prepare(
        `SELECT artist, COUNT(*) AS n FROM (
           SELECT artist FROM tracks WHERE user_id = ? AND shared_publicly = 1
           UNION ALL
           SELECT t.artist FROM playlist_tracks pt JOIN playlists p ON p.id = pt.playlist_id JOIN tracks t ON t.id = pt.track_id
           WHERE p.user_id = ? AND p.visibility = 'public'
         ) WHERE artist != '' GROUP BY artist ORDER BY n DESC LIMIT 6`
      )
      .all(u.id, u.id) as any[];

    return json({
      ...base,
      tracksCount: sharedTracks,
      playlistsCount: publicPlaylists,
      topArtists: topArtists.map((a) => a.artist),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
