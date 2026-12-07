import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { getTrackRow, deleteTrackRow } from '@/lib/import';
import { trackToJSON, getTrackWithOwner } from '@/lib/queries';
import { db } from '@/db';
import { assertCanStream } from '@/lib/permissions';

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = requireUser(req);
    const { id } = await params;
    const found = getTrackWithOwner(id);
    if (!found) throw new ApiError('Morceau introuvable.', 404, 'not_found');
    assertCanStream(user, found.row);
    return json(trackToJSON(found.row, user, found.owner));
  } catch (e) {
    return errorResponse(e);
  }
}

const PatchBody = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  artist: z.string().trim().min(1).max(200).optional(),
  album: z.string().trim().max(200).optional(),
  genre: z.string().trim().max(120).optional(),
  year: z.number().int().min(1000).max(3000).nullable().optional(),
  sharedPublicly: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const row = getTrackRow(id);
    if (!row) throw new ApiError('Morceau introuvable.', 404, 'not_found');
    if (row.user_id !== user.id) throw new ApiError('Seul le propriétaire peut modifier ce morceau.', 403, 'forbidden');

    const body = PatchBody.safeParse(await req.json());
    if (!body.success) return fail(body.error.issues[0]?.message || 'Données invalides.', 400, 'validation');
    const d = body.data;

    db.prepare(
      `UPDATE tracks SET
        title = COALESCE(?, title), artist = COALESCE(?, artist), album = COALESCE(?, album),
        genre = COALESCE(?, genre), year = ?, shared_publicly = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      d.title ?? null, d.artist ?? null, d.album ?? null, d.genre ?? null,
      d.year === undefined ? row.year : d.year,
      d.sharedPublicly === undefined ? row.shared_publicly : d.sharedPublicly ? 1 : 0,
      Date.now(), id
    );
    const owner = { username: user.username, display_name: user.displayName };
    return json(trackToJSON(getTrackRow(id)!, user, owner));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const row = getTrackRow(id);
    if (!row) throw new ApiError('Morceau introuvable.', 404, 'not_found');
    if (row.user_id !== user.id && user.role !== 'admin') {
      throw new ApiError('Suppression non autorisée.', 403, 'forbidden');
    }
    // playlists touchées → recalcul des compteurs
    const affected = db.prepare('SELECT DISTINCT playlist_id FROM playlist_tracks WHERE track_id = ?').all(id) as any[];
    deleteTrackRow(row);
    const recompute = db.prepare(
      `UPDATE playlists SET
         track_count = (SELECT COUNT(*) FROM playlist_tracks WHERE playlist_id = playlists.id),
         total_duration = COALESCE((SELECT SUM(t.duration_sec) FROM playlist_tracks pt JOIN tracks t ON t.id = pt.track_id WHERE pt.playlist_id = playlists.id), 0),
         updated_at = updated_at
       WHERE id = ?`
    );
    for (const p of affected) recompute.run(p.playlist_id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
