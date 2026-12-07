import { NextRequest } from 'next/server';
import { errorResponse, json, requireAdmin, pageParams } from '@/lib/api';
import { db } from '@/db';

/** Journal technique (erreurs récentes d'abord). */
export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const { limit, offset } = pageParams(new URL(req.url));
    const rows = db
      .prepare('SELECT id, level, message, context, created_at FROM app_logs ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(limit, offset) as any[];
    return json({
      items: rows.map((r) => ({
        id: r.id,
        level: r.level,
        message: r.message,
        context: r.context ? JSON.parse(r.context) : null,
        createdAt: r.created_at,
      })),
      hasMore: rows.length === limit,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
