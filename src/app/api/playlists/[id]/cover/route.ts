import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { writeCoverFile, deleteQuiet, serveFile } from '@/lib/files';
import { IMAGE_EXT_MIME } from '@/lib/config';
import path from 'node:path';

type Params = { params: Promise<{ id: string }> };

const MAX_COVER_BYTES = 8 * 1024 * 1024;

export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const p = db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as any;
    if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
    if (p.user_id !== user.id) throw new ApiError('Action non autorisée.', 403, 'forbidden');

    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return fail('Aucune image reçue.', 400, 'no_file');
    if (file.size > MAX_COVER_BYTES) return fail('Image trop lourde (8 Mo maximum).', 413, 'too_large');
    const ext = path.extname(file.name).toLowerCase();
    if (!IMAGE_EXT_MIME[ext]) return fail('Formats acceptés : JPG, PNG, WEBP.', 415, 'bad_type');

    const buffer = Buffer.from(await file.arrayBuffer());
    if (p.cover_path) deleteQuiet(p.cover_path);
    const rel = writeCoverFile(id, buffer, ext);
    db.prepare('UPDATE playlists SET cover_path = ?, updated_at = ? WHERE id = ?').run(rel, Date.now(), id);
    return json({ ok: true, coverUrl: `/api/playlists/${id}/cover?v=${Date.now()}` });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function GET(req: NextRequest, { params }: Params) {
  try {
    // La pochette d'une playlist privée ne se sert qu'à son propriétaire ;
    // les playlists partagées (public/link) restent visibles aux connectés.
    const user = requireUser(req);
    const { id } = await params;
    const p = db.prepare('SELECT cover_path, user_id, visibility FROM playlists WHERE id = ?').get(id) as any;
    if (!p || !p.cover_path) return new Response('Not found', { status: 404 });
    if (p.user_id !== user.id && p.visibility === 'private') return new Response('Not found', { status: 404 });
    const mime = p.cover_path.endsWith('.png') ? 'image/png' : p.cover_path.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
    return serveFile(p.cover_path, mime, req.headers.get('range'), 300);
  } catch (e) {
    return errorResponse(e);
  }
}
