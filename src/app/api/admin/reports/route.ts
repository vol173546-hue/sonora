import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireAdmin } from '@/lib/api';
import { db } from '@/db';
import { pageParams } from '@/lib/api';

/** Liste des signalements (modération). */
export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const { limit, offset } = pageParams(new URL(req.url));
    const status = new URL(req.url).searchParams.get('status') || 'open';
    const rows = db
      .prepare(
        `SELECT r.*, ru.username AS reporter_username,
                p.content AS post_content, p.type AS post_type, p.user_id AS post_author_id,
                c.content AS comment_content,
                t.title AS track_title, t.artist AS track_artist
         FROM reports r
         JOIN users ru ON ru.id = r.reporter_id
         LEFT JOIN posts p ON p.id = r.post_id
         LEFT JOIN comments c ON c.id = r.comment_id
         LEFT JOIN tracks t ON t.id = r.track_id
         WHERE r.status = ? ORDER BY r.created_at DESC LIMIT ? OFFSET ?`
      )
      .all(status, limit, offset) as any[];
    return json({
      items: rows.map((r) => ({
        id: r.id,
        reason: r.reason,
        details: r.details,
        status: r.status,
        createdAt: r.created_at,
        reporter: r.reporter_username,
        target: {
          kind: r.post_id ? 'post' : r.comment_id ? 'comment' : 'track',
          postId: r.post_id,
          commentId: r.comment_id,
          trackId: r.track_id,
          postContent: r.post_content,
          postType: r.post_type,
          commentContent: r.comment_content,
          trackTitle: r.track_title,
          trackArtist: r.track_artist,
        },
      })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

const PatchBody = z.object({
  reportId: z.string().min(1),
  action: z.enum(['hide_target', 'resolve', 'dismiss']),
});

/** Modérer : masquer la cible puis/ou clôturer le signalement. */
export async function PATCH(req: NextRequest) {
  try {
    checkOrigin(req);
    requireAdmin(req);
    const body = PatchBody.safeParse(await req.json());
    if (!body.success) return fail('Requête invalide.', 400, 'validation');
    const { reportId, action } = body.data;

    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId) as any;
    if (!report) return fail('Signalement introuvable.', 404, 'not_found');

    if (action === 'hide_target') {
      if (report.post_id) db.prepare('UPDATE posts SET hidden = 1 WHERE id = ?').run(report.post_id);
      if (report.comment_id) db.prepare('UPDATE comments SET hidden = 1 WHERE id = ?').run(report.comment_id);
      if (report.track_id) db.prepare('UPDATE tracks SET shared_publicly = 0 WHERE id = ?').run(report.track_id);
    }
    const newStatus = action === 'dismiss' ? 'dismissed' : 'resolved';
    db.prepare('UPDATE reports SET status = ?, resolved_at = ? WHERE id = ?').run(newStatus, Date.now(), reportId);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
