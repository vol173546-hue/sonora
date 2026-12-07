import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';
import { newId } from '@/lib/ids';
import { rateLimit, clientIp } from '@/lib/rate-limit';

const Body = z.object({
  postId: z.string().optional(),
  commentId: z.string().optional(),
  trackId: z.string().optional(),
  reason: z.string().trim().min(1).max(120),
  details: z.string().trim().max(1000).optional(),
});

/** Signaler une publication, un commentaire ou un morceau → file de modération admin. */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const rl = rateLimit(`report:${user.id}`, 10, 15 * 60 * 1000);
    if (!rl.ok) return fail('Trop de signalements. Réessayez plus tard.', 429, 'rate_limited');
    const body = Body.safeParse(await req.json());
    if (!body.success) return fail('Signalement invalide.', 400, 'validation');
    const { postId, commentId, trackId, reason, details } = body.data;
    if (!postId && !commentId && !trackId) return fail('Cible du signalement manquante.', 400, 'validation');

    // La cible doit exister (sinon on ne crée pas de signalement fantôme).
    const exists = postId
      ? db.prepare('SELECT 1 FROM posts WHERE id = ?').get(postId)
      : commentId
        ? db.prepare('SELECT 1 FROM comments WHERE id = ?').get(commentId)
        : db.prepare('SELECT 1 FROM tracks WHERE id = ?').get(trackId);
    if (!exists) throw new ApiError('Contenu introuvable.', 404, 'not_found');

    // Pas de doublon ouvert du même utilisateur sur la même cible.
    const dup = db
      .prepare(`SELECT 1 FROM reports WHERE reporter_id = ? AND status = 'open' AND
        (post_id IS ? AND comment_id IS ? AND track_id IS ?)`)
      .get(user.id, postId || null, commentId || null, trackId || null);
    if (dup) return json({ ok: true, message: 'Ce contenu a déjà été signalé. Merci.' }, 200);

    db.prepare(
      'INSERT INTO reports (id, reporter_id, post_id, comment_id, track_id, reason, details, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(newId(), user.id, postId || null, commentId || null, trackId || null, reason, details || '', 'open', Date.now());
    return json({ ok: true, message: 'Signalement transmis à la modération. Merci.' }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
