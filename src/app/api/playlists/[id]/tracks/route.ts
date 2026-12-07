import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { getTrackRow } from '@/lib/import';

type Params = { params: Promise<{ id: string }> };

function getPlaylist(id: string) {
  return db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as any;
}

function recompute(id: string) {
  db.prepare(
    `UPDATE playlists SET
       track_count = (SELECT COUNT(*) FROM playlist_tracks WHERE playlist_id = ?),
       total_duration = COALESCE((SELECT SUM(t.duration_sec) FROM playlist_tracks pt JOIN tracks t ON t.id = pt.track_id WHERE pt.playlist_id = ?), 0),
       updated_at = ?
     WHERE id = ?`
  ).run(id, id, Date.now(), id);
}

/** Ajouter un morceau. */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const p = getPlaylist(id);
    if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
    if (p.user_id !== user.id) throw new ApiError('Seul le propriétaire peut modifier cette playlist.', 403, 'forbidden');

    const body = z.object({ trackId: z.string().min(1) }).safeParse(await req.json());
    if (!body.success) return fail('trackId requis.', 400, 'validation');

    const track = getTrackRow(body.data.trackId);
    if (!track) throw new ApiError('Morceau introuvable.', 404, 'not_found');
    if (track.user_id !== user.id && !track.shared_publicly) {
      throw new ApiError('Ce morceau ne peut pas être ajouté (privé et non partagé).', 403, 'forbidden');
    }

    const maxPos = (db.prepare('SELECT COALESCE(MAX(position), 0) AS m FROM playlist_tracks WHERE playlist_id = ?').get(id) as any).m;
    db.prepare('INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)').run(
      id, track.id, maxPos + 1, Date.now()
    );
    recompute(id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Réordonner : { orderedIds: [trackId...] } */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const p = getPlaylist(id);
    if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
    if (p.user_id !== user.id) throw new ApiError('Action non autorisée.', 403, 'forbidden');

    const body = z.object({ orderedIds: z.array(z.string()).min(1).max(2000) }).safeParse(await req.json());
    if (!body.success) return fail('orderedIds requis.', 400, 'validation');

    // La liste doit couvrir exactement les morceaux de la playlist,
    // sinon les positions deviendraient incohérentes (doublons/trous).
    const currentIds = (db.prepare('SELECT track_id FROM playlist_tracks WHERE playlist_id = ?').all(id) as any[]).map((r) => r.track_id);
    const wanted = new Set(body.data.orderedIds);
    if (wanted.size !== body.data.orderedIds.length || currentIds.length !== body.data.orderedIds.length || !currentIds.every((tid) => wanted.has(tid))) {
      return fail('La liste ne correspond pas aux morceaux de la playlist.', 400, 'bad_order');
    }

    const update = db.prepare('UPDATE playlist_tracks SET position = ? WHERE playlist_id = ? AND track_id = ?');
    db.transaction(() => {
      body.data.orderedIds.forEach((tid, i) => update.run(i + 1, id, tid));
    })();
    recompute(id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Retirer un morceau : ?trackId=... */
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const p = getPlaylist(id);
    if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
    if (p.user_id !== user.id) throw new ApiError('Action non autorisée.', 403, 'forbidden');

    const trackId = new URL(req.url).searchParams.get('trackId');
    if (!trackId) return fail('trackId requis.', 400, 'validation');
    db.prepare('DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?').run(id, trackId);
    // recompression des positions
    db.prepare(
      `UPDATE playlist_tracks SET position = (
         SELECT COUNT(*) FROM playlist_tracks pt2 WHERE pt2.playlist_id = playlist_tracks.playlist_id AND pt2.position <= playlist_tracks.position
       ) WHERE playlist_id = ?`
    ).run(id);
    recompute(id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
