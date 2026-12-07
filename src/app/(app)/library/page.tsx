'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Music, ListMusic, Heart, Clock, Disc3, Mic2, LayoutGrid, List, Plus, Play, ImageIcon, RefreshCw } from 'lucide-react';
import { TrackJSON, PlaylistJSON, AlbumItem, ArtistItem, Paged } from '@/lib/types';
import { apiGet, apiPost } from '@/lib/fetcher';
import { Spinner, EmptyState, PopMenu, Cover } from '@/components/ui';
import { TrackList } from '@/components/tracks/track-list';
import { PlaylistGrid, EntityCard } from '@/components/tracks/track-grid';
import { usePlayer } from '@/stores/player';
import { toast } from '@/stores/toast';
import { useTrackDeleted } from '@/hooks/use-track-deleted';
import { useAutoRefresh } from '@/hooks/use-auto-refresh';

const TABS = [
  { id: 'tracks', label: 'Tous', icon: Music },
  { id: 'recent', label: 'Récents', icon: Clock },
  { id: 'recent_played', label: 'Écoutés récemment', icon: Clock },
  { id: 'favorites', label: 'Favoris', icon: Heart },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'albums', label: 'Albums', icon: Disc3 },
  { id: 'artists', label: 'Artistes', icon: Mic2 },
];

const SORTS = [
  { id: 'recent', label: 'Ajout récent' },
  { id: 'oldest', label: 'Ajout ancien' },
  { id: 'title', label: 'Titre A-Z' },
  { id: 'artist', label: 'Artiste A-Z' },
  { id: 'album', label: 'Album' },
  { id: 'duration', label: 'Durée' },
  { id: 'plays', label: 'Écoutes' },
];

