/**
 * Pochettes réelles pour la maquette de la page d'accueil : récupérées depuis
 * l'API publique iTunes Search (sans clé) et mises en cache 24 h. Hors-ligne,
 * on renvoie coverUrl = null : la maquette retombe sur les tuiles dégradées.
 */

export interface LandingTrack {
  title: string;
  artist: string;
  album: string;
  duration: number; // secondes
  coverUrl: string | null;
}

const TRACKS: Omit<LandingTrack, 'coverUrl'>[] = [
  { title: 'Get Lucky', artist: 'Daft Punk', album: 'Random Access Memories', duration: 369 },
  { title: 'Dreams', artist: 'Fleetwood Mac', album: 'Rumours', duration: 257 },
  { title: 'Blinding Lights', artist: 'The Weeknd', album: 'After Hours', duration: 200 },
  { title: 'Bohemian Rhapsody', artist: 'Queen', album: 'A Night At The Opera', duration: 355 },
  { title: 'Smells Like Teen Spirit', artist: 'Nirvana', album: 'Nevermind', duration: 301 },
];

const TTL_MS = 24 * 60 * 60 * 1000;
let cache: { at: number; tracks: LandingTrack[] } | null = null;

async function fetchCover(artist: string, title: string): Promise<string | null> {
  try {
    const term = encodeURIComponent(`${artist} ${title}`);
    const res = await fetch(`https://itunes.apple.com/search?term=${term}&entity=song&limit=1`, {
      signal: AbortSignal.timeout(6000),
      headers: { 'Accept-Language': 'fr' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const art: string | undefined = data?.results?.[0]?.artworkUrl100;
    if (!art) return null;
    return String(art).replace('100x100bb', '300x300bb');
  } catch {
    return null;
  }
}

/** Pochettes de la maquette (blocant ~6 s maximum au pire, une seule fois par 24 h). */
export async function getLandingTracks(): Promise<LandingTrack[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.tracks;
  const covers = await Promise.allSettled(TRACKS.map((t) => fetchCover(t.artist, t.title)));
  const tracks: LandingTrack[] = TRACKS.map((t, i) => ({
    ...t,
    coverUrl: covers[i].status === 'fulfilled' ? (covers[i] as PromiseFulfilledResult<string | null>).value : null,
  }));
  // Ne met en cache que si au moins une pochette trouvée (sinon retentera plus tard).
  if (tracks.some((t) => t.coverUrl)) cache = { at: Date.now(), tracks };
  return tracks;
}
