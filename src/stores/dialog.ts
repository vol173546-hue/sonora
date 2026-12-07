'use client';

import { create } from 'zustand';

/**
 * Dialogues de l'application (confirm / alert / prompt) — remplace les
 * fenêtres natives du navigateur. Usage :
 *   if (await confirmDialog({ title: 'Supprimer ?', danger: true })) …
 *   await alertDialog('Fait.');
 *   const motif = await promptDialog({ title: 'Motif ?', defaultValue: '…' });
 */

export type DialogMode = 'confirm' | 'alert' | 'prompt';

interface DialogState {
  open: boolean;
  mode: DialogMode;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger: boolean;
  defaultValue: string;
  resolve: ((value: boolean | string | null) => void) | null;
  show: (opts: {
    mode: DialogMode;
    title: string;
    message?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    defaultValue?: string;
  }) => Promise<boolean | string | null>;
  answer: (value: boolean | string | null) => void;
}

export const useDialog = create<DialogState>((set, get) => ({
  open: false,
  mode: 'confirm',
  title: '',
  message: undefined,
  confirmLabel: 'Confirmer',
  cancelLabel: 'Annuler',
  danger: false,
  defaultValue: '',
  resolve: null,
  show: (opts) =>
    new Promise((resolve) => {
      // Un seul dialogue à la fois : le précédent est résolu « null ».
      get().resolve?.(null);
      set({
        open: true,
        mode: opts.mode,
        title: opts.title,
        message: opts.message,
        confirmLabel: opts.confirmLabel ?? (opts.mode === 'alert' ? 'OK' : 'Confirmer'),
        cancelLabel: opts.cancelLabel ?? 'Annuler',
        danger: opts.danger ?? false,
        defaultValue: opts.defaultValue ?? '',
        resolve,
      });
    }),
  answer: (value) => {
    get().resolve?.(value);
    set({ open: false, resolve: null });
  },
}));

export function confirmDialog(opts: { title: string; message?: string; confirmLabel?: string; danger?: boolean }) {
  return useDialog.getState().show({ mode: 'confirm', ...opts }) as Promise<boolean>;
}

export function alertDialog(message: string, title = '') {
  return useDialog.getState().show({ mode: 'alert', title: title || 'Information', message }) as Promise<boolean>;
}

export function promptDialog(opts: { title: string; message?: string; defaultValue?: string; confirmLabel?: string }) {
  return useDialog.getState().show({ mode: 'prompt', ...opts }) as Promise<string | null>;
}
