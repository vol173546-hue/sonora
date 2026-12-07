import { db } from '@/db';
import { ApiError } from './api';
import { parseAudioBuffer, ParsedAudio } from './metadata';
import { deleteQuiet, writeCoverFile, writeTrackFile, fileExists, mimeFromExt } from './files';
import { newId } from './ids';
import { getSettings } from './settings';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { AUDIO_EXT_MIME } from './config';
import { fetchOnlineCover } from './cover-art';

export interface TrackRow {
  id: string;
  user_id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  year: number | null;
  track_no: number | null;
  duration_sec: number;
  format: string;
  mime: string;
  size_bytes: number;
  bitrate_kbps: number | null;
  sample_rate: number | null;
  file_path: string;
  cover_path: string | null;
  source: string;
  shared_publicly: number;
  content_hash: string | null;
  telegram_file_id: string | null;
  play_count: number;
  last_played_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface ImportFallbackMeta {
  title?: string | null;
  artist?: string | null;
  album?: string | null;
}

export interface ImportOptions {
  userId: string;
  buffer: Buffer;
  originalName: string;
  source?: string;
  fallback?: ImportFallbackMeta;
  telegramFileId?: string | null;
  skipDuplicateCheck?: boolean;
  /** Cherche la pochette en ligne en arrière-plan (imports Telegram : réponse immédiate). */
  deferCover?: boolean;
}

export interface ImportedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  format: string;
  sizeBytes: number;
  coverFound: boolean;
  /** Promesse résolue quand la pochette différée est en place (ou échouée). */
  coverReady?: Promise<void>;
}

const titleFromFilename = (name: string): string => {
  const base = path.basename(name, path.extname(name)).replace(/[_]+/g, ' ').trim();
  return base || 'Sans titre';
};

export function getStorageUsedBytes(userId: string): number {
  const row = db.prepare('SELECT COALESCE(SUM(size_bytes), 0) AS total FROM tracks WHERE user_id = ?').get(userId) as any;
  return row?.total || 0;
}

export function getStorageLimitBytes(userId: string, userLimit: number | null): number {
  if (userLimit && userLimit > 0) return userLimit;
  return getSettings().defaultStorageBytes();
}

/** Pipeline complet d'import d'un fichier audio (upload manuel ou Telegram). */
export async function importAudioBuffer(opts: ImportOptions): Promise<ImportedTrack> {
  const settings = getSettings();
  const { userId, buffer, originalName, source = 'upload', fallback, telegramFileId } = opts;

  // 1. Quota
  const limit = getStorageLimitBytes(userId, (db.prepare('SELECT storage_limit_bytes FROM users WHERE id = ?').get(userId) as any)?.storage_limit_bytes ?? null);
  const used = getStorageUsedBytes(userId);
  if (used + buffer.length > limit) {
    throw new ApiError(
      `Quota de stockage dépassé (${Math.round(used / 1024 / 1024)} Mo utilisés sur ${Math.round(limit / 1024 / 1024)} Mo).`,
      413,
      'quota_exceeded'
    );
  }

  // 2. Anti-doublon (même utilisateur, même contenu)
  const hash = createHash('sha256').update(buffer).digest('hex');
  if (!opts.skipDuplicateCheck) {
    const dup = db
      .prepare('SELECT id, title, artist FROM tracks WHERE user_id = ? AND content_hash = ?')
      .get(userId, hash) as { id: string; title: string; artist: string } | undefined;
    if (dup) {
      throw new ApiError(`Doublon détecté : « ${dup.title} — ${dup.artist} » est déjà dans votre bibliothèque.`, 409, 'duplicate');
    }
  }

  // 3. Analyse des métadonnées
  const sniffMime = mimeFromExt(originalName);
  let meta: ParsedAudio;
  try {
    meta = await parseAudioBuffer(buffer, originalName, sniffMime !== 'application/octet-stream' ? sniffMime : undefined);
  } catch (e) {
    throw new ApiError(
      `Fichier audio illisible ou corrompu (${path.basename(originalName)}). Formats pris en charge : MP3, FLAC, WAV, OGG, M4A, AAC.`,
      422,
      'invalid_audio'
    );
  }

  if (!meta.durationSec && buffer.length < 1024) {
    throw new ApiError('Fichier trop court ou vide.', 422, 'invalid_audio');
  }

  const title = fallback?.title || meta.title || titleFromFilename(originalName);
  const artist = fallback?.artist || meta.artist || 'Artiste inconnu';
  const album = fallback?.album || meta.album || '';
  const id = newId();

  // 4. Écriture du fichier audio
  const ext = `.${meta.format}`;
  let filePath = '';
  try {
    filePath = writeTrackFile(userId, id, buffer, ext);
  } catch (e) {
    throw new ApiError("Échec de l'écriture du fichier sur le disque.", 500, 'storage_failed');
  }

  // 5. Pochette — intégrée au fichier, sinon recherche automatique en ligne
  let coverPath: string | null = null;
  if (meta.cover) {
    try {
      coverPath = writeCoverFile(id, meta.cover.buffer, meta.cover.ext);
    } catch {
      coverPath = null;
    }
  }
  let coverReady: Promise<void> | undefined;
  if (!coverPath && opts.deferCover) {
    // Arrière-plan : l'utilisateur n'attend pas iTunes/Deezer, mais le bot
    // peut attends la promesse quelques secondes avant sa confirmation.
    coverReady = (async () => {
      try {
        const hit = await fetchOnlineCover(title, artist);
        if (hit) {
          const rel = writeCoverFile(id, hit.buffer, hit.ext);
          db.prepare('UPDATE tracks SET cover_path = ?, updated_at = ? WHERE id = ? AND (cover_path IS NULL OR cover_path = \'\')').run(rel, Date.now(), id);
        }
      } catch {
        /* silencieux : le bouton Pochettes permettra de retenter */
      }
    })();
  } else if (!coverPath) {
    try {
      const hit = await fetchOnlineCover(title, artist);
      if (hit) coverPath = writeCoverFile(id, hit.buffer, hit.ext);
    } catch {
      coverPath = null;
    }
  }

  // 6. Insertion
  const now = Date.now();
  db.prepare(
    `INSERT INTO tracks (id, user_id, title, artist, album, genre, year, track_no, duration_sec, format, mime,
      size_bytes, bitrate_kbps, sample_rate, file_path, cover_path, source, shared_publicly, content_hash,
      telegram_file_id, play_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 0, ?, ?)`
  ).run(
    id, userId, title, artist, album, meta.genre || '', meta.year, meta.trackNo,
    meta.durationSec, meta.format, AUDIO_EXT_MIME[ext] || sniffMime, buffer.length,
    meta.bitrateKbps, meta.sampleRate, filePath, coverPath, source, hash, telegramFileId || null, now, now
  );

  return {
    id,
    title,
    artist,
    album,
    durationSec: meta.durationSec,
    format: meta.format,
    sizeBytes: buffer.length,
    coverFound: !!coverPath,
    coverReady,
  };
}

/** Suppression complète d'un morceau (fichier, pochette, ligne). */
export function deleteTrackRow(row: TrackRow): void {
  deleteQuiet(row.file_path);
  deleteQuiet(row.cover_path);
  db.prepare('DELETE FROM tracks WHERE id = ?').run(row.id);
}

export function getTrackRow(id: string): TrackRow | null {
  return (db.prepare('SELECT * FROM tracks WHERE id = ?').get(id) as TrackRow) || null;
}
