import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { getTrackRow } from '@/lib/import';
import { writeCoverFile, deleteQuiet } from '@/lib/files';
import { db } from '@/db';
import { IMAGE_EXT_MIME } from '@/lib/config';
import path from 'node:path';

type Params = { params: Promise<{ id: string }> };

/** Remplace la pochette d'un morceau (image JPG/PNG/WEBP, 8 Mo max). */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const row = getTrackRow(id);
    if (!row) throw new ApiError('Morceau introuvable.', 404, 'not_found');
    if (row.user_id !== user.id) throw new ApiError('Seul le propriétaire peut modifier la pochette.', 403, 'forbidden');

    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return fail('Aucune image reçue.', 400, 'no_file');
    if (file.size > 8 * 1024 * 1024) return fail('Image trop lourde (8 Mo maximum).', 413, 'too_large');
    const ext = path.extname(file.name).toLowerCase();
    if (!IMAGE_EXT_MIME[ext]) return fail('Formats acceptés : JPG, PNG, WEBP, GIF.', 415, 'bad_type');

    const buffer = Buffer.from(await file.arrayBuffer());
    if (row.cover_path) deleteQuiet(row.cover_path);
    const rel = writeCoverFile(id, buffer, ext);
    db.prepare('UPDATE tracks SET cover_path = ?, updated_at = ? WHERE id = ?').run(rel, Date.now(), id);
    return json({ ok: true, coverUrl: `/api/tracks/${id}/cover?v=${Date.now()}` });
  } catch (e) {
    return errorResponse(e);
  }
}

