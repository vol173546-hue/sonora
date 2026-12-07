import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { postToJSON, POST_SELECT } from '@/lib/community';

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const viewer = requireUser(req);
    const { id } = await params;
    const row = db.prepare(`${POST_SELECT} WHERE p.id = ? AND p.hidden = 0`).get(id) as any;
    if (!row) throw new ApiError('Publication introuvable.', 404, 'not_found');
    return json(postToJSON(row, viewer));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as any;
    if (!row) throw new ApiError('Publication introuvable.', 404, 'not_found');
    if (row.user_id !== user.id && user.role !== 'admin') {
      throw new ApiError('Suppression non autorisée.', 403, 'forbidden');
    }
    db.prepare('DELETE FROM posts WHERE id = ?').run(id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
