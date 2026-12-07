import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser, pageParams } from '@/lib/api';
import { db } from '@/db';
import { postToJSON, POST_SELECT } from '@/lib/community';

/**
 * GET /api/feed?tab=foryou|all|following&page=1
 * - all       : fil chronologique public
 * - following : publications des profils suivis
 * - foryou    : recommandations selon les goûts (artistes écoutés, favoris,
 *               bibliothèque) — un habitué de l'électro ne se voit pas proposer
 *               autre chose ; les nouveautés des profils suivis remontent aussi.
 */
export async function GET(req: NextRequest) {
  try {
    const viewer = requireUser(req);
    const url = new URL(req.url);
    const { page, limit, offset } = pageParams(url);
    const tabParam = url.searchParams.get('tab') || 'foryou';
    const tab = ['foryou', 'all', 'following'].includes(tabParam) ? tabParam : 'foryou';

    if (tab === 'all' || tab === 'following') {
      let where = 'p.hidden = 0';
      const params: any[] = [];
      if (tab === 'following') {
        where += ' AND p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?)';
        params.push(viewer.id);
      }
      const total = (db.prepare(`SELECT COUNT(*) AS c FROM posts p WHERE ${where}`).get(...params) as any).c;
      const rows = db
        .prepare(`${POST_SELECT} WHERE ${where} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`)
        .all(...params, limit, offset) as any[];
      return json({
        items: rows.map((r) => postToJSON(r, viewer)),
        page, limit, total,
        hasMore: offset + rows.length < total,
      });
    }

    // ===== « Pour toi » : score par goûts musicaux =====
    const weights = new Map<string, number>();
    const add = (artist: string | null | undefined, w: number) => {
      const a = (artist || '').trim().toLowerCase();
      if (!a) return;
      weights.set(a, (weights.get(a) || 0) + w);
    };
    // Écoutes récentes (fort poids), favoris, puis propre bibliothèque.
    const history = db
      .prepare(
        `SELECT t.artist, COUNT(*) AS c FROM play_history h
         JOIN tracks t ON t.id = h.track_id WHERE h.user_id = ? GROUP BY t.artist`
      )
      .all(viewer.id) as { artist: string; c: number }[];
    for (const r of history) add(r.artist, 2 * Math.min(r.c, 10));
    const favs = db
      .prepare(`SELECT t.artist FROM favorites f JOIN tracks t ON t.id = f.track_id WHERE f.user_id = ?`)
      .all(viewer.id) as { artist: string }[];
    for (const r of favs) add(r.artist, 3);
    const own = db.prepare(`SELECT DISTINCT artist FROM tracks WHERE user_id = ?`).all(viewer.id) as { artist: string }[];
    for (const r of own) add(r.artist, 1);

    const followedIds = new Set(
      (db.prepare('SELECT following_id FROM follows WHERE follower_id = ?').all(viewer.id) as any[]).map((r) => r.following_id)
    );

    // Candidats : 150 dernières publications publiques (les siennes exclues).
    const candidates = db
      .prepare(`${POST_SELECT} WHERE p.hidden = 0 AND p.user_id != ? ORDER BY p.created_at DESC LIMIT 150`)
      .all(viewer.id) as any[];
    const now = Date.now();
    const artistCache = new Map<string, string | null>();
    const trackArtist = (trackId: string | null): string | null => {
      if (!trackId) return null;
      if (artistCache.has(trackId)) return artistCache.get(trackId)!;
      const row = db.prepare('SELECT artist FROM tracks WHERE id = ?').get(trackId) as { artist: string } | undefined;
      const a = row?.artist ?? null;
      artistCache.set(trackId, a);
      return a;
    };

    const scored = candidates.map((row) => {
      let score = 0;
      const artist = trackArtist(row.track_id);
      if (artist) {
        const w = weights.get(artist.trim().toLowerCase());
        if (w) score += 4 * Math.min(w, 8); // correspondance directe de goût
      }
      if (followedIds.has(row.user_id)) score += 2.5; // nouveautés des profils suivis
      if (followedIds.size > 0) {
        const likeBoost = (
          db
            .prepare(
              `SELECT COUNT(*) AS c FROM post_likes WHERE post_id = ? AND user_id IN
               (${Array.from(followedIds).map(() => '?').join(',')})`
            )
            .get(row.id, ...Array.from(followedIds)) as { c: number }
        ).c;
        score += Math.min(likeBoost, 3); // apprécié par mes abonnements
      }
      score += row.like_count || 0;
      const ageDays = (now - row.created_at) / 86_400_000;
      score += Math.max(0, 2 - ageDays / 7); // fraîcheur
      return { row, score };
    });
    scored.sort((a, b) => b.score - a.score || b.row.created_at - a.row.created_at);

    const pageRows = scored.slice(offset, offset + limit).map((s) => s.row);
    return json({
      items: pageRows.map((r) => postToJSON(r, viewer)),
      page, limit,
      total: scored.length,
      hasMore: offset + pageRows.length < scored.length,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
