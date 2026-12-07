'use client';

import { useEffect, useState } from 'react';
import {
  Users, Music, HardDrive, ListMusic, Flag, ScrollText, Settings as SettingsIcon,
  Search, ShieldCheck, ShieldOff, KeyRound, Trash2, CheckCircle2, XCircle,
} from 'lucide-react';
import { apiGet, apiPatch, apiDelete, apiPost } from '@/lib/fetcher';
import { Spinner, Avatar, EmptyState } from '@/components/ui';
import { useSession } from '@/hooks/use-session';
import { fmtBytes, fmtNumber, timeAgo, fmtDate } from '@/lib/format';
import { toast } from '@/stores/toast';
import { confirmDialog, alertDialog } from '@/stores/dialog';

interface Stats {
  users: number; suspendedUsers: number; usersLast7d: number; activeSessions: number;
  tracks: number; tracksLast7d: number; tracksPrev7d: number;
  storageBytes: number; playlists: number; publicPlaylists: number; posts: number;
  postsLast7d: number; hiddenPosts: number; comments: number; commentsLast7d: number;
  playsLast7d: number; playsPrev7d: number;
  openReports: number; telegramLinked: number;
  errorsLast7d: number;
  topTracks: { id: string; title: string; artist: string; play_count: number; username: string }[];
  uploadsPerDay: { day: string; count: number }[];
  playsPerDay: { day: string; count: number }[];
  storageByUser: { username: string; display_name: string; bytes: number; tracks: number }[];
  recentUsers: { username: string; display_name: string; created_at: number }[];
  recentErrors: { level: string; message: string; created_at: number }[];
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
  const self = useSession((s) => s.self);
  if (self && self.role !== 'admin') {
    return <EmptyState icon={<ShieldOff size={36} />} title="Accès réservé aux administrateurs" />;
  }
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
    { label: 'Utilisateurs', value: fmtNumber(stats.users), sub: `+${stats.usersLast7d} cette semaine · ${stats.suspendedUsers} suspendu(s)` },
    { label: 'Morceaux', value: fmtNumber(stats.tracks), sub: `+${stats.tracksLast7d} cette semaine` },
    { label: 'Stockage', value: fmtBytes(stats.storageBytes), sub: `${stats.telegramLinked} comptes Telegram liés` },
    { label: 'Playlists', value: fmtNumber(stats.playlists), sub: `${stats.publicPlaylists} publiques` },
    { label: 'Publications', value: fmtNumber(stats.posts), sub: `+${stats.postsLast7d} cette semaine · ${stats.hiddenPosts} masquée(s)` },
    { label: 'Sessions actives', value: fmtNumber(stats.activeSessions), sub: `${stats.openReports} signalement(s) en attente` },
  ];

  const delta = (a: number, b: number): { pct: number | null; up: boolean } => {
    if (b === 0) return { pct: a > 0 ? 100 : null, up: a >= b };
    const pct = Math.round(((a - b) / b) * 100);
    return { pct, up: pct >= 0 };
  };
  const playsDelta = delta(stats.playsLast7d, stats.playsPrev7d);
  const uploadsDelta = delta(stats.tracksLast7d, stats.tracksPrev7d);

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

      {/* Comparaisons 7 jours vs 7 jours précédents */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-xs text-muted">Écoutes — 7 derniers jours</p>
          <p className="font-display font-bold text-2xl mt-1">{fmtNumber(stats.playsLast7d)}</p>
          <p className={`text-xs mt-0.5 ${playsDelta.up ? 'text-ok' : 'text-danger'}`}>
            {playsDelta.pct === null ? 'Aucune écoute la semaine précédente' : `${playsDelta.up ? '▲' : '▼'} ${Math.abs(playsDelta.pct)} % vs 7 jours précédents (${fmtNumber(stats.playsPrev7d)})`}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Importations — 7 derniers jours</p>
          <p className="font-display font-bold text-2xl mt-1">{fmtNumber(stats.tracksLast7d)}</p>
          <p className={`text-xs mt-0.5 ${uploadsDelta.up ? 'text-ok' : 'text-danger'}`}>
            {uploadsDelta.pct === null ? 'Aucun import la semaine précédente' : `${uploadsDelta.up ? '▲' : '▼'} ${Math.abs(uploadsDelta.pct)} % vs 7 jours précédents (${fmtNumber(stats.tracksPrev7d)})`}
          </p>
        </div>
      </div>

      {/* Activité des 14 derniers jours */}
      <DailyChart title="Activité des 14 derniers jours" uploads={stats.uploadsPerDay} plays={stats.playsPerDay} />

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Stockage par utilisateur */}
        {stats.storageByUser.length > 0 && (
          <div className="card p-4">
            <h3 className="font-display font-semibold text-sm mb-3">Stockage par utilisateur</h3>
            <div className="flex flex-col gap-2.5">
              {stats.storageByUser.map((u) => {
                const max = Math.max(...stats.storageByUser.map((x) => x.bytes), 1);
                return (
                  <div key={u.username} className="text-sm">
                    <div className="flex justify-between mb-1">
                      <span className="truncate">@{u.username} <span className="text-muted">· {u.tracks} morceau(x)</span></span>
                      <span className="text-muted text-xs">{fmtBytes(u.bytes)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-raised overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(2, (u.bytes / max) * 100)}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Derniers comptes créés */}
        {stats.recentUsers.length > 0 && (
          <div className="card p-4">
            <h3 className="font-display font-semibold text-sm mb-3">Derniers comptes créés</h3>
            <div className="flex flex-col divide-y divide-line">
              {stats.recentUsers.map((u) => (
                <div key={u.username} className="flex items-center gap-3 py-2 text-sm">
                  <Avatar src={`/api/users/${u.username}/avatar`} name={u.display_name || u.username} size={26} />
                  <span className="flex-1 truncate">{u.display_name || u.username} <span className="text-muted">@{u.username}</span></span>
                  <span className="text-xs text-muted">{fmtDate(u.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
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

      {/* Derniers incidents techniques */}
      {stats.recentErrors.length > 0 && (
        <div className="card p-4">
          <h3 className="font-display font-semibold text-sm mb-3">Derniers incidents</h3>
          <div className="flex flex-col divide-y divide-line text-sm">
            {stats.recentErrors.map((e, i) => (
              <div key={i} className="flex items-start gap-2 py-2">
                <span className={`text-xs font-semibold shrink-0 ${e.level === 'error' ? 'text-danger' : 'text-muted'}`}>
                  {e.level === 'error' ? 'ERREUR' : 'alerte'}
                </span>
                <span className="flex-1 text-muted break-all line-clamp-2">{e.message}</span>
                <span className="text-xs text-muted shrink-0">{timeAgo(e.created_at)}</span>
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

/** Graphique en barres (CSS pur) : importations et écoutes par jour. */
function DailyChart({ title, uploads, plays }: { title: string; uploads: { day: string; count: number }[]; plays: { day: string; count: number }[] }) {
  const max = Math.max(1, ...uploads.map((d) => d.count), ...plays.map((d) => d.count));
  const [show, setShow] = useState<'uploads' | 'plays'>('plays');
  const series = show === 'plays' ? plays : uploads;
  const label = show === 'plays' ? 'Écoutes' : 'Importations';
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
        <h3 className="font-display font-semibold text-sm">{title}</h3>
        <div className="flex rounded-full border border-line overflow-hidden text-xs">
          <button className={`px-3 py-1 ${show === 'plays' ? 'bg-raised' : 'text-muted'}`} onClick={() => setShow('plays')}>Écoutes</button>
          <button className={`px-3 py-1 ${show === 'uploads' ? 'bg-raised' : 'text-muted'}`} onClick={() => setShow('uploads')}>Importations</button>
        </div>
      </div>
      <div className="flex items-end gap-1 h-32">
        {series.map((d) => (
          <div key={d.day} className="flex-1 flex flex-col items-center gap-1 group" title={`${d.day} : ${d.count}`}>
            <span className="text-[10px] text-muted opacity-0 group-hover:opacity-100 transition-opacity">{d.count}</span>
            <div
              className="w-full rounded-t-md transition-all"
              style={{
                height: `${Math.max(3, (d.count / max) * 100)}%`,
                background: show === 'plays'
                  ? 'linear-gradient(180deg, var(--accent), var(--accent-2))'
                  : 'color-mix(in srgb, var(--accent) 45%, transparent)',
              }}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted mt-2">
        <span>{series[0]?.day.slice(5)}</span>
        <span>{label} — max {max}/jour</span>
        <span>{series[series.length - 1]?.day.slice(5)}</span>
      </div>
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
    if (!(await confirmDialog({ title: 'Réinitialiser le mot de passe', message: `Réinitialiser le mot de passe de @${username} ?` }))) return;
    try {
      const res = await apiPost<{ tempPassword: string }>('/api/admin/users/reset-password', { userId });
      alertDialog(`Nouveau mot de passe temporaire pour @${username} :\n\n${res.tempPassword}\n\nCommuniquez-le à l'utilisateur (il pourra le changer dans ses paramètres).`, 'Mot de passe réinitialisé');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const removeUser = async (userId: string, username: string) => {
    if (!(await confirmDialog({ title: 'Supprimer le compte', message: `SUPPRIMER DÉFINITIVEMENT le compte @${username} et tous ses fichiers ?`, danger: true, confirmLabel: 'Supprimer' }))) return;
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
          <div className="flex flex-wrap gap-2">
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
