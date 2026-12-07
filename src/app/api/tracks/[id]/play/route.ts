import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { newId } from '@/lib/ids';
import { getTrackRow } from '@/lib/import';
import { assertCanStream } from '@/lib/permissions';

type Params = { params: Promise<{ id: string }> };

/** Enregistre une écoute (compteur + historique). Appelé au démarrage d'un morceau. */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const row = getTrackRow(id);
    if (!row) throw new ApiError('Morceau introuvable.', 404, 'not_found');
    assertCanStream(user, row);
    const now = Date.now();
    db.prepare('UPDATE tracks SET play_count = play_count + 1, last_played_at = ? WHERE id = ?').run(now, id);
    db.prepare('INSERT INTO play_history (id, user_id, track_id, played_at) VALUES (?, ?, ?, ?)').run(newId(), user.id, id, now);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
