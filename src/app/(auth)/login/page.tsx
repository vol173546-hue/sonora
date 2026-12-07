'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiPost, ApiClientError } from '@/lib/fetcher';
import { Spinner } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiPost('/api/auth/login', { identifier, password });
      const next = new URLSearchParams(window.location.search).get('next') || '/home';
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Connexion impossible.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-1">Bon retour</h1>
      <p className="text-sm text-muted mb-6">Connectez-vous pour retrouver votre bibliothèque.</p>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label className="text-sm font-medium mb-1.5 block">Nom d'utilisateur ou email</label>
          <input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoFocus autoComplete="username" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1.5 block">Mot de passe</label>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <button className="btn btn-accent w-full !py-2.5" disabled={loading}>
          {loading ? <Spinner size={16} /> : 'Se connecter'}
        </button>
      </form>
      <div className="flex justify-between mt-5 text-sm">
        <Link href="/forgot" className="text-muted hover:text-ink">Mot de passe oublié ?</Link>
        <Link href="/register" className="gradient-text font-semibold">Créer un compte</Link>
      </div>
    </div>
  );
}
