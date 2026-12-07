import { NextRequest } from 'next/server';
import { errorResponse, json, requireAdmin, pageParams } from '@/lib/api';
import { db } from '@/db';

/** Contexte JSON tolérant aux entrées corrompues en base. */
function safeParseContext(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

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
        context: safeParseContext(r.context),
        createdAt: r.created_at,
      })),
      hasMore: rows.length === limit,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
