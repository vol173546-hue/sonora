import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser } from '@/lib/api';
import { db } from '@/db';
import { newId } from '@/lib/ids';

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
    const body = Body.safeParse(await req.json());
    if (!body.success) return fail('Signalement invalide.', 400, 'validation');
    const { postId, commentId, trackId, reason, details } = body.data;
    if (!postId && !commentId && !trackId) return fail('Cible du signalement manquante.', 400, 'validation');

    db.prepare(
      'INSERT INTO reports (id, reporter_id, post_id, comment_id, track_id, reason, details, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(newId(), user.id, postId || null, commentId || null, trackId || null, reason, details || '', 'open', Date.now());
    return json({ ok: true, message: 'Signalement transmis à la modération. Merci.' }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
