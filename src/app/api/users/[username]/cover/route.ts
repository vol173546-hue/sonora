import { NextRequest } from 'next/server';
import { db } from '@/db';
import { checkOrigin, errorResponse, json, fail, requireUser } from '@/lib/api';
import { serveFile, writeUserCoverFile, deleteQuiet, mimeFromExt } from '@/lib/files';
import { IMAGE_EXT_MIME } from '@/lib/config';
import path from 'node:path';

const MAX_COVER_BYTES = 8 * 1024 * 1024;

type Params = { params: Promise<{ username: string }> };

function getRow(username: string): { cover_path: string | null; updated_at: number; created_at: number } | undefined {
  return db
    .prepare('SELECT cover_path, updated_at, created_at FROM users WHERE username = ? COLLATE NOCASE')
    .get(username) as any;
}

/** Bannière de profil (publique). */
export async function GET(req: NextRequest, { params }: Params) {
  const { username } = await params;
  const row = getRow(username);
  if (!row || !row.cover_path) return new Response('Not found', { status: 404 });
  return serveFile(row.cover_path, mimeFromExt(row.cover_path), req.headers.get('range'), 600);
}

/** Import / remplacement de la bannière (propriétaire uniquement). */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { username } = await params;
    if (user.username.toLowerCase() !== username.toLowerCase()) {
      return fail('Vous ne pouvez modifier que votre propre bannière.', 403, 'forbidden');
    }
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return fail('Aucune image reçue.', 400, 'no_file');
    if (file.size > MAX_COVER_BYTES) return fail('Image trop lourde (8 Mo maximum).', 413, 'too_large');
    const ext = path.extname(file.name).toLowerCase();
    if (!IMAGE_EXT_MIME[ext]) return fail('Formats acceptés : JPG, PNG, WEBP, GIF.', 415, 'bad_type');

    const buffer = Buffer.from(await file.arrayBuffer());
    const rel = writeUserCoverFile(user.id, buffer, ext);
    const previous = (getRow(username)?.cover_path ?? null) as string | null;
    if (previous && previous !== rel) deleteQuiet(previous);
    db.prepare('UPDATE users SET cover_path = ?, updated_at = ? WHERE id = ?').run(rel, Date.now(), user.id);
    return json({ ok: true, coverUrl: `/api/users/${user.username}/cover?v=${Date.now()}` });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Suppression de la bannière (retour au dégradé neutre). */
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { username } = await params;
    if (user.username.toLowerCase() !== username.toLowerCase()) {
      return fail('Vous ne pouvez modifier que votre propre bannière.', 403, 'forbidden');
    }
    const row = getRow(username);
    if (row?.cover_path) {
      deleteQuiet(row.cover_path);
      db.prepare('UPDATE users SET cover_path = NULL, updated_at = ? WHERE id = ?').run(Date.now(), user.id);
    }
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
