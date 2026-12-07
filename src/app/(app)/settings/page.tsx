'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, AlertTriangle, KeyRound, Send, Trash2, Sun, Moon, ImageIcon, Download, Smartphone, CheckCircle2 } from 'lucide-react';
import { apiPatch, apiPostForm, apiPost, apiDelete } from '@/lib/fetcher';
import { Spinner, Avatar, Modal } from '@/components/ui';
import { TelegramFlow } from '@/components/telegram/flow';
import { useSession } from '@/hooks/use-session';
import { canInstall, initInstallCapture, isStandalone, promptInstall, subscribeInstall } from '@/lib/pwa';
import { toast } from '@/stores/toast';
import { fmtBytes } from '@/lib/format';

export default function SettingsPage() {
  const { self, refresh } = useSession();
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [savingPw, setSavingPw] = useState(false);

  const [dark, setDark] = useState(true);
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);
  const setTheme = (next: boolean) => {
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('sonora-theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
  };

  // Installation de l'application (PWA)
  const [installed, setInstalled] = useState(false);
  const [installable, setInstallable] = useState(false);
  useEffect(() => {
    initInstallCapture();
    setInstalled(isStandalone());
    const unsub = subscribeInstall((ok) => setInstallable(ok));
    setInstallable(canInstall());
    return unsub;
  }, []);
  const installApp = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      setInstalled(true);
      setInstallable(false);
    }
  };

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (self) {
      setDisplayName(self.displayName);
      setBio(self.bio || '');
    }
  }, [self]);

  if (!self) return <Spinner className="mx-auto my-24" size={26} />;

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      await apiPatch('/api/auth/me', { displayName, bio });
      await refresh();
      toast('Profil mis à jour', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const uploadAvatar = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      await apiPostForm('/api/auth/avatar', fd);
      await refresh();
      toast('Photo de profil mise à jour', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const uploadCover = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      await apiPostForm(`/api/users/${self.username}/cover`, fd);
      await refresh();
      toast('Bannière mise à jour', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const removeCover = async () => {
    try {
      await apiDelete(`/api/users/${self.username}/cover`);
      await refresh();
      toast('Bannière supprimée', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const changePassword = async () => {
    if (pw.next !== pw.confirm) {
      toast('Les mots de passe ne correspondent pas.', 'error');
      return;
    }
    setSavingPw(true);
    try {
      await apiPost('/api/auth/password', { currentPassword: pw.current, newPassword: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      toast('Mot de passe modifié', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSavingPw(false);
    }
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await apiPost('/api/auth/delete', { password: deletePassword, confirmation: deleteConfirm });
      router.push('/');
      router.refresh();
    } catch (e: any) {
      toast(e.message, 'error');
      setDeleting(false);
    }
  };

  const storagePct = Math.min(100, Math.round((self.storage.usedBytes / Math.max(1, self.storage.limitBytes)) * 100));

  return (
    <div className="flex flex-col gap-8 max-w-2xl anim-fade-up">
      <h1 className="font-display font-extrabold text-2xl">Paramètres</h1>

      {/* Profil */}
      <section className="card p-5">
        <h2 className="font-display font-semibold mb-4">Profil</h2>
        <p className="text-xs uppercase tracking-widest text-muted mb-2">Bannière de profil</p>
        <div
          className="h-28 rounded-xl mb-3 bg-cover bg-center border border-line"
          style={{ backgroundImage: self.coverUrl ? `url(${self.coverUrl})` : 'linear-gradient(160deg, rgba(255,255,255,0.06), rgba(255,255,255,0.015))' }}
        />
        <div className="flex items-center gap-2 mb-5">
          <input ref={coverInputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
            onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])} />
          <button className="btn btn-ghost btn-sm" onClick={() => coverInputRef.current?.click()}>
            <ImageIcon size={14} /> {self.coverUrl ? 'Changer la bannière' : 'Ajouter une bannière'}
          </button>
          {self.coverUrl && (
            <button className="btn btn-ghost btn-sm text-danger" onClick={removeCover}>Retirer</button>
          )}
          <span className="text-xs text-muted">JPG/PNG/WEBP · 8 Mo max</span>
        </div>
        <p className="text-xs uppercase tracking-widest text-muted mb-2">Photo de profil</p>
        <div className="flex items-center gap-4 mb-4">
          <Avatar src={self.avatarUrl} name={self.displayName} size={64} />
          <div>
            <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
              onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
            <button className="btn btn-ghost btn-sm" onClick={() => avatarInputRef.current?.click()}>Changer la photo</button>
            <p className="text-xs text-muted mt-1">@{self.username} · JPG/PNG/WEBP · 5 Mo max</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div>
            <label className="text-sm font-medium mb-1 block">Nom affiché</label>
            <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Biographie</label>
            <textarea className="input min-h-[70px] resize-none" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500}
              placeholder="Quelques mots sur vos goûts musicaux…" />
          </div>
          <button className="btn btn-accent self-start" onClick={saveProfile} disabled={savingProfile}>
            {savingProfile ? <Spinner size={14} /> : <><Save size={14} /> Enregistrer</>}
          </button>
        </div>
      </section>

      {/* Compte & stockage */}
      <section className="card p-5">
        <h2 className="font-display font-semibold mb-4">Compte</h2>
        <div className="text-sm flex flex-col gap-2">
          <p><span className="text-muted">Email :</span> {self.email}</p>
          <p><span className="text-muted">Inscription :</span> {new Date(self.createdAt).toLocaleDateString('fr-FR')}</p>
          <div>
            <div className="flex justify-between text-xs text-muted mb-1">
              <span>Stockage utilisé</span>
              <span>{fmtBytes(self.storage.usedBytes)} / {fmtBytes(self.storage.limitBytes)} ({storagePct}%)</span>
            </div>
            <div className="h-2 rounded-full bg-raised overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${storagePct}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }} />
            </div>
          </div>
        </div>
      </section>

      {/* Apparence */}
      <section className="card p-5">
        <h2 className="font-display font-semibold mb-4 flex items-center gap-2">{dark ? <Moon size={17} /> : <Sun size={17} />} Apparence</h2>
        <p className="text-sm text-muted mb-3">Choisissez le thème de l'application.</p>
        <div className="flex flex-wrap gap-2">
          <button className={`btn btn-sm ${dark ? 'btn-ghost' : 'btn-accent'}`} onClick={() => setTheme(false)} aria-pressed={!dark}>
            <Sun size={15} /> Clair
          </button>
          <button className={`btn btn-sm ${dark ? 'btn-accent' : 'btn-ghost'}`} onClick={() => setTheme(true)} aria-pressed={dark}>
            <Moon size={15} /> Sombre
          </button>
        </div>
      </section>

      {/* Application (installation PWA) */}
      <section className="card p-5">
        <h2 className="font-display font-semibold mb-4 flex items-center gap-2"><Smartphone size={17} /> Application</h2>
        {installed ? (
          <p className="text-sm text-muted flex items-center gap-2">
            <CheckCircle2 size={16} className="text-accent" /> SONORA est installée sur cet appareil.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">
              Ajoutez SONORA à votre écran d'accueil pour l'ouvrir en un geste, plein écran, comme une vraie application.
            </p>
            {installable ? (
              <button className="btn btn-accent self-start" onClick={installApp}>
                <Download size={15} /> Installer l'application
              </button>
            ) : (
              <p className="text-xs text-muted">
                Installation manuelle : ouvrez le menu de votre navigateur, puis <strong>Ajouter à l'écran d'accueil</strong> (Android / Chrome) ou <strong>Sur l'écran d'accueil</strong> (iOS / Safari).
              </p>
            )}
          </div>
        )}
      </section>

      {/* Mot de passe */}
      <section className="card p-5">
        <h2 className="font-display font-semibold mb-4 flex items-center gap-2"><KeyRound size={17} /> Mot de passe</h2>
        <div className="flex flex-col gap-3">
          <input className="input" type="password" placeholder="Mot de passe actuel" value={pw.current}
            onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
          <div className="grid sm:grid-cols-2 gap-3">
            <input className="input" type="password" placeholder="Nouveau mot de passe (8 min.)" value={pw.next}
              onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
            <input className="input" type="password" placeholder="Confirmer" value={pw.confirm}
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" />
          </div>
          <button className="btn btn-accent self-start" onClick={changePassword} disabled={savingPw || !pw.current || !pw.next}>
            {savingPw ? <Spinner size={14} /> : 'Modifier le mot de passe'}
          </button>
        </div>
      </section>

      {/* Telegram */}
      <section className="card p-5">
        <h2 className="font-display font-semibold mb-4 flex items-center gap-2"><Send size={17} /> Telegram</h2>
        <TelegramFlow />
      </section>

      {/* Danger zone */}
      <section className="card p-5 border-danger/40">
        <h2 className="font-display font-semibold mb-2 flex items-center gap-2 text-danger"><AlertTriangle size={17} /> Zone de danger</h2>
        <p className="text-sm text-muted mb-3">
          La suppression de votre compte est définitive : bibliothèque, playlists, publications et fichiers seront effacés.
        </p>
        <button className="btn btn-danger" onClick={() => setDeleteOpen(true)}>
          <Trash2 size={15} /> Supprimer mon compte
        </button>
      </section>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Supprimer définitivement le compte">
        <div className="flex flex-col gap-4 text-sm">
          <p className="text-muted">Cette action est <strong className="text-danger">irréversible</strong>.</p>
          <input className="input" type="password" placeholder="Votre mot de passe" value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)} />
          <input className="input" placeholder="Tapez SUPPRIMER pour confirmer" value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)} />
          <button className="btn btn-danger" onClick={doDelete} disabled={deleting || deleteConfirm !== 'SUPPRIMER' || !deletePassword}>
            {deleting ? <Spinner size={14} /> : 'Supprimer mon compte'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
