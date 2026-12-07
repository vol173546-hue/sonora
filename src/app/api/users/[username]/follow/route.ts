import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, requireUser, ApiError } from '@/lib/api';
import { db } from '@/db';

type Params = { params: Promise<{ username: string }> };

function targetUser(username: string) {
  return db.prepare('SELECT id, username FROM users WHERE username = ? COLLATE NOCASE AND suspended_at IS NULL').get(username) as any;
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { username } = await params;
    const target = targetUser(username);
    if (!target) throw new ApiError('Utilisateur introuvable.', 404, 'not_found');
    if (target.id === user.id) throw new ApiError('Vous ne pouvez pas vous suivre vous-même.', 400, 'self_follow');
    db.prepare('INSERT OR IGNORE INTO follows (follower_id, following_id, created_at) VALUES (?, ?, ?)').run(user.id, target.id, Date.now());
    const followers = (db.prepare('SELECT COUNT(*) AS c FROM follows WHERE following_id = ?').get(target.id) as any).c;
    return json({ ok: true, isFollowing: true, followers });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const { username } = await params;
    const target = targetUser(username);
    if (!target) throw new ApiError('Utilisateur introuvable.', 404, 'not_found');
    db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(user.id, target.id);
    const followers = (db.prepare('SELECT COUNT(*) AS c FROM follows WHERE following_id = ?').get(target.id) as any).c;
    return json({ ok: true, isFollowing: false, followers });
  } catch (e) {
    return errorResponse(e);
  }
}
