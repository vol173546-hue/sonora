'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search as SearchIcon, Music, ListMusic, User as UserIcon, Disc3, Mic2, Users } from 'lucide-react';
import { SearchData } from '@/lib/types';
import { apiGet } from '@/lib/fetcher';
import { Spinner, EmptyState, Cover, Avatar } from '@/components/ui';
import { TrackList } from '@/components/tracks/track-list';
import { PlaylistCard } from '@/components/tracks/track-grid';
import { usePlayer } from '@/stores/player';
import { useTrackDeleted } from '@/hooks/use-track-deleted';

function SearchContent() {
  const [q, setQ] = useState('');
  const [data, setData] = useState<SearchData | null>(null);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  const p = usePlayer.getState();

  const qRef = useRef('');
  qRef.current = q;
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const query = q.trim();
    if (!query) {
      setData(null);
      return;
    }
    debounceRef.current = setTimeout(() => {
      setLoading(true);
      apiGet<SearchData>(`/api/search?q=${encodeURIComponent(query)}`)
        .then((d) => {
          // ignore une réponse obsolète (l'utilisateur a tapé plus vite que le réseau)
          if (qRef.current === query) setData(d);
        })
        .catch(() => {
          if (qRef.current === query) setData(null);
        })
        .finally(() => {
          if (qRef.current === query) setLoading(false);
        });
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [q]);

  // Suppression d'un morceau ailleurs : retrait instantané des résultats affichés.
  useTrackDeleted((id) =>
    setData((d) => (d ? { ...d, tracks: d.tracks.filter((t) => t.id !== id), communityTracks: d.communityTracks.filter((t) => t.id !== id) } : d))
  );

  const hasResults = data && (data.tracks.length || data.communityTracks.length || data.playlists.length || data.users.length || data.albums.length || data.artists.length);

  return (
    <div className="flex flex-col gap-6 anim-fade-up">
      <div className="relative">
        <SearchIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          className="input !pl-11 !py-3 !rounded-full text-base"
          placeholder="Rechercher un morceau, un artiste, une playlist, un utilisateur…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
        {loading && <Spinner size={16} className="absolute right-4 top-1/2 -translate-y-1/2" />}
      </div>

      {!q.trim() && (
        <EmptyState
          icon={<SearchIcon size={36} />}
          title="Recherche globale"
          hint="Votre bibliothèque, les morceaux partagés par la communauté, les playlists publiques et les profils."
        />
      )}

      {q.trim() && !hasResults && !loading && (
        <EmptyState icon={<SearchIcon size={36} />} title={`Aucun résultat pour « ${q} »`} />
      )}

      {hasResults && (
        <div className="flex flex-col gap-8">
          {data!.tracks.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2"><Music size={18} /> Ma bibliothèque</h2>
              <TrackList tracks={data!.tracks} label={`Recherche : ${q}`} />
            </section>
          )}

          {data!.communityTracks.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2"><Users size={18} /> Partagés par la communauté</h2>
              <TrackList tracks={data!.communityTracks} label="Découvertes" options={{ showAlbum: false, showOwner: true }} />
            </section>
          )}

          {data!.playlists.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2"><ListMusic size={18} /> Playlists publiques</h2>
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
                {data!.playlists.map((pl) => <PlaylistCard key={pl.id} playlist={pl} />)}
              </div>
            </section>
          )}

          {data!.albums.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2"><Disc3 size={18} /> Albums</h2>
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
                {data!.albums.map((a) => (
                  <Link key={a.key} href={`/library/album/${encodeURIComponent(a.key)}`} className="group">
                    <Cover src={a.coverTrackId ? `/api/tracks/${a.coverTrackId}/cover` : null} seed={a.name} className="aspect-square w-full" rounded="rounded-2xl" iconSize={36} />
                    <p className="mt-2 text-sm font-medium truncate">{a.name}</p>
                    <p className="text-xs text-muted truncate">{a.artist} · {a.count}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {data!.artists.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2"><Mic2 size={18} /> Artistes</h2>
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                {data!.artists.map((a) => (
                  <Link key={a.key} href={`/library/artist/${encodeURIComponent(a.key)}`} className="group text-center">
                    <Cover src={a.coverTrackId ? `/api/tracks/${a.coverTrackId}/cover` : null} seed={a.name} className="aspect-square w-full" rounded="rounded-full" iconSize={36} />
                    <p className="mt-2 text-sm font-medium truncate">{a.name}</p>
                    <p className="text-xs text-muted">{a.count} morceaux</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {data!.users.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2"><UserIcon size={18} /> Utilisateurs</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {data!.users.map((u) => (
                  <Link key={u.id} href={`/u/${u.username}`} className="card p-4 flex items-center gap-3 hover:border-accent/40 transition-colors">
                    <Avatar src={u.avatarUrl} name={u.displayName} size={44} />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{u.displayName}</p>
                      <p className="text-xs text-muted truncate">@{u.username} · {u.followers} abonné{u.followers > 1 ? 's' : ''}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<Spinner className="mx-auto my-24" size={26} />}>
      <SearchContent />
    </Suspense>
  );
}
