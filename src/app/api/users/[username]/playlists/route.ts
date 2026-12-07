import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { playlistToJSON } from '@/lib/queries';

type Params = { params: Promise<{ username: string }> };

/** Playlists publiques d'un utilisateur. */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const viewer = requireUser(req);
    const { username } = await params;
    const u = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE AND suspended_at IS NULL').get(username) as any;
    if (!u) throw new ApiError('Utilisateur introuvable.', 404, 'not_found');
    const rows = db
      .prepare(
        `SELECT p.*, u2.username, u2.display_name FROM playlists p JOIN users u2 ON u2.id = p.user_id
         WHERE p.user_id = ? AND (p.visibility = 'public' OR p.user_id = ?) ORDER BY p.updated_at DESC`
      )
      .all(u.id, viewer.id) as any[];
    return json({ items: rows.map((p) => playlistToJSON(p, viewer)) });
  } catch (e) {
    return errorResponse(e);
  }
}
