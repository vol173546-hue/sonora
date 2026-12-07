'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Flame, ListMusic, Music, Users, UserPlus, Sparkles, RefreshCw } from 'lucide-react';
import { PostJSON, PlaylistJSON, TrackJSON, UserPublicJSON } from '@/lib/types';
import { apiGet, apiPost, apiDelete } from '@/lib/fetcher';
import { Spinner, Avatar } from '@/components/ui';
import { Composer } from '@/components/community/composer';
import { PostCard } from '@/components/community/post-card';
import { PlaylistCard, TrackRowScroll } from '@/components/tracks/track-grid';
import { toast } from '@/stores/toast';

interface DiscoverData {
  popularPlaylists: PlaylistJSON[];
  recentPlaylists: PlaylistJSON[];
  recentShared: TrackJSON[];
  users: UserPublicJSON[];
}

export default function CommunityPage() {
  const [tab, setTab] = useState<'foryou' | 'all' | 'following'>('foryou');
  const [posts, setPosts] = useState<PostJSON[] | null>(null);
  const [discover, setDiscover] = useState<DiscoverData | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);

  const loadFeed = (t: 'foryou' | 'all' | 'following', pg: number, reset: boolean) => {
    setPosts((prev) => (reset ? null : prev));
    apiGet<{ items: PostJSON[]; hasMore: boolean }>(`/api/feed?tab=${t}&page=${pg}&limit=10`)
      .then((d) => {
        setPosts((prev) => {
          if (reset) {
            const seen = new Set<string>();
            return d.items.filter((p) => !seen.has(p.id) && seen.add(p.id));
          }
          const known = new Set((prev || []).map((p) => p.id));
          return [...(prev || []), ...d.items.filter((p) => !known.has(p.id))];
        });
        setHasMore(d.hasMore);
        setPage(pg);
      })
      .catch(() => setPosts([]));
  };

  useEffect(() => {
    loadFeed(tab, 1, true);
    apiGet<DiscoverData>('/api/community/discover').then(setDiscover).catch(() => {});
  }, [tab]);

  const [refreshing, setRefreshing] = useState(false);
  const manualRefresh = async () => {
    setRefreshing(true);
    try {
      loadFeed(tab, 1, true);
      apiGet<DiscoverData>('/api/community/discover').then(setDiscover).catch(() => {});
      // laisse l'icône tourner au moins une fraction de seconde pour un retour visible
      await new Promise((r) => setTimeout(r, 400));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 anim-fade-up">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl">Communauté</h1>
          <p className="text-sm text-muted mt-1">Découvrez ce que les autres membres écoutent et partagent.</p>
        </div>
        <button className="btn btn-ghost btn-sm shrink-0 mt-1" onClick={manualRefresh} disabled={refreshing} title="Actualiser le fil">
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
        </button>
      </header>

      <Composer onPosted={() => loadFeed(tab, 1, true)} />

      <div className="flex flex-wrap gap-2">
        <button className={`chip ${tab === 'foryou' ? 'chip-active' : ''}`} onClick={() => setTab('foryou')}>
          <Sparkles size={13} /> Pour toi
        </button>
        <button className={`chip ${tab === 'all' ? 'chip-active' : ''}`} onClick={() => setTab('all')}>
          <Flame size={13} /> Tout
        </button>
        <button className={`chip ${tab === 'following' ? 'chip-active' : ''}`} onClick={() => setTab('following')}>
          <UserPlus size={13} /> Mes abonnements
        </button>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-8 items-start">
        {/* Fil */}
        <div className="flex flex-col gap-4">
          {posts === null ? (
            <Spinner className="mx-auto my-16" size={26} />
          ) : posts.length === 0 ? (
            <div className="card p-8 text-center text-sm text-muted">
              {tab === 'following'
                ? "Vos abonnements n'ont rien publié pour l'instant. Découvrez des profils ci-contre →"
                : tab === 'foryou'
                  ? "Rien à recommander pour l'instant — écoutez et partagez des morceaux, et le fil s'adaptera à vos goûts."
                  : 'Aucune publication pour le moment — soyez le premier à partager !'}
            </div>
          ) : (
            <>
              {posts.map((post) => (
                <PostCard key={post.id} post={post} onDelete={(id) => setPosts((ps) => (ps ? ps.filter((p) => p.id !== id) : ps))} />
              ))}
              {hasMore && (
                <button className="btn btn-ghost mx-auto" onClick={() => loadFeed(tab, page + 1, false)}>
                  Charger plus
                </button>
              )}
            </>
          )}
        </div>

        {/* Découverte */}
        <aside className="flex flex-col gap-6">
          {discover && discover.users.length > 0 && (
            <section className="card p-4">
              <h3 className="font-display font-semibold text-sm mb-3 flex items-center gap-2"><Users size={15} /> Profils à découvrir</h3>
              <div className="flex flex-col gap-2">
                {discover.users.slice(0, 6).map((u) => (
                  <div key={u.id} className="flex items-center gap-2.5">
                    <Link href={`/u/${u.username}`} className="shrink-0">
                      <Avatar src={u.avatarUrl} name={u.displayName} size={34} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/u/${u.username}`} className="text-sm font-medium truncate block hover:underline">{u.displayName}</Link>
                      <p className="text-[11px] text-muted truncate">@{u.username} · {u.followers} abonné{u.followers > 1 ? 's' : ''}</p>
                    </div>
                    <FollowInline username={u.username} isFollowing={u.isFollowing} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {discover && discover.popularPlaylists.length > 0 && (
            <section className="card p-4">
              <h3 className="font-display font-semibold text-sm mb-3 flex items-center gap-2"><ListMusic size={15} /> Playlists populaires</h3>
              <div className="grid grid-cols-2 gap-3">
                {discover.popularPlaylists.slice(0, 4).map((pl) => <PlaylistCard key={pl.id} playlist={pl} />)}
              </div>
            </section>
          )}

          {discover && discover.recentShared.length > 0 && (
            <section className="card p-4">
              <h3 className="font-display font-semibold text-sm mb-3 flex items-center gap-2"><Music size={15} /> Récemment partagé</h3>
              <TrackRowScroll tracks={discover.recentShared} label="Découvertes" />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function FollowInline({ username, isFollowing }: { username: string; isFollowing: boolean }) {
  const [following, setFollowing] = useState(isFollowing);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      if (following) {
        await apiDelete(`/api/users/${username}/follow`);
        setFollowing(false);
      } else {
        await apiPost(`/api/users/${username}/follow`);
        setFollowing(true);
        toast(`Vous suivez @${username}`, 'success');
      }
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button className={`btn btn-sm ${following ? 'btn-solid' : 'btn-accent'}`} onClick={toggle} disabled={busy}>
      {following ? 'Suivi' : 'Suivre'}
    </button>
  );
}
