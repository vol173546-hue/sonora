import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser, checkOrigin } from '@/lib/api';
import { db } from '@/db';
import { fetchOnlineCover } from '@/lib/cover-art';
import { writeCoverFile } from '@/lib/files';

/**
 * POST /api/tracks/fetch-covers
 * Recherche en ligne une pochette pour les morceaux de l'utilisateur qui n'en
 * ont pas (iTunes puis Deezer). Max 40 morceaux par appel ; le bouton de la
 * bibliothèque peut être relancé autant de fois que nécessaire.
 */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const rows = db
      .prepare(
        `SELECT id, title, artist FROM tracks
         WHERE user_id = ? AND (cover_path IS NULL OR cover_path = '')
         ORDER BY created_at DESC LIMIT 40`
      )
      .all(user.id) as { id: string; title: string; artist: string }[];

    if (rows.length === 0) {
      return json({ ok: true, updated: 0, failed: 0, remaining: 0, message: 'Tous vos morceaux ont déjà une pochette.' });
    }

    let updated = 0;
    let failed = 0;
    for (const row of rows) {
      const hit = await fetchOnlineCover(row.title, row.artist);
      if (hit) {
        try {
          const rel = writeCoverFile(row.id, hit.buffer, hit.ext);
          db.prepare('UPDATE tracks SET cover_path = ? WHERE id = ?').run(rel, row.id);
          updated++;
        } catch {
          failed++;
        }
      } else {
        failed++;
      }
    }

    const remaining = (
      db
        .prepare(
          `SELECT COUNT(*) AS n FROM tracks WHERE user_id = ? AND (cover_path IS NULL OR cover_path = '')`
        )
        .get(user.id) as { n: number }
    ).n;

    return json({ ok: true, updated, failed, remaining });
  } catch (e) {
    return errorResponse(e);
  }
}
