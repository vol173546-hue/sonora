import * as mm from 'music-metadata';
import path from 'node:path';

export interface ParsedAudio {
  title: string | null;
  artist: string | null;
  album: string | null;
  albumArtist: string | null;
  genre: string | null;
  year: number | null;
  trackNo: number | null;
  durationSec: number;
  bitrateKbps: number | null;
  sampleRate: number | null;
  format: string;
  cover: { buffer: Buffer; ext: string } | null;
}

function extFromFormat(fmt: string | undefined, filename: string): string {
  const ext = path.extname(filename).toLowerCase().replace('.', '');
  if (ext && ['mp3', 'flac', 'wav', 'ogg', 'oga', 'opus', 'm4a', 'aac', 'mp4'].includes(ext)) return ext;
  switch ((fmt || '').toLowerCase()) {
    case 'mpeg': return 'mp3';
    case 'flac': return 'flac';
    case 'wav': case 'wave': return 'wav';
    case 'ogg': return 'ogg';
    case 'aac': return 'aac';
    case 'mp4': case 'm4a': case 'alac': return 'm4a';
    default: return 'mp3'; // extension inconnue ou non audio : on ne la recopie jamais sur le disque
  }
}

export const titleFromFilename = (name: string): string => {
  const base = path.basename(name, path.extname(name)).replace(/[_]+/g, ' ').trim();
  return base || 'Sans titre';
};

/** Analyse un buffer audio : métadonnées + pochette intégrée. Tolérant aux fichiers incomplets. */
export async function parseAudioBuffer(buffer: Buffer, filename: string, mime?: string): Promise<ParsedAudio> {
  let parsed: mm.IAudioMetadata | null = null;
  try {
    parsed = await mm.parseBuffer(buffer, mime || undefined);
  } catch {
    parsed = null;
  }

  const common = parsed?.common;
  const format = parsed?.format;
  const picture = common?.picture?.[0];
  const ext = extFromFormat(format?.container || format?.codec, filename);

  let artist: string | null = common?.artist?.trim() || common?.albumartist?.trim() || null;
  let title: string | null = common?.title?.trim() || null;

  // Fallback intelligent "Artiste - Titre.ext"
  if (!artist && !title) {
    const base = path.basename(filename, path.extname(filename)).replace(/[_]+/g, ' ').trim();
    const sep = base.match(/^(.{1,80}?)\s+[-–—]\s+(.+)$/);
    if (sep) {
      artist = sep[1].trim();
      title = sep[2].trim();
    }
  }

  const yearRaw = common?.year;
  const year = yearRaw && yearRaw > 1000 && yearRaw < 3000 ? yearRaw : null;

  return {
    title,
    artist,
    album: common?.album?.trim() || null,
    albumArtist: common?.albumartist?.trim() || null,
    genre: Array.isArray(common?.genre) && common.genre.length ? common.genre.join(', ') : null,
    year,
    trackNo: common?.track?.no ?? null,
    durationSec: Number(format?.duration) || 0,
    bitrateKbps: format?.bitrate ? Math.round(format.bitrate / 1000) : null,
    sampleRate: format?.sampleRate || null,
    format: ext,
    cover:
      picture && picture.data && picture.data.length > 0
        ? {
            buffer: Buffer.from(picture.data),
            ext: picture.format === 'image/png' ? '.png' : picture.format === 'image/gif' ? '.gif' : '.jpg',
          }
        : null,
  };
}
