'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiPost, ApiClientError } from '@/lib/fetcher';
import { Spinner } from '@/components/ui';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      await apiPost('/api/auth/register', { username: form.username, email: form.email, password: form.password });
      router.push('/home');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Inscription impossible.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-1">Créer un compte</h1>
      <p className="text-sm text-muted mb-6">Votre bibliothèque musicale personnelle vous attend.</p>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label className="text-sm font-medium mb-1.5 block">Nom d'utilisateur</label>
          <input className="input" value={form.username} onChange={set('username')} required autoFocus
            pattern="[A-Za-z0-9_]{3,24}" title="3 à 24 caractères : lettres, chiffres, _" placeholder="ex : mélomane_42" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">Email</label>
          <input className="input" type="email" value={form.email} onChange={set('email')} required autoComplete="email" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">Mot de passe</label>
          <input className="input" type="password" value={form.password} onChange={set('password')} required minLength={8}
            autoComplete="new-password" placeholder="8 caractères minimum" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">Confirmer le mot de passe</label>
          <input className="input" type="password" value={form.confirm} onChange={set('confirm')} required autoComplete="new-password" />
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <p className="text-xs text-muted text-center">
          En créant un compte, vous acceptez les{' '}
          <Link href="/legal/terms" className="underline hover:text-ink" target="_blank">conditions générales d'utilisation</Link>{' '}
          et vous confirmez n'importer que des fichiers dont vous détenez les droits.
        </p>
        <button className="btn btn-accent w-full !py-2.5" disabled={loading}>
          {loading ? <Spinner size={16} /> : 'Créer mon compte'}
        </button>
      </form>
      <p className="mt-5 text-sm text-center">
        Déjà inscrit ?{' '}
        <Link href="/login" className="gradient-text font-semibold">Se connecter</Link>
      </p>
    </div>
  );
}
