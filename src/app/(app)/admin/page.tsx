'use client';

import { useEffect, useState } from 'react';
import {
  Users, Music, HardDrive, ListMusic, Flag, ScrollText, Settings as SettingsIcon,
  Search, ShieldCheck, ShieldOff, KeyRound, Trash2, CheckCircle2, XCircle,
} from 'lucide-react';
import { apiGet, apiPatch, apiDelete, apiPost } from '@/lib/fetcher';
import { Spinner, Avatar, EmptyState } from '@/components/ui';
import { fmtBytes, fmtNumber, timeAgo, fmtDate } from '@/lib/format';
import { toast } from '@/stores/toast';

interface Stats {
  users: number; suspendedUsers: number; tracks: number; tracksLast7d: number;
  storageBytes: number; playlists: number; publicPlaylists: number; posts: number;
  hiddenPosts: number; comments: number; openReports: number; telegramLinked: number;
  errorsLast7d: number;
  topTracks: { id: string; title: string; artist: string; play_count: number; username: string }[];
}
interface AdminUser {
  id: string; username: string; email: string; displayName: string; role: string;
  suspended: boolean; telegramUsername: string | null; createdAt: number;
  tracksCount: number; storageBytes: number; playlistsCount: number;
}
interface Report {
  id: string; reason: string; details: string; status: string; createdAt: number; reporter: string;
  target: { kind: string; postId?: string; commentId?: string; trackId?: string; postContent?: string; postType?: string; commentContent?: string; trackTitle?: string; trackArtist?: string };
}
interface LogItem { id: number; level: string; message: string; createdAt: number }

const TABS = [
  { id: 'overview', label: "Vue d'ensemble", icon: HardDrive },
  { id: 'users', label: 'Utilisateurs', icon: Users },
  { id: 'reports', label: 'Modération', icon: Flag },
  { id: 'settings', label: 'Paramètres', icon: SettingsIcon },
  { id: 'logs', label: 'Journaux', icon: ScrollText },
];

export default function AdminPage() {
  const [tab, setTab] = useState('overview');
  return (
    <div className="flex flex-col gap-6 anim-fade-up">
      <header>
        <h1 className="font-display font-extrabold text-2xl flex items-center gap-2">
          <ShieldCheck size={24} className="text-accent" /> Administration
        </h1>
        <p className="text-sm text-muted mt-1">Réservé aux administrateurs.</p>
      </header>
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {TABS.map((t) => (
          <button key={t.id} className={`chip ${tab === t.id ? 'chip-active' : ''}`} onClick={() => setTab(t.id)}>
            <t.icon size={13} /> {t.label}
          </button>
        ))}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'users' && <UsersTab />}
      {tab === 'reports' && <ReportsTab />}
      {tab === 'settings' && <SettingsTab />}
      {tab === 'logs' && <LogsTab />}
    </div>
  );
}

