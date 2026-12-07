import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser, pageParams } from '@/lib/api';
import { db } from '@/db';
import { trackToJSON } from '@/lib/queries';

/**
 * GET /api/tracks
 * Filtres : q (recherche), album, artist, fav=1 (favoris), shared=1 (partagés par moi),
 * username (morceaux publics d'un utilisateur), sort, page, limit.
 */
export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    const url = new URL(req.url);
    const { page, limit, offset } = pageParams(url);
    const q = (url.searchParams.get('q') || '').trim();
    const album = url.searchParams.get('album') || '';
    const artist = url.searchParams.get('artist') || '';
    const fav = url.searchParams.get('fav') === '1';
    const shared = url.searchParams.get('shared') === '1';
    const username = url.searchParams.get('username') || '';
    const sort = url.searchParams.get('sort') || 'recent';

    const where: string[] = [];
    const whereParams: any[] = [];
    const joinParams: any[] = [];

    if (username) {
      where.push('u.username = ? COLLATE NOCASE AND t.shared_publicly = 1');
      whereParams.push(username);
    } else if (shared) {
      where.push('t.user_id = ? AND t.shared_publicly = 1');
      whereParams.push(user.id);
    } else {
      where.push('t.user_id = ?');
      whereParams.push(user.id);
    }
    if (q) {
      where.push('(t.title LIKE ? ESCAPE "\\") OR (t.artist LIKE ? ESCAPE "\\") OR (t.album LIKE ? ESCAPE "\\")');
      const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
      whereParams.push(like, like, like);
    }
    if (album) { where.push('t.album = ?'); whereParams.push(album); }
    if (artist) { where.push('t.artist = ?'); whereParams.push(artist); }

    let join = '';
    if (fav) {
      join = 'JOIN favorites f ON f.track_id = t.id AND f.user_id = ?';
      joinParams.push(user.id);
      where.push('t.user_id = ?');
      whereParams.push(user.id);
    }

    const orderMap: Record<string, string> = {
      recent: 't.created_at DESC',
      oldest: 't.created_at ASC',
      title: 't.title COLLATE NOCASE ASC',
      artist: 't.artist COLLATE NOCASE ASC, t.album COLLATE NOCASE ASC, t.track_no ASC',
      album: 't.album COLLATE NOCASE ASC, t.track_no ASC',
      duration: 't.duration_sec DESC',
      plays: 't.play_count DESC',
      recent_played: 't.last_played_at DESC NULLS LAST',
    };
    const orderBy = orderMap[sort] || orderMap.recent;

    const fromSql = `FROM tracks t JOIN users u ON u.id = t.user_id ${join} WHERE ${where.join(' AND ')}`;
    const allParams = [...joinParams, ...whereParams];

    const total = (db.prepare(`SELECT COUNT(*) AS c ${fromSql}`).get(...allParams) as any).c;
    const rows = db
      .prepare(`SELECT t.*, u.username, u.display_name ${fromSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
      .all(...allParams, limit, offset) as any[];

    const items = rows.map((r) => trackToJSON(r, user, { username: r.username, display_name: r.display_name }));
    return json({ items, page, limit, total, hasMore: offset + items.length < total });
  } catch (e) {
    return errorResponse(e);
  }
}
