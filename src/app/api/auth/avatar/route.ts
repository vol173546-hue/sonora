import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, fail, requireUser } from '@/lib/api';
import { writeAvatarFile, deleteQuiet, mimeFromExt } from '@/lib/files';
import { db } from '@/db';
import { IMAGE_EXT_MIME } from '@/lib/config';
import path from 'node:path';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return fail('Aucune image reçue.', 400, 'no_file');
    if (file.size > MAX_AVATAR_BYTES) return fail('Image trop lourde (5 Mo maximum).', 413, 'too_large');
    const ext = path.extname(file.name).toLowerCase();
    if (!IMAGE_EXT_MIME[ext]) return fail('Formats acceptés : JPG, PNG, WEBP, GIF.', 415, 'bad_type');

    const buffer = Buffer.from(await file.arrayBuffer());
    const rel = writeAvatarFile(user.id, buffer, ext);
    // Ne supprime l'ancien fichier que s'il diffère (sinon on effacerait le nouveau).
    if (user.avatarPath && user.avatarPath !== rel) deleteQuiet(user.avatarPath);
    db.prepare('UPDATE users SET avatar_path = ?, updated_at = ? WHERE id = ?').run(rel, Date.now(), user.id);
    return json({ ok: true, avatarUrl: `/api/auth/avatar?v=${Date.now()}` });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    if (!user.avatarPath) return new Response('Not found', { status: 404 });
    const { serveFile } = await import('@/lib/files');
    return serveFile(user.avatarPath, mimeFromExt(user.avatarPath), req.headers.get('range'), 300);
  } catch (e) {
    return errorResponse(e);
  }
}
