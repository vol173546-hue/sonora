/**
 * Récupération automatique de pochettes sur Internet quand un fichier n'en
 * contient pas : iTunes Search (Apple Music, sans clé) puis Deezer en secours.
 * Recherche par artiste + titre ; l'image renvoyée est la pochette officielle
 * de l'album correspondant (peut occasionnellement être approximative).
 */
import { logEvent } from './log';

export interface CoverHit {
  buffer: Buffer;
  ext: string;
  source: string;
}

const cache = new Map<string, { hit: CoverHit | null; at: number }>();
/** Un résultat VIDE n'est mis en cache que temporairement : on retente plus tard. */
const NEGATIVE_TTL_MS = 10 * 60 * 1000;

function looksUnknown(value: string): boolean {
  return /^(artiste inconnu|unknown artist|unknown|sans titre|untitled|inconnu|piste audio)$/i.test(value.trim());
}

export async function fetchOnlineCover(title: string, artist: string): Promise<CoverHit | null> {
  const cleanTitle = (title || '').trim();
  let cleanArtist = (artist || '').trim();
  if (!cleanTitle || looksUnknown(cleanTitle)) return null;
  // Un artiste inconnu ne doit jamais polluer la recherche (« Artiste inconnu Wavette » ne trouve rien).
  if (looksUnknown(cleanArtist)) cleanArtist = '';
  const key = `${cleanArtist} | ${cleanTitle}`.toLowerCase();
  const cached = cache.get(key);
  if (cached && (cached.hit || Date.now() - cached.at < NEGATIVE_TTL_MS)) return cached.hit;

  let hit: CoverHit | null = null;
  try {
    // Strictement « artiste + titre » : on ne cherche jamais le titre seul.
    hit =
      (await tryItunes(cleanArtist, cleanTitle)) ??
      (await tryDeezer(cleanArtist, cleanTitle));
  } catch (e) {
    logEvent('warn', 'Recherche de pochette échouée', { error: String(e) });
  }
  cache.set(key, { hit, at: Date.now() });
  return hit;
}

async function downloadImage(url: string, source: string): Promise<CoverHit | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const type = (res.headers.get('content-type') || '').toLowerCase();
    if (!type.startsWith('image/')) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 2000 || buffer.length > 8 * 1024 * 1024) return null;
    const ext = type.includes('png') ? '.png' : type.includes('webp') ? '.webp' : '.jpg';
    return { buffer, ext, source };
  } catch {
    return null;
  }
}

async function tryItunes(artist: string, title: string): Promise<CoverHit | null> {
  try {
    const term = [artist, title].filter(Boolean).join(' ');
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'Accept-Language': 'fr' } });
    if (!res.ok) return null;
    const data = await res.json();
    const track = data?.results?.[0];
    if (!track?.artworkUrl100) return null;
    const big = String(track.artworkUrl100).replace('100x100bb', '600x600bb');
    return await downloadImage(big, 'iTunes/Apple Music');
  } catch {
    return null;
  }
}

async function tryDeezer(artist: string, title: string): Promise<CoverHit | null> {
  try {
    const term = [artist, title].filter(Boolean).join(' ');
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const data = await res.json();
    const track = data?.data?.[0];
    const art = track?.album?.cover_big || track?.album?.cover_medium;
    if (!art) return null;
    return await downloadImage(String(art), 'Deezer');
  } catch {
    return null;
  }
}
