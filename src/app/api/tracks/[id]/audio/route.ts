import { NextRequest } from 'next/server';
import { errorResponse, requireUser } from '@/lib/api';
import { getTrackRow } from '@/lib/import';
import { assertCanStream } from '@/lib/permissions';
import { serveFile } from '@/lib/files';
import { AUDIO_EXT_MIME } from '@/lib/config';
import path from 'node:path';

type Params = { params: Promise<{ id: string }> };

/** Streaming audio avec support HTTP Range (seek) + contrôle d'accès strict. */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = requireUser(req);
    const { id } = await params;
    const row = getTrackRow(id);
    if (!row) return new Response('Not found', { status: 404 });
    assertCanStream(user, row);
    const ext = path.extname(row.file_path).toLowerCase();
    const mime = AUDIO_EXT_MIME[ext] || row.mime || 'application/octet-stream';
    // Les fichiers audio sont immuables une fois importés : cache navigateur 1 jour.
    return serveFile(row.file_path, mime, req.headers.get('range'), 86400);
  } catch (e) {
    return errorResponse(e);
  }
}
