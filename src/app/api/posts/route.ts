import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { newId } from '@/lib/ids';
import { getTrackRow } from '@/lib/import';

const Body = z.object({
  type: z.enum(['text', 'track', 'playlist']),
  content: z.string().trim().max(2000).optional(),
  trackId: z.string().optional(),
  playlistId: z.string().optional(),
});

/** Créer une publication (texte / partage de morceau / partage de playlist). */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const body = Body.safeParse(await req.json());
    if (!body.success) return fail('Publication invalide.', 400, 'validation');
    const { type, content, trackId, playlistId } = body.data;

    let track_id: string | null = null;
    let playlist_id: string | null = null;

    if (type === 'track') {
      if (!trackId) return fail('trackId requis.', 400, 'validation');
      const track = getTrackRow(trackId);
      if (!track) throw new ApiError('Morceau introuvable.', 404, 'not_found');
      if (track.user_id !== user.id) throw new ApiError('Vous ne pouvez partager que vos propres morceaux.', 403, 'forbidden');
      // Partager un morceau le rend écoutable par la communauté.
      db.prepare('UPDATE tracks SET shared_publicly = 1, updated_at = ? WHERE id = ?').run(Date.now(), track.id);
      track_id = track.id;
    } else if (type === 'playlist') {
      if (!playlistId) return fail('playlistId requis.', 400, 'validation');
      const p = db.prepare('SELECT * FROM playlists WHERE id = ?').get(playlistId) as any;
      if (!p) throw new ApiError('Playlist introuvable.', 404, 'not_found');
      if (p.user_id !== user.id) throw new ApiError('Vous ne pouvez partager que vos propres playlists.', 403, 'forbidden');
      if (p.visibility === 'private') {
        return fail("Rendez la playlist publique ou « par lien » avant de la partager.", 400, 'playlist_private');
      }
      playlist_id = p.id;
    } else if (!content || content.length === 0) {
      return fail('Contenu vide.', 400, 'validation');
    }

    const id = newId();
    db.prepare(
      'INSERT INTO posts (id, user_id, type, content, track_id, playlist_id, like_count, comment_count, hidden, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, ?)'
    ).run(id, user.id, type, content || '', track_id, playlist_id, Date.now());
    return json({ ok: true, id }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
