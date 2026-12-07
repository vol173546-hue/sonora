'use client';

import { useEffect, useRef, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Modal } from '@/components/ui';
import { useDialog } from '@/stores/dialog';

/** Affiche les dialogues de l'application (confirm / alert / prompt). Monté une fois dans le layout. */
export function DialogHost() {
  const { open, mode, title, message, confirmLabel, cancelLabel, danger, defaultValue, answer } = useDialog();
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && mode === 'prompt') {
      setValue(defaultValue);
      // Focus après le rendu du modal.
      setTimeout(() => inputRef.current?.select(), 30);
    }
  }, [open, mode, defaultValue]);

  const submit = () => answer(mode === 'prompt' ? value.trim() || null : true);

  return (
    <Modal open={open} onClose={() => answer(mode === 'confirm' ? false : mode === 'prompt' ? null : true)} title={title}>
      <div className="flex flex-col gap-4">
        {danger && (
          <div className="flex items-center gap-2.5 rounded-xl p-3 text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)' }}>
            <TriangleAlert size={17} className="shrink-0" />
            <span>Cette action est définitive.</span>
          </div>
        )}
        {message && <p className="text-sm text-muted whitespace-pre-line">{message}</p>}
        {mode === 'prompt' && (
          <input
            ref={inputRef}
            className="input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="Votre réponse…"
          />
        )}
        <div className="flex justify-end gap-2">
          {mode !== 'alert' && (
            <button className="btn btn-ghost" onClick={() => answer(mode === 'confirm' ? false : null)}>
              {cancelLabel}
            </button>
          )}
          <button className={`btn ${danger ? 'btn-danger' : 'btn-accent'}`} onClick={submit} autoFocus>
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
