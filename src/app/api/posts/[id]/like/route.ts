import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { id } = await params;
    const post = db.prepare('SELECT id FROM posts WHERE id = ? AND hidden = 0').get(id);
    if (!post) throw new ApiError('Publication introuvable.', 404, 'not_found');
    // Transactionnel : évite la course entre deux like simultanés (PK post_id+user_id).
    const isLiked = db.transaction(() => {
      const liked = db.prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?').get(id, user.id);
      if (liked) {
        db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(id, user.id);
        db.prepare('UPDATE posts SET like_count = MAX(0, like_count - 1) WHERE id = ?').run(id);
        return false;
      }
      db.prepare('INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(id, user.id, Date.now());
      db.prepare('UPDATE posts SET like_count = like_count + 1 WHERE id = ?').run(id);
      return true;
    })();
    const count = (db.prepare('SELECT like_count FROM posts WHERE id = ?').get(id) as any).like_count;
    return json({ ok: true, isLiked, likeCount: count });
  } catch (e) {
    return errorResponse(e);
  }
}
