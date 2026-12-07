'use client';

import { FormEvent, Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiPost, ApiClientError } from '@/lib/fetcher';
import { Spinner } from '@/components/ui';

function ResetForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const token = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('token') || '' : '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      await apiPost('/api/auth/reset', { token, newPassword: password });
      setDone(true);
      setTimeout(() => router.push('/login'), 1800);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Réinitialisation impossible.');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <p className="text-sm text-ok text-center py-4">
        Mot de passe mis à jour. Redirection vers la connexion…
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <input className="input" type="password" placeholder="Nouveau mot de passe (8 min.)"
        value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoFocus />
      <input className="input" type="password" placeholder="Confirmer"
        value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      {error && <p className="text-sm text-danger">{error}</p>}
      <button className="btn btn-accent w-full !py-2.5" disabled={loading || !token}>
        {loading ? <Spinner size={16} /> : 'Définir le nouveau mot de passe'}
      </button>
      {!token && <p className="text-sm text-danger text-center">Lien invalide : jeton manquant.</p>}
    </form>
  );
}

export default function ResetPage() {
  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-1">Nouveau mot de passe</h1>
      <p className="text-sm text-muted mb-6">Choisissez un mot de passe robuste.</p>
      <Suspense fallback={<Spinner className="mx-auto" />}>
        <ResetForm />
      </Suspense>
      <p className="mt-5 text-sm text-center">
        <Link href="/login" className="text-muted hover:text-ink">← Retour à la connexion</Link>
      </p>
    </div>
  );
}
