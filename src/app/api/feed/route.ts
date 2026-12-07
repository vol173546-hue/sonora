import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser, pageParams } from '@/lib/api';
import { db } from '@/db';
import { postToJSON, POST_SELECT } from '@/lib/community';

/** GET /api/feed?tab=all|following&page=1 — fil communautaire public. */
export async function GET(req: NextRequest) {
  try {
    const viewer = requireUser(req);
    const url = new URL(req.url);
    const { page, limit, offset } = pageParams(url);
    const tab = url.searchParams.get('tab') === 'following' ? 'following' : 'all';

    let where = 'p.hidden = 0';
    const params: any[] = [];
    if (tab === 'following') {
      where += ' AND p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?)';
      params.push(viewer.id);
    }

    const total = (db
      .prepare(`SELECT COUNT(*) AS c FROM posts p WHERE ${where}`)
      .get(...params) as any).c;
    const rows = db
      .prepare(`${POST_SELECT} WHERE ${where} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as any[];

    return json({
      items: rows.map((r) => postToJSON(r, viewer)),
      page, limit, total,
      hasMore: offset + rows.length < total,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
