import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { getTrackRow } from '@/lib/import';

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const row = getTrackRow(id);
    if (!row) throw new ApiError('Morceau introuvable.', 404, 'not_found');
    if (row.user_id !== user.id) throw new ApiError('Uniquement vos propres morceaux.', 403, 'forbidden');
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, track_id, created_at) VALUES (?, ?, ?)').run(user.id, id, Date.now());
    return json({ ok: true, isFavorite: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND track_id = ?').run(user.id, id);
    return json({ ok: true, isFavorite: false });
  } catch (e) {
    return errorResponse(e);
  }
}
