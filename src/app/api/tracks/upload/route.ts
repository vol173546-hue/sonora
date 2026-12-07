import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, fail, requireUser, ApiError } from '@/lib/api';
import { importAudioBuffer } from '@/lib/import';
import { AUDIO_EXT_MIME } from '@/lib/config';
import { getSettings } from '@/lib/settings';
import path from 'node:path';

const MAX_FILES_PER_REQUEST = 30;
/** Plafond total du lot : évite de charger des centaines de Mo en mémoire (OOM). */
const MAX_BATCH_BYTES = 300 * 1024 * 1024;

/** POST /api/tracks/upload — multipart, champ « files » (plusieurs fichiers acceptés). */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const declared = Number(req.headers.get('content-length') || 0);
    if (declared > MAX_BATCH_BYTES) {
      return fail('Lot trop volumineux : 300 Mo maximum par envoi.', 413, 'batch_too_large');
    }
    const form = await req.formData();
    const files = form.getAll('files').filter((f): f is File => f instanceof File);
    if (files.length === 0) return fail('Aucun fichier reçu.', 400, 'no_file');
    if (files.length > MAX_FILES_PER_REQUEST) return fail(`${MAX_FILES_PER_REQUEST} fichiers maximum par lot.`, 400, 'too_many');
    const totalBytes = files.reduce((s, f) => s + f.size, 0);
    if (totalBytes > MAX_BATCH_BYTES) {
      return fail(`Lot trop volumineux (${Math.round(totalBytes / 1024 / 1024)} Mo) : 300 Mo maximum par envoi.`, 413, 'batch_too_large');
    }

    const maxBytes = getSettings().maxUploadBytes();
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
        // Rejet avant lecture en mémoire : évite de charger un fichier énorme en RAM.
        if (file.size > maxBytes) {
          throw new ApiError(
            `Fichier trop lourd (${getSettings().maxUploadMb()} Mo maximum).`,
            413,
            'too_large'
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
