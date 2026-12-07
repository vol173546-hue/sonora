'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Home, Library, Search, Users, Upload, Settings, ShieldCheck, LogOut,
  Send, Heart, Disc3, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { SelfJSON, PlaylistJSON } from '@/lib/types';
import { apiGet, apiPost } from '@/lib/fetcher';
import { Logo, Avatar, PopMenu } from '@/components/ui';
import { AudioEngine } from '@/components/player/audio-engine';
import { PlayerBar } from '@/components/player/player-bar';
import { InstallSuggestion } from '@/components/install-suggestion';
import { NowPlaying } from '@/components/player/now-playing';
import { QueuePanel } from '@/components/player/queue-panel';
import { toast } from '@/stores/toast';
import { usePlayer } from '@/stores/player';
import { useSession } from '@/hooks/use-session';

const NAV = [
  { href: '/home', label: 'Accueil', icon: Home },
  { href: '/library', label: 'Bibliothèque', icon: Library },
  { href: '/search', label: 'Recherche', icon: Search },
  { href: '/community', label: 'Communauté', icon: Users },
  { href: '/upload', label: 'Importer', icon: Upload },
];

export function AppShell({ self: selfProp, children }: { self: SelfJSON; children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [playlists, setPlaylists] = useState<PlaylistJSON[]>([]);
  // Rendu depuis le store : il se met à jour immédiatement après une modification
  // du profil (avatar, bannière…) sans attendre un rechargement complet.
  const sessionSelf = useSession((s) => s.self);
  const self = sessionSelf ?? selfProp;

  useEffect(() => {
    useSession.getState().setSelf(self);
  }, [self]);

  useEffect(() => {
    const load = () => apiGet<{ own: PlaylistJSON[] }>('/api/playlists').then((d) => setPlaylists(d.own)).catch(() => {});
    load();
    const refresh = () => load();
    window.addEventListener('sonora:playlists-changed', refresh);
    return () => window.removeEventListener('sonora:playlists-changed', refresh);
  }, []);

  useEffect(() => {
    // repère les suppressions de morceaux : retire de la file du lecteur + rafraîchit les listes
    const h = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      usePlayer.getState().removeTrackById(id);
      router.refresh();
    };
    window.addEventListener('sonora:track-deleted', h);
    return () => window.removeEventListener('sonora:track-deleted', h);
  }, [router]);

  const logout = async () => {
    await apiPost('/api/auth/logout').catch(() => {});
    toast('À bientôt !', 'success');
    router.push('/login');
    router.refresh();
  };

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  return (
    <div className="h-[100dvh] md:h-auto md:min-h-screen overflow-hidden md:overflow-visible">
      <AudioEngine />

      {/* ===== Rail d'icônes flottant (desktop) ===== */}
      <aside className="hidden md:flex fixed left-5 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-1.5 glass rounded-full px-2 py-3 shadow-2xl">
        <Link href="/home" className="icon-orb mb-1" title="SONORA" aria-label="SONORA">
          <Logo size={20} withText={false} />
        </Link>
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            title={label}
            aria-label={label}
            className={`icon-orb ${isActive(href) ? 'icon-orb-active' : ''}`}
          >
            <Icon size={19} />
          </Link>
        ))}
        <Link
          href="/library?tab=favorites"
          title="Favoris"
          aria-label="Favoris"
          className={`icon-orb ${pathname.startsWith('/library') && searchParams.get('tab') === 'favorites' ? 'icon-orb-active' : ''}`}
        >
          <Heart size={19} />
        </Link>
        <div className="w-6 h-px bg-line my-1" />
        <PopMenu
          button={
            <button className="rounded-full hover:ring-2 hover:ring-accent/40 transition-all" title="Mon compte">
              <Avatar src={self.avatarUrl} name={self.displayName} size={34} />
            </button>
          }
        >
          {(close) => (
            <>
              <div className="px-4 py-3 border-b border-line">
                <p className="font-semibold text-sm">{self.displayName}</p>
                <p className="text-xs text-muted">@{self.username}</p>
              </div>
              <button className="menu-item" onClick={() => { close(); router.push(`/u/${self.username}`); }}>
                <Disc3 size={15} /> Mon profil
              </button>
              <button className="menu-item" onClick={() => { close(); router.push('/telegram'); }}>
                <Send size={15} /> Telegram
                <span className={`ml-auto w-2 h-2 rounded-full ${self.telegram.linked ? 'bg-ok' : 'bg-muted/40'}`} />
              </button>
              {self.role === 'admin' && (
                <button className="menu-item" onClick={() => { close(); router.push('/admin'); }}>
                  <ShieldCheck size={15} /> Administration
                </button>
              )}
              <button className="menu-item" onClick={() => { close(); router.push('/settings'); }}>
                <Settings size={15} /> Paramètres
              </button>
              <button className="menu-item menu-item-danger" onClick={logout}>
                <LogOut size={15} /> Se déconnecter
              </button>
            </>
          )}
        </PopMenu>
      </aside>

      {/* ===== Grande vitre de contenu — sur mobile, seul ce conteneur défile ===== */}
      <div className="h-full overflow-y-auto overflow-x-hidden overscroll-contain md:h-auto md:overflow-x-visible md:overflow-y-visible p-3 md:py-6 md:pl-24 md:pr-6 pb-44 md:pb-32">
        <div className="panel max-w-6xl mx-auto min-h-[calc(100dvh-1.5rem)] md:min-h-[calc(100vh-3rem)] flex flex-col">
          {/* En-tête de la vitre */}
          <header className="flex items-center gap-2 px-4 md:px-7 pt-5 pb-4">
            <div className="hidden md:flex items-center gap-1.5">
              <button className="icon-orb glass" style={{ width: '2.25rem', height: '2.25rem' }} onClick={() => router.back()} aria-label="Retour">
                <ChevronLeft size={18} />
              </button>
              <button className="icon-orb glass" style={{ width: '2.25rem', height: '2.25rem' }} onClick={() => router.forward()} aria-label="Avancer">
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="md:hidden"><Logo size={24} withText={false} /></div>
            <Link
              href="/search"
              className="flex-1 md:max-w-sm ml-1 flex items-center gap-2 bg-raised border border-line rounded-full px-4 py-2 text-sm text-muted hover:border-accent/40 transition-colors"
            >
              <Search size={15} />
              <span className="truncate">Rechercher…</span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <PopMenu
                button={
                  <button className="flex items-center gap-2 bg-raised border border-line rounded-full pl-1 pr-3 py-1 hover:border-accent/40 transition-colors">
                    <Avatar src={self.avatarUrl} name={self.displayName} size={26} />
                    <span className="hidden lg:inline text-sm font-medium max-w-[120px] truncate">{self.displayName}</span>
                  </button>
                }
              >
                {(close) => (
                  <>
                    <div className="px-4 py-3 border-b border-line">
                      <p className="font-semibold text-sm">{self.displayName}</p>
                      <p className="text-xs text-muted">@{self.username}</p>
                    </div>
                    <button className="menu-item" onClick={() => { close(); router.push(`/u/${self.username}`); }}>
                      <Disc3 size={15} /> Mon profil
                    </button>
                    <button className="menu-item" onClick={() => { close(); router.push('/telegram'); }}>
                      <Send size={15} /> Telegram
                      <span className={`ml-auto w-2 h-2 rounded-full ${self.telegram.linked ? 'bg-ok' : 'bg-muted/40'}`} />
                    </button>
                    {self.role === 'admin' && (
                      <button className="menu-item" onClick={() => { close(); router.push('/admin'); }}>
                        <ShieldCheck size={15} /> Administration
                      </button>
                    )}
                    <button className="menu-item" onClick={() => { close(); router.push('/settings'); }}>
                      <Settings size={15} /> Paramètres
                    </button>
                    <button className="menu-item menu-item-danger" onClick={logout}>
                      <LogOut size={15} /> Se déconnecter
                    </button>
                  </>
                )}
              </PopMenu>
            </div>
          </header>

          <main className="px-4 md:px-7 pb-6 flex-1">{children}</main>
        </div>
      </div>

      {/* ===== Navigation mobile : pilule flottante ===== */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 h-16 glass rounded-full shadow-2xl flex items-center justify-around px-2">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={label}
            className={`flex items-center justify-center w-12 h-12 rounded-full transition-colors ${
              isActive(href) ? 'icon-orb-active' : 'text-muted'
            }`}
          >
            <Icon size={20} />
          </Link>
        ))}
      </nav>

      {/* ===== Lecteur ===== */}
      <PlayerBar />
      <InstallSuggestion />
      <NowPlaying />
      <QueuePanel />
    </div>
  );
}