function LibraryContent() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get('tab') || 'tracks';
  const sort = params.get('sort') || 'recent';

  const [tracks, setTracks] = useState<TrackJSON[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [playlists, setPlaylists] = useState<{ own: PlaylistJSON[]; saved: PlaylistJSON[] } | null>(null);
  const [albums, setAlbums] = useState<AlbumItem[] | null>(null);
  const [artists, setArtists] = useState<ArtistItem[] | null>(null);
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [fetchingCovers, setFetchingCovers] = useState(false);
  const p = usePlayer.getState();

  const fetchCovers = async () => {
    setFetchingCovers(true);
    try {
      const res = await apiPost<{ updated: number; failed: number; remaining: number; message?: string }>('/api/tracks/fetch-covers');
      if (res.message) {
        toast(res.message, 'info');
      } else if (res.updated > 0) {
        toast(`${res.updated} pochette(s) trouvée(s) en ligne`, 'success');
        load(true, tab, sort, 1);
      } else {
        toast('Aucune pochette trouvée pour vos morceaux manquants', 'info');
      }
      if (res.remaining > 0) toast(`${res.remaining} morceau(x) encore sans pochette — relancez pour continuer`, 'info');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setFetchingCovers(false);
    }
  };

  const isTrackTab = ['tracks', 'recent', 'recent_played', 'favorites'].includes(tab);

  const buildUrl = (t: string, s: string, pg: number) => {
    const sp = new URLSearchParams({ sort: s, page: String(pg), limit: '50' });
    if (t === 'favorites') sp.set('fav', '1');
    if (t === 'recent_played') sp.set('sort', 'recent_played');
    if (t === 'recent') sp.set('sort', 'recent');
    return `/api/tracks?${sp.toString()}`;
  };

  const load = useCallback(
    // NB : `page` est volontairement hors des dépendances — tous les appelants
    // passent le numéro de page explicitement, et dépendre de `page` ferait
    // recharger la page 1 (et écraser la liste) à chaque « Charger plus ».
    async (reset: boolean, t = tab, s = sort, pg = 1) => {
      setLoading(true);
      try {
        const res = await apiGet<Paged<TrackJSON>>(buildUrl(t, s, reset ? 1 : pg));
        setTracks((prev) => {
          if (reset) {
            // dédoublonnage défensif : la même réponse ne doit jamais afficher deux fois un morceau
            const seen = new Set<string>();
            return res.items.filter((t) => !seen.has(t.id) && seen.add(t.id));
          }
          // à l'ajout (pagination), on n'ajoute que les morceaux pas déjà affichés
          const known = new Set(prev.map((t) => t.id));
          return [...prev, ...res.items.filter((t) => !known.has(t.id))];
        });
        setHasMore(res.hasMore);
        setTotal(res.total);
        if (reset) setPage(1);
      } catch (e: any) {
        toast(e?.message || 'Chargement impossible', 'error');
      } finally {
        setLoading(false);
      }
    },
    [tab, sort]
  );

  const refreshTab = useCallback(() => {
    if (isTrackTab) {
      load(true, tab, sort, 1);
    } else if (tab === 'playlists') {
      apiGet<{ own: PlaylistJSON[]; saved: PlaylistJSON[] }>('/api/playlists').then(setPlaylists).catch(() => setPlaylists({ own: [], saved: [] }));
    } else if (tab === 'albums') {
      apiGet<{ items: AlbumItem[] }>('/api/library/albums').then((d) => setAlbums(d.items)).catch(() => setAlbums([]));
    } else if (tab === 'artists') {
      apiGet<{ items: ArtistItem[] }>('/api/library/artists').then((d) => setArtists(d.items)).catch(() => setArtists([]));
    }
  }, [isTrackTab, load, tab, sort]);

  const [refreshing, setRefreshing] = useState(false);
  const manualRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshTab();
    } finally {
      // laisse l'icône tourner au moins une fraction de seconde pour un retour visible
      await new Promise((r) => setTimeout(r, 400));
      setRefreshing(false);
    }
  };

  useEffect(() => {
    refreshTab();
  }, [refreshTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Capte ce qui arrive côté serveur (ex. musiques importées via Telegram) :
  // bouton Actualiser + rechargement au retour sur l'onglet + vérification toutes les 15 s.
  useAutoRefresh(refreshTab, 15000);

  // Suppression d'un morceau ailleurs dans l'app : retrait instantané de la liste affichée.
  useTrackDeleted((id) => {
    setTracks((prev) => prev.filter((t) => t.id !== id));
    setTotal((t) => Math.max(0, t - 1));
  });

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params.toString());
    next.set(k, v);
    router.push(`/library?${next.toString()}`);
  };

  return (
    <div className="flex flex-col gap-6 anim-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display font-extrabold text-2xl">Bibliothèque</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-ghost btn-sm" onClick={manualRefresh} disabled={refreshing} title="Actualiser (nouveaux imports Telegram, etc.)">
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
          {isTrackTab && (
            <>
              <PopMenu button={<button className="btn btn-ghost btn-sm">Trier : {SORTS.find((s) => s.id === sort)?.label || 'Ajout récent'}</button>}>
                {(close) => (
                  <>
                    {SORTS.map((s) => (
                      <button key={s.id} className="menu-item" onClick={() => { close(); setParam('sort', s.id); }}>
                        {s.label}
                      </button>
                    ))}
                  </>
                )}
              </PopMenu>
              <div className="flex rounded-full border border-line overflow-hidden">
                <button className={`p-2 ${view === 'list' ? 'bg-raised' : 'text-muted'}`} onClick={() => setView('list')} aria-label="Vue liste"><List size={16} /></button>
                <button className={`p-2 ${view === 'grid' ? 'bg-raised' : 'text-muted'}`} onClick={() => setView('grid')} aria-label="Vue grille"><LayoutGrid size={16} /></button>
              </div>
            </>
          )}
          <button className="btn btn-ghost btn-sm" onClick={fetchCovers} disabled={fetchingCovers}
            title="Chercher en ligne une pochette pour les morceaux qui n'en ont pas">
            {fetchingCovers ? <Spinner size={14} /> : <ImageIcon size={15} />} Pochettes
          </button>
          <button className="btn btn-accent btn-sm" onClick={() => router.push('/upload')}>
            <Plus size={15} /> Importer
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {TABS.map((t) => (
          <button key={t.id} className={`chip ${tab === t.id ? 'chip-active' : ''}`} onClick={() => setParam('tab', t.id)}>
            <t.icon size={13} /> {t.label}
          </button>
        ))}
      </div>

      {loading && isTrackTab && tracks.length === 0 ? (
        <Spinner className="mx-auto my-16" size={26} />
      ) : (
        <>
          {isTrackTab && tracks.length === 0 && (
            <EmptyState
              icon={<Music size={36} />}
              title={tab === 'favorites' ? 'Aucun favori pour le moment' : 'Votre bibliothèque est vide'}
              hint={tab === 'favorites' ? 'Ajoutez des cœurs sur vos morceaux préférés.' : 'Importez vos fichiers audio (MP3, FLAC, WAV, OGG, M4A, AAC) pour commencer.'}
            />
          )}

          {isTrackTab && view === 'list' && tracks.length > 0 && (
            <>
              <p className="text-xs text-muted">{total} morceau{total > 1 ? 'x' : ''}</p>
              <TrackList tracks={tracks} label={TABS.find((t) => t.id === tab)?.label || 'Bibliothèque'} options={{ onPlayContext: (i) => p.playQueue(tracks, i, 'Bibliothèque') }} />
            </>
          )}

          {isTrackTab && view === 'grid' && tracks.length > 0 && (
            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
              {tracks.map((t) => (
                <button
                  key={t.id}
                  className="group text-left"
                  onClick={() => usePlayer.getState().playQueue(tracks, Math.max(0, tracks.findIndex((x) => x.id === t.id)), 'Bibliothèque')}
                >
                  <div className="relative">
                    <Cover src={t.coverUrl} seed={t.id + t.title} className="aspect-square w-full" rounded="rounded-2xl" iconSize={36} />
                    <span className="absolute inset-0 rounded-2xl bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Play size={24} className="text-white" fill="currentColor" />
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium truncate">{t.title}</p>
                  <p className="text-xs text-muted truncate">{t.artist}</p>
                </button>
              ))}
            </div>
          )}

          {isTrackTab && hasMore && (
            <button className="btn btn-ghost mx-auto" onClick={() => { const pg = page + 1; setPage(pg); load(false, tab, sort, pg); }}>
              Charger plus
            </button>
          )}

          {tab === 'playlists' && playlists && (
            <div className="flex flex-col gap-8">
              <div>
                <h2 className="font-display font-semibold mb-3">Mes playlists</h2>
                <PlaylistGrid playlists={playlists.own} />
              </div>
              {playlists.saved.length > 0 && (
                <div>
                  <h2 className="font-display font-semibold mb-3">Enregistrées de la communauté</h2>
                  <PlaylistGrid playlists={playlists.saved} />
                </div>
              )}
            </div>
          )}

          {tab === 'albums' && albums && (
            albums.length === 0 ? (
              <EmptyState icon={<Disc3 size={36} />} title="Aucun album" hint="Les albums sont déduits des métadonnées de vos morceaux." />
            ) : (
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
                {albums.map((a) => (
                  <EntityCard key={a.key} name={a.name} subtitle={a.artist} count={a.count} coverTrackId={a.coverTrackId} href={`/library/album/${encodeURIComponent(a.key)}`} />
                ))}
              </div>
            )
          )}

          {tab === 'artists' && artists && (
            artists.length === 0 ? (
              <EmptyState icon={<Mic2 size={36} />} title="Aucun artiste" hint="Les artistes sont déduits des métadonnées de vos morceaux." />
            ) : (
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
                {artists.map((a) => (
                  <EntityCard key={a.key} name={a.name} count={a.count} coverTrackId={a.coverTrackId} href={`/library/artist/${encodeURIComponent(a.key)}`} />
                ))}
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<Spinner className="mx-auto my-24" size={26} />}>
      <LibraryContent />
    </Suspense>
  );
}
