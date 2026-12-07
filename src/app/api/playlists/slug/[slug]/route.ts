import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { playlistToJSON, trackToJSON } from '@/lib/queries';

type Params = { params: Promise<{ slug: string }> };

/** Consultation d'une playlist par lien de partage (visibilité « link » ou « public »). */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = requireUser(req);
    const { slug } = await params;
    const p = db
      .prepare('SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id WHERE p.share_slug = ?')
      .get(slug) as any;
    if (!p) throw new ApiError('Lien de partage invalide ou expiré.', 404, 'not_found');
    if (p.visibility === 'private') throw new ApiError('Cette playlist est privée.', 403, 'forbidden');

    const tracks = db
      .prepare(
        `SELECT t.*, u.username, u.display_name FROM playlist_tracks pt
         JOIN tracks t ON t.id = pt.track_id JOIN users u ON u.id = t.user_id
         WHERE pt.playlist_id = ? ORDER BY pt.position ASC`
      )
      .all(p.id) as any[];
    return json({
      playlist: playlistToJSON(p, user),
      tracks: tracks.map((t) => trackToJSON(t, user, { username: t.username, display_name: t.display_name })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
