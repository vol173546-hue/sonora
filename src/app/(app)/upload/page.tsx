'use client';

import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { UploadCloud, CheckCircle2, XCircle, Music, Send } from 'lucide-react';
import { TrackJSON } from '@/lib/types';
import { uploadWithProgress, apiPost } from '@/lib/fetcher';
import { Spinner } from '@/components/ui';
import { toast } from '@/stores/toast';
import { fmtBytes } from '@/lib/format';

interface ItemState {
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error' | 'duplicate';
  message?: string;
  track?: TrackJSON & { file?: string };
}

const ACCEPT = '.mp3,.flac,.wav,.ogg,.oga,.opus,.m4a,.aac,audio/*';

export default function UploadPage() {
  const [items, setItems] = useState<ItemState[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.size > 0);
    setItems((prev) => [...prev, ...list.map((file) => ({ file, progress: 0, status: 'pending' as const }))]);
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    addFiles(e.dataTransfer.files);
  };

  const startUpload = async () => {
    setBusy(true);
    const pending = items.filter((i) => i.status === 'pending');
    // envoi par lots de 5 fichiers
    for (let i = 0; i < pending.length; i += 5) {
      const batch = pending.slice(i, i + 5);
      const form = new FormData();
      batch.forEach((item) => form.append('files', item.file));
      const ids = batch.map((b) => b.file.name + b.file.size);
      setItems((prev) => prev.map((it) => (batch.some((b) => b.file === it.file) ? { ...it, status: 'uploading' } : it)));
      try {
        const res = await uploadWithProgress<{ imported: TrackJSON[]; errors: { file: string; message: string; code: string }[] }>(
          '/api/tracks/upload',
          form,
          (pct) => {
            setItems((prev) => prev.map((it) => (batch.some((b) => b.file === it.file) ? { ...it, progress: pct } : it)));
          }
        );
        setItems((prev) =>
          prev.map((it) => {
            if (!batch.some((b) => b.file === it.file)) return it;
            const imported = res.imported.find((t: any) => t.file === it.file.name);
            if (imported) return { ...it, status: 'done', progress: 100, track: imported };
            const err = res.errors.find((e) => e.file === it.file.name);
            return { ...it, status: err?.code === 'duplicate' ? 'duplicate' : 'error', progress: 100, message: err?.message };
          })
        );
      } catch (e: any) {
        setItems((prev) => prev.map((it) => (batch.some((b) => b.file === it.file) ? { ...it, status: 'error', message: e.message } : it)));
      }
    }
    setBusy(false);
    // Les listes (bibliothèque, accueil) se rafraîchissent d'elles-mêmes
    // (useAutoRefresh) ; aucun événement playlist n'a lieu d'être ici.
  };

  const doneCount = items.filter((i) => i.status === 'done').length;

  return (
    <div className="flex flex-col gap-6 anim-fade-up max-w-3xl">
      <div>
        <h1 className="font-display font-extrabold text-2xl">Importer des morceaux</h1>
        <p className="text-sm text-muted mt-1">
          MP3, FLAC, WAV, OGG, M4A, AAC — les métadonnées et pochettes intégrées sont extraites automatiquement.
        </p>
      </div>

      <div
        className={`card border-2 border-dashed p-10 text-center transition-colors cursor-pointer ${dragOver ? 'border-accent bg-raised/60' : 'border-line hover:border-accent/50'}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        role="button"
        aria-label="Zone de dépôt"
      >
        <UploadCloud size={40} className="mx-auto text-muted mb-3" />
        <p className="font-medium">Glissez-déposez vos fichiers audio ici</p>
        <p className="text-sm text-muted mt-1">ou cliquez pour sélectionner plusieurs fichiers</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }}
        />
      </div>

      {items.length > 0 && (
        <div className="card divide-y divide-line overflow-hidden">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <div className="shrink-0">
                {item.status === 'done' ? (
                  <CheckCircle2 size={20} className="text-ok" />
                ) : item.status === 'error' ? (
                  <XCircle size={20} className="text-danger" />
                ) : item.status === 'duplicate' ? (
                  <XCircle size={20} className="text-muted" />
                ) : (
                  <Music size={20} className="text-muted" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{item.file.name}</p>
                <p className="text-xs text-muted">
                  {fmtBytes(item.file.size)}
                  {item.status === 'uploading' && ` · envoi ${item.progress}%`}
                  {item.status === 'done' && item.track && ` · ${item.track.artist}`}
                  {item.status === 'duplicate' && ' · doublon ignoré'}
                  {item.status === 'error' && ` · ${item.message || 'erreur'}`}
                </p>
                {item.status === 'uploading' && (
                  <div className="h-1 rounded-full bg-raised mt-1.5 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${item.progress}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }} />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-accent" onClick={startUpload} disabled={busy || items.every((i) => i.status !== 'pending')}>
          {busy ? <Spinner size={15} /> : <UploadCloud size={16} />}
          Importer {items.filter((i) => i.status === 'pending').length || ''} fichier{items.filter((i) => i.status === 'pending').length > 1 ? 's' : ''}
        </button>
        {doneCount > 0 && (
          <Link href="/library" className="btn btn-ghost">Voir ma bibliothèque ({doneCount})</Link>
        )}
      </div>

      <div className="card p-4 flex items-start gap-3">
        <Send size={18} className="text-muted mt-0.5 shrink-0" />
        <p className="text-sm text-muted">
          Vous utilisez un bot Telegram ? Transférez vos fichiers audio au bot SONORA :{' '}
          <Link href="/telegram" className="gradient-text font-semibold">connecter Telegram</Link>.
          <br />
          Importez uniquement des fichiers que vous possédez ou êtes autorisé à utiliser.
        </p>
      </div>
    </div>
  );
}

