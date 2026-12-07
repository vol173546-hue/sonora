import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser } from '@/lib/api';
import { db } from '@/db';
import { trackToJSON, playlistToJSON, TrackJSON } from '@/lib/queries';
import { getStorageUsedBytes, getStorageLimitBytes } from '@/lib/import';
import { PostJSONShape, postToJSON, POST_SELECT } from '@/lib/community';

/** GET /api/home — toutes les sections du tableau de bord en un appel. */
export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    const me = user.id;

    // Reprendre l'écoute : derniers morceaux distincts de l'historique
    const continueRows = db
      .prepare(
        `SELECT t.*, u.username, u.display_name, MAX(h.played_at) AS lastPlay FROM play_history h
         JOIN tracks t ON t.id = h.track_id JOIN users u ON u.id = t.user_id
         WHERE h.user_id = ? GROUP BY t.id ORDER BY lastPlay DESC LIMIT 10`
      )
      .all(me) as any[];

    const recent = db
      .prepare('SELECT t.*, u.username, u.display_name FROM tracks t JOIN users u ON u.id = t.user_id WHERE t.user_id = ? ORDER BY t.created_at DESC LIMIT 12')
      .all(me) as any[];

    const favorites = db
      .prepare(
        `SELECT t.*, u.username, u.display_name FROM favorites f JOIN tracks t ON t.id = f.track_id JOIN users u ON u.id = t.user_id
         WHERE f.user_id = ? ORDER BY f.created_at DESC LIMIT 12`
      )
      .all(me) as any[];

    const playlists = db
      .prepare('SELECT p.*, u.username, u.display_name FROM playlists p JOIN users u ON u.id = p.user_id WHERE p.user_id = ? ORDER BY p.updated_at DESC LIMIT 12')
      .all(me) as any[];

    // Recommandations : artistes favoris de l'utilisateur → autres morceaux peu écoutés
    const topArtists = db
      .prepare(
        `SELECT artist, COUNT(*) AS n FROM (
           SELECT artist FROM tracks WHERE user_id = ? AND play_count > 0
           UNION ALL SELECT t.artist FROM favorites f JOIN tracks t ON t.id = f.track_id WHERE f.user_id = ?
         ) GROUP BY artist ORDER BY n DESC LIMIT 5`
      )
      .all(me, me) as any[];
    let recommended: TrackJSON[] = [];
    if (topArtists.length > 0) {
      const placeholders = topArtists.map(() => '?').join(',');
      const recRows = db
        .prepare(
          `SELECT t.*, u.username, u.display_name FROM tracks t JOIN users u ON u.id = t.user_id
           WHERE t.user_id = ? AND t.artist IN (${placeholders}) AND t.play_count <= 1
           ORDER BY t.created_at DESC LIMIT 12`
        )
        .all(me, ...topArtists.map((a: any) => a.artist)) as any[];
      recommended = recRows.map((r) => trackToJSON(r, user, { username: r.username, display_name: r.display_name }));
    }
    if (recommended.length === 0) {
      recommended = db
        .prepare(
          `SELECT t.*, u.username, u.display_name FROM tracks t JOIN users u ON u.id = t.user_id
           WHERE t.user_id = ? ORDER BY t.created_at DESC LIMIT 6`
        )
        .all(me)
        .map((r: any) => trackToJSON(r, user, { username: r.username, display_name: r.display_name }));
    }

    // Tendances : morceaux les plus écoutés par la communauté (14 jours), visibles par l'utilisateur
    const since = Date.now() - 14 * 24 * 3600 * 1000;
    const trendingRows = db
      .prepare(
        `SELECT t.*, u.username, u.display_name, COUNT(h.id) AS plays FROM play_history h
         JOIN tracks t ON t.id = h.track_id JOIN users u ON u.id = t.user_id
         WHERE h.played_at > ? AND (
           t.shared_publicly = 1 OR t.user_id = ?
           OR EXISTS (SELECT 1 FROM playlist_tracks pt JOIN playlists p ON p.id = pt.playlist_id WHERE pt.track_id = t.id AND p.visibility IN ('public','link'))
           OR EXISTS (SELECT 1 FROM posts po WHERE po.track_id = t.id AND po.hidden = 0)
         )
         GROUP BY t.id ORDER BY plays DESC LIMIT 10`
      )
      .all(since, me) as any[];

    // Publications récentes des profils suivis (POST_SELECT joint users : auteur complet)
    const followedPosts = db
      .prepare(
        `${POST_SELECT} WHERE p.hidden = 0 AND p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?)
         ORDER BY p.created_at DESC LIMIT 6`
      )
      .all(me) as any[];

    const stats = {
      tracks: (db.prepare('SELECT COUNT(*) AS c FROM tracks WHERE user_id = ?').get(me) as any).c,
      playlists: (db.prepare('SELECT COUNT(*) AS c FROM playlists WHERE user_id = ?').get(me) as any).c,
      favorites: (db.prepare('SELECT COUNT(*) AS c FROM favorites WHERE user_id = ?').get(me) as any).c,
      following: (db.prepare('SELECT COUNT(*) AS c FROM follows WHERE follower_id = ?').get(me) as any).c,
      storageUsedBytes: getStorageUsedBytes(me),
      storageLimitBytes: getStorageLimitBytes(me, user.storageLimitBytes),
    };

    return json({
      continueListening: continueRows.map((r) => ({ track: trackToJSON(r, user, { username: r.username, display_name: r.display_name }), playedAt: r.lastPlay })),
      recent: recent.map((r) => trackToJSON(r, user, { username: r.username, display_name: r.display_name })),
      favorites: favorites.map((r) => trackToJSON(r, user, { username: r.username, display_name: r.display_name })),
      playlists: playlists.map((p) => playlistToJSON(p, user)),
      recommended,
      trending: trendingRows.map((r) => ({ track: trackToJSON(r, user, { username: r.username, display_name: r.display_name }), plays: r.plays })),
      followedPosts: followedPosts.map((p) => postToJSON(p, user)),
      stats,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
