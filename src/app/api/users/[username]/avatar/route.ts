import { NextRequest } from 'next/server';
import { db } from '@/db';
import { serveFile } from '@/lib/files';

type Params = { params: Promise<{ username: string }> };

/** Avatar public (aucune donnée privée). */
export async function GET(req: NextRequest, { params }: Params) {
  const { username } = await params;
  const u = db.prepare('SELECT avatar_path, created_at FROM users WHERE username = ? COLLATE NOCASE').get(username) as any;
  if (!u || !u.avatar_path) return new Response('Not found', { status: 404 });
  const mime = u.avatar_path.endsWith('.png') ? 'image/png' : u.avatar_path.endsWith('.webp') ? 'image/webp' : u.avatar_path.endsWith('.gif') ? 'image/gif' : 'image/jpeg';
  return serveFile(u.avatar_path, mime, req.headers.get('range'), 600);
}
