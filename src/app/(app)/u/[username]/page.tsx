'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Calendar, UserPlus, UserCheck, Music, ListMusic, MessageSquare } from 'lucide-react';
import { UserPublicJSON, PostJSON, PlaylistJSON, TrackJSON } from '@/lib/types';
import { apiGet, apiPost, apiDelete } from '@/lib/fetcher';
import { Spinner, Avatar, EmptyState } from '@/components/ui';
import { PostCard } from '@/components/community/post-card';
import { PlaylistGrid } from '@/components/tracks/track-grid';
import { TrackRowScroll } from '@/components/tracks/track-grid';
import { fmtDate } from '@/lib/format';
import { toast } from '@/stores/toast';
import { useSession } from '@/hooks/use-session';

type Profile = UserPublicJSON & { tracksCount?: number; playlistsCount?: number; topArtists?: string[] };

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<'posts' | 'playlists' | 'tracks'>('posts');
  const [posts, setPosts] = useState<PostJSON[] | null>(null);
  const [playlists, setPlaylists] = useState<PlaylistJSON[] | null>(null);
  const [sharedTracks, setSharedTracks] = useState<TrackJSON[] | null>(null);
  const { self } = useSession();

  useEffect(() => {
    apiGet<Profile>(`/api/users/${username}`)
      .then(setProfile)
      .catch(() => setNotFound(true));
  }, [username]);

  useEffect(() => {
    if (tab === 'posts' && posts === null) {
      apiGet<{ items: PostJSON[] }>(`/api/users/${username}/posts?limit=20`).then((d) => setPosts(d.items)).catch(() => setPosts([]));
    }
    if (tab === 'playlists' && playlists === null) {
      apiGet<{ items: PlaylistJSON[] }>(`/api/users/${username}/playlists`).then((d) => setPlaylists(d.items)).catch(() => setPlaylists([]));
    }
    if (tab === 'tracks' && sharedTracks === null) {
      apiGet<{ items: TrackJSON[] }>(`/api/tracks?username=${encodeURIComponent(username)}&limit=50`).then((d) => setSharedTracks(d.items)).catch(() => setSharedTracks([]));
    }
  }, [tab, username, posts, playlists, sharedTracks]); // eslint-disable-line react-hooks/exhaustive-deps

  if (notFound) {
    return <EmptyState icon={<Music size={36} />} title="Utilisateur introuvable" />;
  }
  if (!profile) return <Spinner className="mx-auto my-24" size={26} />;

  const isSelf = self?.username === profile.username;

  const toggleFollow = async () => {
    try {
      if (profile.isFollowing) {
        const res = await apiDelete<{ followers: number }>(`/api/users/${profile.username}/follow`);
        setProfile({ ...profile, isFollowing: false, followers: res.followers });
      } else {
        const res = await apiPost<{ followers: number }>(`/api/users/${profile.username}/follow`);
        setProfile({ ...profile, isFollowing: true, followers: res.followers });
      }
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-6 anim-fade-up">
      {/* En-tête */}
      <header className="card overflow-hidden">
        {profile.coverUrl ? (
          <div
            className="h-36 sm:h-44 bg-cover bg-center"
            style={{ backgroundImage: `url(${profile.coverUrl})` }}
            role="img"
            aria-label={`Bannière de ${profile.displayName}`}
          />
        ) : (
          <div className="h-36 sm:h-44" style={{ background: 'linear-gradient(160deg, rgba(255,255,255,0.06), rgba(255,255,255,0.015))' }} />
        )}
        <div className="px-5 pb-5 flex flex-col md:flex-row md:items-end gap-4 -mt-12 md:-mt-14">
          <Avatar src={profile.avatarUrl} name={profile.displayName} size={88} className="ring-4 ring-surface shrink-0" />
          <div className="flex-1 min-w-0 md:pb-1">
            <h1 className="font-display font-extrabold text-2xl">{profile.displayName}</h1>
            <p className="text-sm text-muted">@{profile.username}</p>
            <p className="text-xs text-muted flex items-center gap-1 mt-1">
              <Calendar size={12} /> Inscrit en {fmtDate(profile.createdAt)}
            </p>
          </div>
          <div className="flex gap-2 md:pb-1">
            {!isSelf && (
              <button className={`btn ${profile.isFollowing ? 'btn-solid' : 'btn-accent'}`} onClick={toggleFollow}>
                {profile.isFollowing ? <><UserCheck size={16} /> Suivi</> : <><UserPlus size={16} /> Suivre</>}
              </button>
            )}
            {isSelf && (
              <a href="/settings" className="btn btn-ghost">Modifier mon profil</a>
            )}
          </div>
        </div>
        <div className="px-5 pb-5 flex flex-wrap gap-6 text-sm">
          <span><strong>{profile.followers}</strong> <span className="text-muted">abonnés</span></span>
          <span><strong>{profile.following}</strong> <span className="text-muted">abonnements</span></span>
          {profile.tracksCount !== undefined && <span><strong>{profile.tracksCount}</strong> <span className="text-muted">morceaux partagés</span></span>}
          {profile.playlistsCount !== undefined && <span><strong>{profile.playlistsCount}</strong> <span className="text-muted">playlists publiques</span></span>}
        </div>
        {profile.bio && <p className="px-5 pb-5 text-sm whitespace-pre-wrap">{profile.bio}</p>}
        {profile.topArtists && profile.topArtists.length > 0 && (
          <div className="px-5 pb-5">
            <p className="text-xs uppercase tracking-widest text-muted mb-2">Goûts musicaux</p>
            <div className="flex flex-wrap gap-2">
              {profile.topArtists.map((a) => <span key={a} className="chip !cursor-default">{a}</span>)}
            </div>
          </div>
        )}
      </header>

      {/* Onglets */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'posts', label: 'Publications', icon: MessageSquare },
          { id: 'playlists', label: 'Playlists publiques', icon: ListMusic },
          { id: 'tracks', label: 'Morceaux partagés', icon: Music },
        ].map((t) => (
          <button key={t.id} className={`chip ${tab === t.id ? 'chip-active' : ''}`} onClick={() => setTab(t.id as any)}>
            <t.icon size={13} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'posts' && (
        posts === null ? <Spinner className="mx-auto my-10" /> :
        posts.length === 0 ? <EmptyState title="Aucune publication" /> : (
          <div className="flex flex-col gap-4">
            {posts.map((p) => <PostCard key={p.id} post={p} onDelete={(id) => setPosts((ps) => (ps ? ps.filter((x) => x.id !== id) : ps))} />)}
          </div>
        )
      )}

      {tab === 'playlists' && (
        playlists === null ? <Spinner className="mx-auto my-10" /> :
        playlists.length === 0 ? <EmptyState title="Aucune playlist publique" /> : (
          <PlaylistGrid playlists={playlists} />
        )
      )}

      {tab === 'tracks' && (
        sharedTracks === null ? <Spinner className="mx-auto my-10" /> :
        sharedTracks.length === 0 ? <EmptyState title="Aucun morceau partagé" hint="Les morceaux partagés apparaissent ici et peuvent être écoutés." /> : (
          <TrackRowScroll tracks={sharedTracks} label={`Partagés par @${profile.username}`} />
        )
      )}
    </div>
  );
}
