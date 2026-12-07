import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { playlistToJSON, trackToJSON } from '@/lib/queries';
import { newToken } from '@/lib/ids';
import { canViewPlaylist } from '@/lib/permissions';
import { deleteQuiet } from '@/lib/files';

type Params = { params: Promise<{ id: string }> };

function getPlaylist(id: string) {
  return db
    .prepare('SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id WHERE p.id = ?')
    .get(id) as any;
}

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = requireUser(req);
    const { id } = await params;
    const p = getPlaylist(id);
    if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
    if (!canViewPlaylist(user, p) && p.visibility === 'private') {
      throw new ApiError('Cette playlist est privée.', 403, 'forbidden');
    }
    const tracks = db
      .prepare(
        `SELECT t.*, u.username, u.display_name FROM playlist_tracks pt
         JOIN tracks t ON t.id = pt.track_id JOIN users u ON u.id = t.user_id
         WHERE pt.playlist_id = ? ORDER BY pt.position ASC`
      )
      .all(id) as any[];
    const jsonTracks = tracks.map((t) => trackToJSON(t, user, { username: t.username, display_name: t.display_name }));
    return json({ playlist: playlistToJSON(p, user), tracks: jsonTracks });
  } catch (e) {
    return errorResponse(e);
  }
}

const PatchBody = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  visibility: z.enum(['private', 'public', 'link']).optional(),
});

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const p = getPlaylist(id);
    if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
    if (p.user_id !== user.id) throw new ApiError('Seul le propriétaire peut modifier cette playlist.', 403, 'forbidden');

    const body = PatchBody.safeParse(await req.json());
    if (!body.success) return fail(body.error.issues[0]?.message || 'Données invalides.', 400, 'validation');
    const d = body.data;

    let slug = p.share_slug;
    if (d.visibility === 'link' && !slug) slug = newToken(12);
    if (d.visibility === 'private') slug = null;

    db.prepare(
      `UPDATE playlists SET name = COALESCE(?, name), description = COALESCE(?, description),
        visibility = COALESCE(?, visibility), share_slug = ?, updated_at = ? WHERE id = ?`
    ).run(d.name ?? null, d.description ?? null, d.visibility ?? null, slug, Date.now(), id);
    return json(playlistToJSON(getPlaylist(id), user));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const p = getPlaylist(id);
    if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
    if (p.user_id !== user.id && user.role !== 'admin') {
      throw new ApiError('Suppression non autorisée.', 403, 'forbidden');
    }
    deleteQuiet(p.cover_path);
    db.prepare('DELETE FROM playlists WHERE id = ?').run(id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
