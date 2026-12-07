import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError, pageParams } from '@/lib/api';
import { db } from '@/db';
import { newId } from '@/lib/ids';

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const viewer = requireUser(req);
    const { id } = await params;
    // Comme au POST : la publication doit exister et ne pas être masquée.
    const post = db.prepare('SELECT id FROM posts WHERE id = ? AND hidden = 0').get(id);
    if (!post) throw new ApiError('Publication introuvable.', 404, 'not_found');
    const { limit, offset } = pageParams(new URL(req.url));
    const rows = db
      .prepare(
        `SELECT c.*, u.username, u.display_name, u.avatar_path FROM comments c JOIN users u ON u.id = c.user_id
         WHERE c.post_id = ? AND c.hidden = 0 ORDER BY c.created_at ASC LIMIT ? OFFSET ?`
      )
      .all(id, limit, offset) as any[];
    return json({
      items: rows.map((c) => ({
        id: c.id,
        content: c.content,
        createdAt: c.created_at,
        user: { id: c.user_id, username: c.username, displayName: c.display_name || c.username, avatarUrl: c.avatar_path ? `/api/users/${c.username}/avatar` : null },
        isOwn: c.user_id === viewer.id,
      })),
      hasMore: rows.length === limit,
    });
  } catch (e) {
    return errorResponse(e);
  }
}

const Body = z.object({ content: z.string().trim().min(1, 'Commentaire vide.').max(1000) });

export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const post = db.prepare('SELECT id FROM posts WHERE id = ? AND hidden = 0').get(id);
    if (!post) throw new ApiError('Publication introuvable.', 404, 'not_found');

    const body = Body.safeParse(await req.json());
    if (!body.success) return fail(body.error.issues[0]?.message || 'Commentaire invalide.', 400, 'validation');

    const cid = newId();
    db.prepare('INSERT INTO comments (id, post_id, user_id, content, hidden, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(
      cid, id, user.id, body.data.content, Date.now()
    );
    db.prepare('UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?').run(id);
    return json({ ok: true, id: cid }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}

/** Supprimer son propre commentaire (admin : via modération). */
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const commentId = new URL(req.url).searchParams.get('commentId');
    if (!commentId) return fail('commentId requis.', 400, 'validation');
    const c = db.prepare('SELECT * FROM comments WHERE id = ?').get(commentId) as any;
    if (!c) throw new ApiError('Commentaire introuvable.', 404, 'not_found');
    if (c.user_id !== user.id && user.role !== 'admin') throw new ApiError('Non autorisé.', 403, 'forbidden');
    db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
    db.prepare('UPDATE posts SET comment_count = MAX(0, comment_count - 1) WHERE id = ?').run(c.post_id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
