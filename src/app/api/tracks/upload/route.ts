import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { importAudioBuffer } from '@/lib/import';
import { AUDIO_EXT_MIME } from '@/lib/config';
import path from 'node:path';

const MAX_FILES_PER_REQUEST = 30;

/** POST /api/tracks/upload — multipart, champ « files » (plusieurs fichiers acceptés). */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const form = await req.formData();
    const files = form.getAll('files').filter((f): f is File => f instanceof File);
    if (files.length === 0) return fail('Aucun fichier reçu.', 400, 'no_file');
    if (files.length > MAX_FILES_PER_REQUEST) return fail(`${MAX_FILES_PER_REQUEST} fichiers maximum par lot.`, 400, 'too_many');

    const imported: any[] = [];
    const errors: any[] = [];

    for (const file of files) {
      const name = file.name || 'audio';
      const ext = path.extname(name).toLowerCase();
      try {
        if (!AUDIO_EXT_MIME[ext]) {
          throw new ApiError(
            `Format non pris en charge (${ext || 'inconnu'}). Formats acceptés : MP3, FLAC, WAV, OGG, M4A, AAC.`,
            415,
            'bad_format'
          );
        }
        const track = await importAudioBuffer({
          userId: user.id,
          buffer: Buffer.from(await file.arrayBuffer()),
          originalName: name,
          source: 'upload',
        });
        imported.push({ ...track, file: name });
      } catch (e: any) {
        errors.push({
          file: name,
          message: e instanceof Error ? e.message : 'Erreur inconnue',
          code: e?.code || 'error',
        });
      }
    }

    return json({ imported, errors }, imported.length > 0 ? 201 : 400);
  } catch (e) {
    return errorResponse(e);
  }
}
