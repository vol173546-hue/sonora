'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Music, Heart, ListMusic, Sparkles, Flame, UserPlus, Disc3, RefreshCw } from 'lucide-react';
import { HomeData, TrackJSON, PlaylistJSON } from '@/lib/types';
import { apiGet } from '@/lib/fetcher';
import { Spinner, EmptyState, Cover } from '@/components/ui';
import { TrackRowScroll, PlaylistGrid } from '@/components/tracks/track-grid';
import { usePlayer } from '@/stores/player';
import { greeting, fmtBytes, timeAgo } from '@/lib/format';
import { useSession } from '@/hooks/use-session';
import { PostCard } from '@/components/community/post-card';
import { useTrackDeleted } from '@/hooks/use-track-deleted';
import { useAutoRefresh } from '@/hooks/use-auto-refresh';

export default function HomePage() {
  const { self } = useSession();
  const [data, setData] = useState<HomeData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const p = usePlayer.getState();

  const loadHome = () => {
    apiGet<HomeData>('/api/home').then(setData).catch(() => {});
  };

  useEffect(() => {
    loadHome();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Nouveaux imports Telegram etc. : rechargement au retour sur l'onglet + toutes les 15 s.
  useAutoRefresh(loadHome, 15000);

  const manualRefresh = async () => {
    setRefreshing(true);
    try {
      loadHome();
      // laisse l'icône tourner au moins une fraction de seconde pour un retour visible
      await new Promise((r) => setTimeout(r, 400));
    } finally {
      setRefreshing(false);
    }
  };

  // Morceau supprimé ailleurs : retrait instantané des listes d'accueil.
  useTrackDeleted((id) =>
    setData((d) =>
      d
        ? {
            ...d,
            continueListening: d.continueListening.filter((x) => x.track.id !== id),
            recent: d.recent.filter((t) => t.id !== id),
            favorites: d.favorites.filter((t) => t.id !== id),
            recommended: d.recommended.filter((t) => t.id !== id),
            trending: d.trending.filter((x) => x.track.id !== id),
            stats: { ...d.stats, tracks: Math.max(0, d.stats.tracks - 1) },
          }
        : d
    )
  );

  if (!data || !self) {
    return <Spinner className="mx-auto my-24" size={28} />;
  }

  const { stats } = data;
  const favoritesQueue = data.favorites;

  return (
    <div className="flex flex-col gap-8 anim-fade-up">
      {/* En-tête de bienvenue */}
      <section>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-2xl md:text-3xl">
              {greeting()}, <span className="gradient-text">{self.displayName}</span>
            </h1>
            <p className="text-sm text-muted mt-1">
              {stats.tracks > 0
                ? `${stats.tracks} morceaux · ${stats.playlists} playlists · ${stats.favorites} favoris`
                : 'Votre bibliothèque est vide — importez vos premiers morceaux !'}
              {' · '}
              {fmtBytes(stats.storageUsedBytes)} utilisés
            </p>
          </div>
          <button className="btn btn-ghost btn-sm shrink-0 mt-1" onClick={manualRefresh} disabled={refreshing} title="Actualiser (nouveaux imports Telegram, etc.)">
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </section>

      {stats.tracks === 0 && (
        <section className="card p-6 text-center">
          <Music size={32} className="mx-auto text-muted mb-3" />
          <h2 className="font-display font-semibold text-lg">Commencez votre bibliothèque</h2>
          <p className="text-sm text-muted mt-1 mb-4">
            Importez des fichiers audio (MP3, FLAC, WAV, OGG, M4A) ou transférez-les via votre bot Telegram.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/upload" className="btn btn-accent w-full sm:w-auto justify-center">Importer des morceaux</Link>
            <Link href="/telegram" className="btn btn-ghost w-full sm:w-auto justify-center">Connecter Telegram</Link>
          </div>
        </section>
      )}

      {/* Reprendre l'écoute */}
      {data.continueListening.length > 0 && (
        <Section title="Reprendre l'écoute" icon={<Clock size={18} />}>
          <TrackRowScroll
            tracks={data.continueListening.map((c) => c.track)}
            label="Reprendre l'écoute"
          />
        </Section>
      )}

      {/* Récemment ajoutés */}
      {data.recent.length > 0 && (
        <Section title="Récemment ajoutés" icon={<Disc3 size={18} />}>
          <TrackRowScroll tracks={data.recent} label="Récemment ajoutés" />
        </Section>
      )}

      {/* Playlists */}
      {data.playlists.length > 0 && (
        <Section title="Vos playlists" icon={<ListMusic size={18} />} action={<Link href="/library?tab=playlists" className="text-xs text-muted hover:text-ink">Tout voir</Link>}>
          <PlaylistGrid playlists={data.playlists} />
        </Section>
      )}

      {/* Favoris */}
      {data.favorites.length > 0 && (
        <Section
          title="Vos favoris"
          icon={<Heart size={18} />}
          action={
            <button className="btn btn-accent btn-sm" onClick={() => p.playQueue(favoritesQueue, 0, 'Favoris')}>
              Lecture aléatoire des favoris
            </button>
          }
        >
          <TrackRowScroll tracks={data.favorites} label="Favoris" />
        </Section>
      )}

      {/* Recommandations */}
      {data.recommended.length > 0 && (
        <Section title="Recommandé pour vous" icon={<Sparkles size={18} />}>
          <TrackRowScroll tracks={data.recommended} label="Recommandations" />
        </Section>
      )}

      {/* Tendances communauté */}
      {data.trending.length > 0 && (
        <Section title="Tendances de la communauté" icon={<Flame size={18} />}>
          <div className="card divide-y divide-line overflow-hidden">
            {data.trending.map(({ track, plays }, i) => (
              <button
                key={track.id}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-raised/60 text-left"
                onClick={() => usePlayer.getState().playQueue(data.trending.map((t) => t.track), i, 'Tendances')}
              >
                <span className="text-sm font-display font-bold text-muted w-5">{i + 1}</span>
                <Cover src={track.coverUrl} seed={track.id + track.title} className="w-10 h-10" rounded="rounded-lg" iconSize={16} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{track.title}</p>
                  <p className="text-xs text-muted truncate">{track.artist}{track.ownerUsername ? ` · @${track.ownerUsername}` : ''}</p>
                </div>
                <span className="text-xs text-muted">{plays} écoutes · 14 j</span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {/* Profils suivis — dernières publications */}
      {data.followedPosts.length > 0 && (
        <Section title="Vos abonnements" icon={<UserPlus size={18} />} action={<Link href="/community" className="text-xs text-muted hover:text-ink">Fil complet</Link>}>
          <div className="flex flex-col gap-4">
            {data.followedPosts.slice(0, 3).map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({
  title, icon, action, children,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-lg flex items-center gap-2">{icon}{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
