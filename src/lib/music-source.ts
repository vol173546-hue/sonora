import { JAMENDO_CLIENT_ID } from './config';
import { logEvent } from './log';

/**
 * Source musicale externe pour la recherche du bot Telegram.
 * - Jamendo si JAMENDO_CLIENT_ID est configuré (musique libre, catalogue moderne).
 * - Sinon Internet Archive (domaine public / libre, sans clé).
 *
 * Note d'honnêteté : ces sources légales ne couvrent pas tout le catalogue
 * commercial. Pour brancher la source exacte d'un bot existant, il faut son code
 * ou la documentation de son API — la fonction searchExternalTracks est le point
 * d'extension prévu à cet effet.
 */

export interface ExternalTrack {
  title: string;
  artist: string;
  downloadUrl: string;
  durationSec?: number;
  source: 'jamendo' | 'archive';
  coverUrl?: string;
}

export function searchSourceName(): string {
  return JAMENDO_CLIENT_ID ? 'Jamendo — musique libre' : 'Internet Archive — domaine public';
}

/** Recherche des morceaux correspondant à une requête utilisateur. */
export async function searchExternalTracks(query: string, limit = 5): Promise<ExternalTrack[]> {
  const q = query.trim();
  if (!q) return [];
  if (JAMENDO_CLIENT_ID) {
    try {
      return await searchJamendo(q, limit);
    } catch (e) {
      logEvent('warn', 'Recherche Jamendo échouée, repli sur Internet Archive', { error: String(e) });
    }
  }
  return searchArchive(q, limit);
}

async function searchJamendo(query: string, limit: number): Promise<ExternalTrack[]> {
  const url =
    `https://api.jamendo.com/v3.0/tracks/?client_id=${encodeURIComponent(JAMENDO_CLIENT_ID)}` +
    `&format=json&limit=${limit}&search=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Jamendo HTTP ${res.status}`);
  const data = await res.json();
  return (data?.results || []).map((t: any) => ({
    title: String(t.name || 'Sans titre'),
    artist: String(t.artist_name || 'Artiste inconnu'),
    downloadUrl: String(t.audio),
    durationSec: t.duration ? Number(t.duration) : undefined,
    source: 'jamendo' as const,
    coverUrl: t.album_image || t.image || undefined,
  }));
}

async function searchArchive(query: string, limit: number): Promise<ExternalTrack[]> {
  const q = `(${query}) AND mediatype:(audio)`;
  const url =
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}` +
    `&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&rows=${Math.min(limit * 3, 15)}` +
    `&page=1&output=json&sort%5B%5D=downloads+desc`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Archive.org HTTP ${res.status}`);
  const data = await res.json();
  const docs: any[] = data?.response?.docs || [];
  const out: ExternalTrack[] = [];
  for (const doc of docs) {
    if (out.length >= limit) break;
    try {
      const meta = await (await fetch(`https://archive.org/metadata/${doc.identifier}`)).json();
      const files: any[] = meta?.files || [];
      const mp3 = files.find((f) => /\.mp3$/i.test(f?.name || ''));
      if (!mp3) continue;
      const creator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
      out.push({
        title: String(doc.title || mp3.title || doc.identifier),
        artist: String(creator || 'Artiste inconnu'),
        downloadUrl: `https://archive.org/download/${doc.identifier}/${encodeURIComponent(mp3.name)}`,
        durationSec: mp3.length ? parseLength(String(mp3.length)) : undefined,
        source: 'archive',
      });
    } catch {
      /* élément suivant */
    }
  }
  return out;
}

function parseLength(len: string): number | undefined {
  if (/^\d+(\.\d+)?$/.test(len)) return Math.round(Number(len));
  const parts = len.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return undefined;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}
