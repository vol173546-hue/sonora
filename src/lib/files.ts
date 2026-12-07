import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, AUDIO_DIR, AVATAR_DIR, COVER_DIR, AUDIO_EXT_MIME, IMAGE_EXT_MIME } from './config';
import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';

export function ensureDirs(): void {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  fs.mkdirSync(COVER_DIR, { recursive: true });
  fs.mkdirSync(AVATAR_DIR, { recursive: true });
}

const abs = (rel: string): string => path.join(DATA_DIR, rel);

export function dataPath(rel: string): string {
  return abs(rel);
}

export function writeTrackFile(userId: string, trackId: string, buffer: Buffer, ext: string): string {
  ensureDirs();
  const rel = path.join('audio', userId, `${trackId}${ext}`);
  fs.mkdirSync(path.dirname(abs(rel)), { recursive: true });
  fs.writeFileSync(abs(rel), buffer);
  return rel;
}

export function writeCoverFile(trackId: string, buffer: Buffer, ext: string): string {
  ensureDirs();
  const rel = path.join('covers', `${trackId}${ext}`);
  fs.writeFileSync(abs(rel), buffer);
  return rel;
}

export function writeAvatarFile(userId: string, buffer: Buffer, ext: string): string {
  ensureDirs();
  const rel = path.join('avatars', `${userId}${ext}`);
  fs.writeFileSync(abs(rel), buffer);
  return rel;
}

/** Bannière de couverture de profil (stockée avec les pochettes, préfixée user-). */
export function writeUserCoverFile(userId: string, buffer: Buffer, ext: string): string {
  ensureDirs();
  const rel = path.join('covers', `user-${userId}${ext}`);
  fs.writeFileSync(abs(rel), buffer);
  return rel;
}

export function deleteQuiet(rel: string | null | undefined): void {
  if (!rel) return;
  try {
    fs.unlinkSync(abs(rel));
  } catch {
    /* fichier déjà absent */
  }
}

export function fileExists(rel: string | null | undefined): boolean {
  if (!rel) return false;
  try {
    fs.accessSync(abs(rel));
    return true;
  } catch {
    return false;
  }
}

export function mimeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return AUDIO_EXT_MIME[ext] || IMAGE_EXT_MIME[ext] || 'application/octet-stream';
}

/** Réponse HTTP pour un fichier avec support Range (streaming audio seekable). */
export function serveFile(rel: string, mime: string, rangeHeader: string | null, cacheSec = 0): Response {
  const file = abs(rel);
  let size: number;
  try {
    size = statSync(file).size;
  } catch {
    return new Response('Not found', { status: 404 });
  }

  const headers = new Headers({
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheSec > 0 ? `private, max-age=${cacheSec}` : 'private, no-cache',
  });

  if (rangeHeader) {
    const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (m) {
      let start: number;
      let end: number;
      if (!m[1] && m[2]) {
        // Suffixe « bytes=-N » : les N derniers octets.
        const suffix = parseInt(m[2], 10);
        if (Number.isNaN(suffix) || suffix <= 0) {
          return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
        }
        start = Math.max(0, size - suffix);
        end = size - 1;
      } else {
        start = m[1] ? parseInt(m[1], 10) : 0;
        end = m[2] ? parseInt(m[2], 10) : size - 1;
      }
      if (Number.isNaN(start) || start < 0) start = 0;
      if (Number.isNaN(end) || end >= size) end = size - 1;
      if (start > end || start >= size) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
      }
      headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
      headers.set('Content-Length', String(end - start + 1));
      const stream = createReadStream(file, { start, end });
      return new Response(Readable.toWeb(stream) as unknown as ReadableStream, { status: 206, headers });
    }
  }

  headers.set('Content-Length', String(size));
  const stream = createReadStream(file);
  return new Response(Readable.toWeb(stream) as unknown as ReadableStream, { status: 200, headers });
}
