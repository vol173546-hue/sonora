import { NextRequest } from 'next/server';
import { errorResponse, json, requireAdmin } from '@/lib/api';
import { db } from '@/db';

/** Statistiques générales pour le tableau de bord admin. */
export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const count = (sql: string, ...p: any[]): number => (db.prepare(sql).get(...p) as any).c;

    const storage = (db.prepare('SELECT COALESCE(SUM(size_bytes),0) AS s FROM tracks').get() as any).s;
    const last7 = Date.now() - 7 * 24 * 3600 * 1000;

    const topTracks = db
      .prepare(
        `SELECT t.id, t.title, t.artist, t.play_count, u.username FROM tracks t JOIN users u ON u.id = t.user_id
         ORDER BY t.play_count DESC LIMIT 8`
      )
      .all() as any[];

    return json({
      users: count('SELECT COUNT(*) AS c FROM users'),
      suspendedUsers: count('SELECT COUNT(*) AS c FROM users WHERE suspended_at IS NOT NULL'),
      tracks: count('SELECT COUNT(*) AS c FROM tracks'),
      tracksLast7d: count('SELECT COUNT(*) AS c FROM tracks WHERE created_at > ?', last7),
      storageBytes: storage,
      playlists: count('SELECT COUNT(*) AS c FROM playlists'),
      publicPlaylists: count("SELECT COUNT(*) AS c FROM playlists WHERE visibility = 'public'"),
      posts: count('SELECT COUNT(*) AS c FROM posts'),
      hiddenPosts: count('SELECT COUNT(*) AS c FROM posts WHERE hidden = 1'),
      comments: count('SELECT COUNT(*) AS c FROM comments'),
      openReports: count("SELECT COUNT(*) AS c FROM reports WHERE status = 'open'"),
      telegramLinked: count('SELECT COUNT(*) AS c FROM users WHERE telegram_user_id IS NOT NULL'),
      errorsLast7d: count("SELECT COUNT(*) AS c FROM app_logs WHERE level = 'error' AND created_at > ?", last7),
      topTracks,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
