import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser } from '@/lib/api';
import { db } from '@/db';

/** Artistes de la bibliothèque de l'utilisateur. */
export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    const rows = db
      .prepare(
        `SELECT t.artist AS name, COUNT(*) AS count, SUM(t.duration_sec) AS duration, MAX(t.created_at) AS lastAdded,
                (SELECT t2.id FROM tracks t2 WHERE t2.user_id = t.user_id AND t2.artist = t.artist AND t2.cover_path IS NOT NULL LIMIT 1) AS coverTrackId
         FROM tracks t
         WHERE t.user_id = ?
         GROUP BY t.artist
         ORDER BY count DESC, name COLLATE NOCASE ASC`
      )
      .all(user.id) as any[];
    return json({
      items: rows.map((r) => ({
        key: r.name,
        name: r.name,
        count: r.count,
        duration: r.duration || 0,
        coverTrackId: r.coverTrackId || null,
      })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
