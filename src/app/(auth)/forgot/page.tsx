'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { apiPost, ApiClientError } from '@/lib/fetcher';
import { Spinner } from '@/components/ui';

export default function ForgotPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await apiPost<{ message: string }>('/api/auth/forgot', { email });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Demande impossible.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="font-display font-bold text-2xl mb-1">Mot de passe oublié</h1>
      <p className="text-sm text-muted mb-6">
        Sans serveur SMTP configuré, l'administrateur peut réinitialiser votre mot de passe depuis le panneau d'administration.
      </p>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <input className="input" type="email" placeholder="Votre email" value={email}
          onChange={(e) => setEmail(e.target.value)} required autoFocus />
        {message && <p className="text-sm text-ok">{message}</p>}
        {error && <p className="text-sm text-danger">{error}</p>}
        <button className="btn btn-accent w-full !py-2.5" disabled={loading}>
          {loading ? <Spinner size={16} /> : 'Demander une réinitialisation'}
        </button>
      </form>
      <p className="mt-5 text-sm text-center">
        <Link href="/login" className="text-muted hover:text-ink">← Retour à la connexion</Link>
      </p>
    </div>
  );
}
