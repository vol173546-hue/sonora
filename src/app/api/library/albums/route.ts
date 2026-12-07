import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser } from '@/lib/api';
import { db } from '@/db';

/** Albums de la bibliothèque de l'utilisateur (regroupés, avec pochette du premier morceau qui en a une). */
export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    const rows = db
      .prepare(
        `SELECT t.album AS name, t.artist AS artist, COUNT(*) AS count, SUM(t.duration_sec) AS duration,
                MAX(t.created_at) AS lastAdded,
                (SELECT t2.id FROM tracks t2 WHERE t2.user_id = t.user_id AND t2.album = t.album AND t2.artist = t.artist AND t2.cover_path IS NOT NULL LIMIT 1) AS coverTrackId
         FROM tracks t
         WHERE t.user_id = ? AND t.album != ''
         GROUP BY t.album, t.artist
         ORDER BY lastAdded DESC`
      )
      .all(user.id) as any[];
    return json({
      items: rows.map((r) => ({
        key: `${r.artist}::${r.name}`,
        name: r.name,
        artist: r.artist,
        count: r.count,
        duration: r.duration || 0,
        coverTrackId: r.coverTrackId || null,
      })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
