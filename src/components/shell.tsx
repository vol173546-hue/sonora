'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Home, Library, Search, Users, Upload, Settings, ShieldCheck, LogOut,
  Send, Heart, Disc3, ListMusic,
} from 'lucide-react';
import { SelfJSON, PlaylistJSON } from '@/lib/types';
import { apiGet } from '@/lib/fetcher';
import { Logo, Avatar, PopMenu, ThemeToggle } from '@/components/ui';
import { AudioEngine } from '@/components/player/audio-engine';
import { PlayerBar } from '@/components/player/player-bar';
import { NowPlaying } from '@/components/player/now-playing';
import { QueuePanel } from '@/components/player/queue-panel';
import { toast } from '@/stores/toast';
import { useSession } from '@/hooks/use-session';

const NAV = [
  { href: '/home', label: 'Accueil', icon: Home },
  { href: '/library', label: 'Bibliothèque', icon: Library },
  { href: '/search', label: 'Recherche', icon: Search },
  { href: '/community', label: 'Communauté', icon: Users },
  { href: '/upload', label: 'Importer', icon: Upload },
];

export function AppShell({ self, children }: { self: SelfJSON; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [playlists, setPlaylists] = useState<PlaylistJSON[]>([]);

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
    // repère les suppressions de morceaux pour rafraîchir les listes
    const h = () => router.refresh();
    window.addEventListener('sonora:track-deleted', h);
    return () => window.removeEventListener('sonora:track-deleted', h);
  }, [router]);

  const logout = async () => {
    await apiGet('/api/auth/logout').catch(() => {});
    toast('À bientôt !', 'success');
    router.push('/login');
    router.refresh();
  };

  const storagePct = Math.min(100, Math.round((self.storage.usedBytes / Math.max(1, self.storage.limitBytes)) * 100));

  return (
    <div className="min-h-screen">
      <AudioEngine />

      {/* ===== Barre latérale (desktop) ===== */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-line bg-surface z-30">
        <div className="px-5 py-5">
          <Link href="/home"><Logo /></Link>
        </div>
        <nav className="px-3 flex flex-col gap-0.5">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                pathname === href || pathname.startsWith(href + '/')
                  ? 'bg-raised text-ink'
                  : 'text-muted hover:text-ink hover:bg-raised/60'
              }`}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>

        <div className="mt-6 px-3 flex-1 overflow-y-auto">
          <p className="px-3 text-[11px] uppercase tracking-widest text-muted mb-2">Mes playlists</p>
          <div className="flex flex-col gap-0.5">
            {playlists.slice(0, 12).map((pl) => (
              <Link
                key={pl.id}
                href={`/playlist/${pl.id}`}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm truncate ${
                  pathname === `/playlist/${pl.id}` ? 'bg-raised text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                <ListMusic size={14} className="shrink-0" />
                <span className="truncate">{pl.name}</span>
              </Link>
            ))}
            {playlists.length === 0 && (
              <Link href="/upload" className="px-3 py-2 text-xs text-muted hover:text-ink">
                Importez des morceaux puis créez votre première playlist.
              </Link>
            )}
          </div>
        </div>

        <div className="p-3 border-t border-line flex flex-col gap-1">
          <Link href="/telegram" className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-muted hover:text-ink">
            <Send size={16} /> Telegram
            <span className={`ml-auto w-2 h-2 rounded-full ${self.telegram.linked ? 'bg-ok' : 'bg-muted/40'}`} />
          </Link>
          {self.role === 'admin' && (
            <Link href="/admin" className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-muted hover:text-ink">
              <ShieldCheck size={16} /> Administration
            </Link>
          )}
          <Link href="/settings" className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-muted hover:text-ink">
            <Settings size={16} /> Paramètres
          </Link>
          <div className="px-3 pt-2">
            <div className="flex justify-between text-[10px] text-muted mb-1">
              <span>Stockage</span>
              <span>{storagePct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-raised overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${storagePct}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }} />
            </div>
          </div>
        </div>
      </aside>

      {/* ===== Contenu ===== */}
      <div className="md:pl-60 pb-[136px] md:pb-[88px]">
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-base/85 backdrop-blur-md border-b border-line">
          <div className="flex items-center gap-3 px-4 md:px-8 py-3">
            <div className="md:hidden"><Logo size={24} withText={false} /></div>
            <Link
              href="/search"
              className="flex-1 md:max-w-md flex items-center gap-2 bg-raised border border-line rounded-full px-4 py-2 text-sm text-muted hover:border-accent/40 transition-colors"
            >
              <Search size={15} />
              Rechercher des morceaux, playlists, profils…
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/library?tab=favorites" className="btn btn-ghost btn-sm hidden md:inline-flex">
                <Heart size={15} /> Favoris
              </Link>
              <ThemeToggle compact />
              <PopMenu
                button={
                  <button className="rounded-full ring-2 ring-transparent hover:ring-accent/40 transition-all">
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
          </div>
        </header>

        <main className="px-4 md:px-8 py-6 max-w-6xl mx-auto">{children}</main>
      </div>

      {/* ===== Navigation mobile ===== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 h-14 bg-surface border-t border-line flex z-40">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] ${
              pathname === href || pathname.startsWith(href + '/') ? 'text-accent' : 'text-muted'
            }`}
          >
            <Icon size={19} />
            {label}
          </Link>
        ))}
      </nav>

      {/* ===== Lecteur ===== */}
      <PlayerBar />
      <NowPlaying />
      <QueuePanel />
    </div>
  );
}
