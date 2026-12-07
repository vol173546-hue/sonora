import Link from 'next/link';
import { Logo } from '@/components/ui';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-4 overflow-hidden">
      {/* Halos d'ambiance */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[42rem] h-[42rem] rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }} />
        <div className="absolute -bottom-48 -right-32 w-[34rem] h-[34rem] rounded-full opacity-15 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent-2), transparent 65%)' }} />
        <div className="absolute top-1/3 -left-40 w-[26rem] h-[26rem] rounded-full opacity-10 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent-2), transparent 65%)' }} />
      </div>

      <Link href="/" className="relative z-10 mb-8 flex flex-col items-center gap-3">
        <Logo size={40} />
        <span className="text-xs text-muted tracking-wide">Votre musique, partout — importée par vous, pour vous.</span>
      </Link>

      <div className="relative z-10 w-full max-w-sm card p-7 sm:p-8 anim-fade-up rounded-3xl"
        style={{ boxShadow: 'var(--shadow)' }}>
        {children}
      </div>

      <p className="relative z-10 mt-7 text-xs text-muted text-center max-w-sm">
        En utilisant SONORA, vous confirmez n'importer que des fichiers audio dont vous détenez les droits.{' '}
        <Link href="/legal/terms" className="underline hover:text-ink">Conditions générales d'utilisation</Link>
      </p>
    </div>
  );
}
