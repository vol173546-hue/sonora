import { NextRequest } from 'next/server';
import { errorResponse, requireUser } from '@/lib/api';
import { getTrackRow } from '@/lib/import';
import { assertCanStream } from '@/lib/permissions';
import { serveFile, fileExists } from '@/lib/files';

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = requireUser(req);
    const { id } = await params;
    const row = getTrackRow(id);
    if (!row || !row.cover_path || !fileExists(row.cover_path)) {
      return new Response('Not found', { status: 404 });
    }
    assertCanStream(user, row);
    const mime = row.cover_path.endsWith('.png')
      ? 'image/png'
      : row.cover_path.endsWith('.gif')
        ? 'image/gif'
        : 'image/jpeg';
    return serveFile(row.cover_path, mime, req.headers.get('range'), 86400);
  } catch (e) {
    return errorResponse(e);
  }
}
