'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Music, X, Loader2, Moon, Sun } from 'lucide-react';
import { hashHue, initials } from '@/lib/format';
import { useToast } from '@/stores/toast';

/* ===== Logo ===== */
export function Logo({ size = 28, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
        <defs>
          <linearGradient id="sonora-g" x1="0" y1="0" x2="48" y2="48">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="22" stroke="url(#sonora-g)" strokeWidth="2.5" />
        <path d="M19 31V17l10-3v14" stroke="url(#sonora-g)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="16.5" cy="31" r="3" fill="url(#sonora-g)" />
        <circle cx="26.5" cy="28" r="3" fill="url(#sonora-g)" />
        <rect x="32" y="20" width="2.6" height="8" rx="1.3" fill="url(#sonora-g)" />
        <rect x="36.5" y="17" width="2.6" height="14" rx="1.3" fill="url(#sonora-g)" opacity="0.7" />
      </svg>
      {withText && (
        <span className="font-display font-bold tracking-wide text-lg" style={{ letterSpacing: '0.12em' }}>
          SONORA
        </span>
      )}
    </span>
  );
}

/* ===== Pochette avec repli dégradé ===== */
export function Cover({
  src,
  seed,
  alt = '',
  className = '',
  rounded = 'rounded-xl',
  iconSize = 28,
}: {
  src: string | null | undefined;
  seed: string;
  alt?: string;
  className?: string;
  rounded?: string;
  iconSize?: number;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const hue = hashHue(seed);

  if (!src || failed) {
    return (
      <div
        className={`${className} ${rounded} flex items-center justify-center overflow-hidden`}
        style={{
          background: `linear-gradient(135deg, hsl(${hue} 60% 30%), hsl(${(hue + 60) % 360} 65% 22%))`,
        }}
        aria-label={alt}
      >
        <Music size={iconSize} className="text-white/60" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={`${className} ${rounded} object-cover`}
      onError={() => setFailed(true)}
      draggable={false}
      loading="lazy"
    />
  );
}

/* ===== Avatar ===== */
export function Avatar({
  src,
  name,
  size = 36,
  className = '',
}: {
  src: string | null | undefined;
  name: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const hue = hashHue(name);
  const style: React.CSSProperties = { width: size, height: size, fontSize: size * 0.38 };

  if (!src || failed) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0 ${className}`}
        style={{ ...style, background: `linear-gradient(135deg, hsl(${hue} 55% 45%), hsl(${(hue + 40) % 360} 60% 35%))` }}
      >
        {initials(name)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      className={`inline-flex rounded-full object-cover shrink-0 ${className}`}
      style={style}
      onError={() => setFailed(true)}
      draggable={false}
    />
  );
}

/* ===== Modal ===== */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 anim-fade" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative card w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[85vh] overflow-y-auto p-5 anim-fade-up`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-semibold text-lg">{title}</h3>
          <button className="p-1.5 rounded-full hover:bg-raised text-muted" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ===== Divers ===== */
export const Spinner = ({ size = 20, className = '' }: { size?: number; className?: string }) => (
  <Loader2 size={size} className={`animate-spin text-muted ${className}`} />
);

export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 gap-3">
      {icon && <div className="text-muted opacity-70">{icon}</div>}
      <p className="font-display font-semibold text-lg">{title}</p>
      {hint && <p className="text-sm text-muted max-w-sm">{hint}</p>}
      {action}
    </div>
  );
}

export function Equalizer({ paused = false }: { paused?: boolean }) {
  return (
    <span className={`eq ${paused ? 'paused' : ''}`} aria-hidden>
      <span /><span /><span />
    </span>
  );
}

/* ===== Sélecteur de thème ===== */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [dark, setDark] = useState(true);
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('sonora-theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
  };
  return (
    <button onClick={toggle} className={`btn btn-ghost btn-sm ${compact ? '!p-2' : ''}`} aria-label="Changer de thème">
      {dark ? <Sun size={16} /> : <Moon size={16} />}
      {!compact && <span>{dark ? 'Clair' : 'Sombre'}</span>}
    </button>
  );
}

/* ===== Toasts ===== */
export function ToastContainer() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="fixed z-[100] bottom-24 md:bottom-24 left-1/2 -translate-x-1/2 flex flex-col gap-2 w-[min(92vw,380px)] pointer-events-none">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={`pointer-events-auto card px-4 py-3 text-sm text-left anim-fade-up shadow-xl ${
            t.type === 'error' ? 'border-danger/50 text-danger' : t.type === 'success' ? 'border-ok/50' : ''
          }`}
        >
          {t.message}
        </button>
      ))}
    </div>
  );
}

/* ===== Menu contextuel (clic pour ouvrir, fermeture au clic extérieur) ===== */
export function PopMenu({
  button,
  children,
  align = 'right',
}: {
  button: ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  /* Positionne le menu au point d'ancrage du bouton, toujours dans l'écran. */
  useEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const place = () => {
      const rect = ref.current?.getBoundingClientRect();
      const menu = menuRef.current;
      if (!rect || !menu) return;
      const mw = menu.offsetWidth;
      const mh = menu.offsetHeight;
      const margin = 8;
      let left = align === 'right' ? rect.right - mw : rect.left;
      left = Math.min(Math.max(margin, left), Math.max(margin, window.innerWidth - mw - margin));
      let top = rect.bottom + 6;
      if (top + mh > window.innerHeight - margin) {
        top = Math.max(margin, rect.top - mh - 6);
      }
      setPos({ top, left });
    };
    place();
    const close = () => setOpen(false);
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', close, true);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', close, true);
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, align]);

  return (
    <div className="relative" ref={ref}>
      <div onClick={(e) => { e.stopPropagation(); e.preventDefault(); setOpen((o) => !o); }}>{button}</div>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="menu-pop fixed z-[90] anim-fade"
            style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            {typeof children === 'function' ? children(() => setOpen(false)) : children}
          </div>,
          document.body
        )}
    </div>
  );
}
