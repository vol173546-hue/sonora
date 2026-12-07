import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser, pageParams, ApiError } from '@/lib/api';
import { db } from '@/db';
import { postToJSON, POST_SELECT } from '@/lib/community';

type Params = { params: Promise<{ username: string }> };

/** Publications d'un utilisateur (visibles si non masquées). */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const viewer = requireUser(req);
    const { username } = await params;
    const { page, limit, offset } = pageParams(new URL(req.url));
    const u = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE AND suspended_at IS NULL').get(username) as any;
    if (!u) throw new ApiError('Utilisateur introuvable.', 404, 'not_found');

    const total = (db.prepare('SELECT COUNT(*) AS c FROM posts WHERE user_id = ? AND hidden = 0').get(u.id) as any).c;
    const rows = db
      .prepare(`${POST_SELECT} WHERE p.user_id = ? AND p.hidden = 0 ORDER BY p.created_at DESC LIMIT ? OFFSET ?`)
      .all(u.id, limit, offset) as any[];
    return json({
      items: rows.map((r) => postToJSON(r, viewer)),
      page, limit, total,
      hasMore: offset + rows.length < total,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
