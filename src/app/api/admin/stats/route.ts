import { NextRequest } from 'next/server';
import { errorResponse, json, requireAdmin } from '@/lib/api';
import { db } from '@/db';

/** Statistiques générales pour le tableau de bord admin. */
export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const count = (sql: string, ...p: any[]): number => (db.prepare(sql).get(...p) as any).c;

    const storage = (db.prepare('SELECT COALESCE(SUM(size_bytes),0) AS s FROM tracks').get() as any).s;
    const now = Date.now();
    const d7 = now - 7 * 24 * 3600 * 1000;
    const d14 = now - 14 * 24 * 3600 * 1000;

    const topTracks = db
      .prepare(
        `SELECT t.id, t.title, t.artist, t.play_count, u.username FROM tracks t JOIN users u ON u.id = t.user_id
         ORDER BY t.play_count DESC LIMIT 8`
      )
      .all() as any[];

    // Séries journalières (14 jours) : importations et écoutes.
    const dayKey = (ts: number) => new Date(ts).toISOString().slice(0, 10);
    const uploadsRows = db
      .prepare('SELECT created_at FROM tracks WHERE created_at > ?')
      .all(d14) as { created_at: number }[];
    const playsRows = db
      .prepare('SELECT played_at FROM play_history WHERE played_at > ?')
      .all(d14) as { played_at: number }[];
    const buildSeries = (rows: { ts: number }[]) => {
      const days: { day: string; count: number }[] = [];
      for (let i = 13; i >= 0; i--) {
        const day = dayKey(now - i * 24 * 3600 * 1000);
        days.push({ day, count: 0 });
      }
      const index = new Map(days.map((d, i) => [d.day, i]));
      for (const r of rows) {
        const i = index.get(dayKey(r.ts));
        if (i !== undefined) days[i].count++;
      }
      return days;
    };

    // Stockage par utilisateur (top 5).
    const storageByUser = db
      .prepare(
        `SELECT u.username, u.display_name, COALESCE(SUM(t.size_bytes),0) AS bytes, COUNT(t.id) AS tracks
         FROM users u LEFT JOIN tracks t ON t.user_id = u.id
         GROUP BY u.id ORDER BY bytes DESC LIMIT 5`
      )
      .all() as any[];

    // Derniers comptes créés.
    const recentUsers = db
      .prepare('SELECT username, display_name, avatar_path, created_at FROM users ORDER BY created_at DESC LIMIT 5')
      .all() as any[];

    // Dernières erreurs.
    const recentErrors = db
      .prepare("SELECT level, message, created_at FROM app_logs WHERE level IN ('error','warn') ORDER BY created_at DESC LIMIT 6")
      .all() as any[];

    return json({
      users: count('SELECT COUNT(*) AS c FROM users'),
      suspendedUsers: count('SELECT COUNT(*) AS c FROM users WHERE suspended_at IS NOT NULL'),
      usersLast7d: count('SELECT COUNT(*) AS c FROM users WHERE created_at > ?', d7),
      activeSessions: count('SELECT COUNT(*) AS c FROM sessions WHERE expires_at > ?', now),
      tracks: count('SELECT COUNT(*) AS c FROM tracks'),
      tracksLast7d: count('SELECT COUNT(*) AS c FROM tracks WHERE created_at > ?', d7),
      tracksPrev7d: count('SELECT COUNT(*) AS c FROM tracks WHERE created_at > ? AND created_at <= ?', d14, d7),
      storageBytes: storage,
      playlists: count('SELECT COUNT(*) AS c FROM playlists'),
      publicPlaylists: count("SELECT COUNT(*) AS c FROM playlists WHERE visibility = 'public'"),
      posts: count('SELECT COUNT(*) AS c FROM posts'),
      postsLast7d: count('SELECT COUNT(*) AS c FROM posts WHERE created_at > ?', d7),
      hiddenPosts: count('SELECT COUNT(*) AS c FROM posts WHERE hidden = 1'),
      comments: count('SELECT COUNT(*) AS c FROM comments'),
      commentsLast7d: count('SELECT COUNT(*) AS c FROM comments WHERE created_at > ?', d7),
      playsLast7d: count('SELECT COUNT(*) AS c FROM play_history WHERE played_at > ?', d7),
      playsPrev7d: count('SELECT COUNT(*) AS c FROM play_history WHERE played_at > ? AND played_at <= ?', d14, d7),
      openReports: count("SELECT COUNT(*) AS c FROM reports WHERE status = 'open'"),
      telegramLinked: count('SELECT COUNT(*) AS c FROM users WHERE telegram_user_id IS NOT NULL'),
      errorsLast7d: count("SELECT COUNT(*) AS c FROM app_logs WHERE level = 'error' AND created_at > ?", d7),
      topTracks,
      uploadsPerDay: buildSeries(uploadsRows.map((r) => ({ ts: r.created_at }))),
      playsPerDay: buildSeries(playsRows.map((r) => ({ ts: r.played_at }))),
      storageByUser,
      recentUsers,
      recentErrors,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
