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
  { title: 'Discovery', artist: 'Daft Punk', album: 'Discovery', duration: 0 },
  { title: 'The Dark Side of the Moon', artist: 'Pink Floyd', album: 'The Dark Side of the Moon', duration: 0 },
  { title: 'Rumours', artist: 'Fleetwood Mac', album: 'Rumours', duration: 0 },
  { title: 'Thriller', artist: 'Michael Jackson', album: 'Thriller', duration: 0 },
  { title: 'Abbey Road', artist: 'The Beatles', album: 'Abbey Road', duration: 0 },
  { title: 'Currents', artist: 'Tame Impala', album: 'Currents', duration: 0 },
  { title: 'Random Access Memories', artist: 'Daft Punk', album: 'Random Access Memories', duration: 0 },
  { title: 'After Hours', artist: 'The Weeknd', album: 'After Hours', duration: 0 },
  { title: 'Nevermind', artist: 'Nirvana', album: 'Nevermind', duration: 0 },
  { title: 'Kind of Blue', artist: 'Miles Davis', album: 'Kind of Blue', duration: 0 },
  { title: 'Homework', artist: 'Daft Punk', album: 'Homework', duration: 0 },
  { title: 'A Night at the Opera', artist: 'Queen', album: 'A Night at the Opera', duration: 0 },
];

const TTL_MS = 24 * 60 * 60 * 1000;
let cache: { at: number; tracks: LandingTrack[] } | null = null;

async function fetchCover(artist: string, title: string): Promise<string | null> {
  try {
    // Recherche « album » d'abord (pochette officielle), puis « song » en secours.
    const term = encodeURIComponent(`${artist} ${title}`);
    const url = `https://itunes.apple.com/search?term=${term}&entity=album&limit=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { 'Accept-Language': 'fr' } });
    if (!res.ok) return null;
    const data = await res.json();
    const art: string | undefined = data?.results?.[0]?.artworkUrl100;
    if (art) return String(art).replace('100x100bb', '300x300bb');
    const res2 = await fetch(`https://itunes.apple.com/search?term=${term}&entity=song&limit=1`, {
      signal: AbortSignal.timeout(6000),
      headers: { 'Accept-Language': 'fr' },
    });
    if (!res2.ok) return null;
    const data2 = await res2.json();
    const art2: string | undefined = data2?.results?.[0]?.artworkUrl100;
    return art2 ? String(art2).replace('100x100bb', '300x300bb') : null;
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
