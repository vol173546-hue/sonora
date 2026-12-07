import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';

type Params = { params: Promise<{ id: string }> };

/** Enregistrer une playlist publique/lien dans sa bibliothèque. */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const p = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as any;
    if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
    if (p.visibility === 'private' && p.user_id !== user.id) {
      throw new ApiError('Cette playlist est privée.', 403, 'forbidden');
    }
    if (p.user_id === user.id) return json({ ok: true, isSaved: true });
    db.prepare('INSERT OR IGNORE INTO saved_playlists (user_id, playlist_id, created_at) VALUES (?, ?, ?)').run(user.id, id, Date.now());
    return json({ ok: true, isSaved: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    db.prepare('DELETE FROM saved_playlists WHERE user_id = ? AND playlist_id = ?').run(user.id, id);
    return json({ ok: true, isSaved: false });
  } catch (e) {
    return errorResponse(e);
  }
}