function Overview() {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => { apiGet<Stats>('/api/admin/stats').then(setStats).catch(() => {}); }, []);
  if (!stats) return <Spinner className="mx-auto my-16" />;

  const cards = [
    { label: 'Utilisateurs', value: fmtNumber(stats.users), sub: `${stats.suspendedUsers} suspendu(s)` },
    { label: 'Morceaux', value: fmtNumber(stats.tracks), sub: `+${stats.tracksLast7d} cette semaine` },
    { label: 'Stockage', value: fmtBytes(stats.storageBytes), sub: `${stats.telegramLinked} comptes Telegram liés` },
    { label: 'Playlists', value: fmtNumber(stats.playlists), sub: `${stats.publicPlaylists} publiques` },
    { label: 'Publications', value: fmtNumber(stats.posts), sub: `${stats.hiddenPosts} masquée(s)` },
    { label: 'Signalements', value: fmtNumber(stats.openReports), sub: 'en attente' },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="card p-4">
            <p className="text-xs text-muted">{c.label}</p>
            <p className="font-display font-bold text-2xl mt-1">{c.value}</p>
            <p className="text-xs text-muted mt-0.5">{c.sub}</p>
          </div>
        ))}
      </div>
      {stats.topTracks.length > 0 && (
        <div className="card p-4">
          <h3 className="font-display font-semibold text-sm mb-3">Morceaux les plus écoutés</h3>
          <div className="flex flex-col divide-y divide-line">
            {stats.topTracks.map((t, i) => (
              <div key={t.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-5 text-muted font-display font-bold">{i + 1}</span>
                <span className="flex-1 truncate">{t.title} — {t.artist}</span>
                <span className="text-muted text-xs">@{t.username}</span>
                <span className="text-xs text-muted w-16 text-right">{t.play_count} écoutes</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {stats.errorsLast7d > 0 && (
        <p className="text-sm text-danger">⚠ {stats.errorsLast7d} erreurs techniques cette semaine — consultez les journaux.</p>
      )}
    </div>
  );
}

function UsersTab() {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = (query = q) => {
    apiGet<{ items: AdminUser[] }>(`/api/admin/users?q=${encodeURIComponent(query)}`).then((d) => setUsers(d.items)).catch(() => setUsers([]));
  };
  useEffect(() => { load(''); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (userId: string, action: string, extra?: any) => {
    setBusy(userId + action);
    try {
      await apiPatch('/api/admin/users', { userId, action, ...extra });
      toast('Effectué', 'success');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const resetPassword = async (userId: string, username: string) => {
    if (!confirm(`Réinitialiser le mot de passe de @${username} ?`)) return;
    try {
      const res = await apiPost<{ tempPassword: string }>('/api/admin/users/reset-password', { userId });
      alert(`Nouveau mot de passe temporaire pour @${username} :\n\n${res.tempPassword}\n\nCommuniquez-le à l'utilisateur (il pourra le changer dans ses paramètres).`);
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const removeUser = async (userId: string, username: string) => {
    if (!confirm(`SUPPRIMER DÉFINITIVEMENT le compte @${username} et tous ses fichiers ?`)) return;
    try {
      await apiDelete('/api/admin/users', { userId });
      toast('Compte supprimé', 'success');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input !pl-10" placeholder="Rechercher un utilisateur (nom, email)…"
          value={q} onChange={(e) => { setQ(e.target.value); load(e.target.value); }} />
      </div>
      {users === null ? <Spinner className="mx-auto my-10" /> : users.length === 0 ? (
        <EmptyState title="Aucun utilisateur trouvé" />
      ) : (
        <div className="card divide-y divide-line overflow-hidden">
          {users.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Avatar src={null} name={u.displayName || u.username} size={38} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate flex items-center gap-2">
                  {u.displayName || u.username}
                  {u.role === 'admin' && <span className="chip chip-active !text-[10px] !py-0 !cursor-default">admin</span>}
                  {u.suspended && <span className="chip !text-[10px] !py-0 !cursor-default text-danger border-danger/40">suspendu</span>}
                </p>
                <p className="text-xs text-muted truncate">
                  @{u.username} · {u.email} · {u.tracksCount} morceaux · {fmtBytes(u.storageBytes)}
                  {u.telegramUsername ? ` · TG @${u.telegramUsername}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {busy === u.id + 'x' && <Spinner size={14} />}
                <button className="btn btn-ghost btn-sm" disabled={u.suspended} onClick={() => act(u.id, 'suspend')}>
                  <ShieldOff size={13} /> Suspendre
                </button>
                <button className="btn btn-ghost btn-sm" disabled={!u.suspended} onClick={() => act(u.id, 'unsuspend')}>
                  <ShieldCheck size={13} /> Réactiver
                </button>
                <button className="btn btn-ghost btn-sm" disabled={u.role === 'admin'} onClick={() => act(u.id, 'promote')}>
                  Admin
                </button>
                <button className="btn btn-ghost btn-sm" disabled={u.role !== 'admin'} onClick={() => act(u.id, 'demote')}>
                  Retirer admin
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => resetPassword(u.id, u.username)}>
                  <KeyRound size={13} /> Réinit.
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => removeUser(u.id, u.username)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportsTab() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const load = () => apiGet<{ items: Report[] }>('/api/admin/reports?status=open').then((d) => setReports(d.items)).catch(() => setReports([]));
  useEffect(() => { load(); }, []);

  const act = async (reportId: string, action: string) => {
    try {
      await apiPatch('/api/admin/reports', { reportId, action });
      toast(action === 'hide_target' ? 'Contenu masqué et signalement clôturé' : 'Signalement traité', 'success');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  if (reports === null) return <Spinner className="mx-auto my-10" />;
  if (reports.length === 0) return <EmptyState icon={<CheckCircle2 size={32} />} title="Aucun signalement en attente" />;

  return (
    <div className="card divide-y divide-line overflow-hidden">
      {reports.map((r) => (
        <div key={r.id} className="px-4 py-3 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm">
            <XCircle size={15} className="text-danger" />
            <strong>{r.reason}</strong>
            <span className="text-muted text-xs">par @{r.reporter} · {timeAgo(r.createdAt)}</span>
          </div>
          <div className="text-sm text-muted bg-raised rounded-xl px-3 py-2">
            {r.target.kind === 'post' && <>Publication « {r.target.postContent?.slice(0, 120) || r.target.postType} »</>}
            {r.target.kind === 'comment' && <>Commentaire : « {r.target.commentContent?.slice(0, 120)} »</>}
            {r.target.kind === 'track' && <>Morceau « {r.target.trackTitle} — {r.target.trackArtist} »</>}
          </div>
          <div className="flex gap-2">
            <button className="btn btn-danger btn-sm" onClick={() => act(r.id, 'hide_target')}>Masquer le contenu</button>
            <button className="btn btn-ghost btn-sm" onClick={() => act(r.id, 'resolve')}><CheckCircle2 size={13} /> Résolu</button>
            <button className="btn btn-ghost btn-sm" onClick={() => act(r.id, 'dismiss')}>Rejeter</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function SettingsTab() {
  const [s, setS] = useState<{ maxUploadMb: number; defaultStorageGb: number; registrationOpen: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { apiGet<typeof s>('/api/admin/settings').then(setS).catch(() => {}); }, []);
  if (!s) return <Spinner className="mx-auto my-10" />;

  const save = async () => {
    setSaving(true);
    try {
      await apiPatch('/api/admin/settings', s);
      toast('Paramètres enregistrés', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card p-5 max-w-md flex flex-col gap-4">
      <div>
        <label className="text-sm font-medium mb-1 block">Taille maximale d'import (Mo)</label>
        <input className="input" type="number" min={1} max={2048} value={s.maxUploadMb}
          onChange={(e) => setS({ ...s, maxUploadMb: Number(e.target.value) })} />
        <p className="text-xs text-muted mt-1">S'applique aux imports manuels et via Telegram.</p>
      </div>
      <div>
        <label className="text-sm font-medium mb-1 block">Stockage par défaut par utilisateur (Go)</label>
        <input className="input" type="number" min={0.1} step={0.5} value={s.defaultStorageGb}
          onChange={(e) => setS({ ...s, defaultStorageGb: Number(e.target.value) })} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={s.registrationOpen} onChange={(e) => setS({ ...s, registrationOpen: e.target.checked })} />
        Autoriser les nouvelles inscriptions
      </label>
      <button className="btn btn-accent self-start" onClick={save} disabled={saving}>
        {saving ? <Spinner size={14} /> : 'Enregistrer'}
      </button>
    </div>
  );
}

function LogsTab() {
  const [logs, setLogs] = useState<LogItem[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);

  const load = (pg: number) => {
    apiGet<{ items: LogItem[]; hasMore: boolean }>(`/api/admin/logs?page=${pg}&limit=50`).then((d) => {
      setLogs((prev) => (pg === 1 ? d.items : [...(prev || []), ...d.items]));
      setHasMore(d.hasMore);
      setPage(pg);
    }).catch(() => setLogs([]));
  };
  useEffect(() => { load(1); }, []);

  if (logs === null) return <Spinner className="mx-auto my-10" />;
  if (logs.length === 0) return <EmptyState title="Aucun événement journalisé" hint="Les erreurs techniques apparaissent ici." />;

  return (
    <div className="flex flex-col gap-3">
      <div className="card divide-y divide-line overflow-hidden font-mono text-xs">
        {logs.map((l) => (
          <div key={l.id} className="px-4 py-2 flex gap-3">
            <span className={l.level === 'error' ? 'text-danger' : l.level === 'warn' ? 'text-yellow-500' : 'text-muted'}>{l.level}</span>
            <span className="text-muted shrink-0">{new Date(l.createdAt).toLocaleString('fr-FR')}</span>
            <span className="break-all">{l.message.slice(0, 300)}</span>
          </div>
        ))}
      </div>
      {hasMore && <button className="btn btn-ghost mx-auto" onClick={() => load(page + 1)}>Charger plus</button>}
    </div>
  );
}
