import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser } from '@/lib/api';
import { db } from '@/db';
import { playlistToJSON } from '@/lib/queries';
import { newId, newToken } from '@/lib/ids';

/** GET /api/playlists — playlists créées + playlists enregistrées. */
export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    const own = db
      .prepare(
        `SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id
         WHERE p.user_id = ? ORDER BY p.updated_at DESC`
      )
      .all(user.id) as any[];
    const saved = db
      .prepare(
        `SELECT p.*, u.username, u.display_name FROM saved_playlists s
         JOIN playlists p ON p.id = s.playlist_id JOIN users u ON u.id = p.user_id
         WHERE s.user_id = ? ORDER BY s.created_at DESC`
      )
      .all(user.id) as any[];
    return json({
      own: own.map((p) => playlistToJSON(p, user)),
      saved: saved.map((p) => playlistToJSON(p, user)),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

const CreateBody = z.object({
  name: z.string().trim().min(1, 'Nom requis.').max(120),
  description: z.string().trim().max(1000).optional(),
  visibility: z.enum(['private', 'public', 'link']).optional(),
});

export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const body = CreateBody.safeParse(await req.json());
    if (!body.success) return fail(body.error.issues[0]?.message || 'Données invalides.', 400, 'validation');
    const id = newId();
    const now = Date.now();
    db.prepare(
      `INSERT INTO playlists (id, user_id, name, description, visibility, share_slug, track_count, total_duration, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, 0, 0, ?, ?)`
    ).run(id, user.id, body.data.name, body.data.description || '', body.data.visibility || 'private', now, now);
    const p = db.prepare('SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id WHERE p.id = ?').get(id);
    return json(playlistToJSON(p as any, user), 201);
  } catch (e) {
    return errorResponse(e);
  }
}
