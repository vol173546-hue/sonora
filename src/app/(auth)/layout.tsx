import Link from 'next/link';
import { Logo } from '@/components/ui';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-4 overflow-hidden">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[36rem] h-[36rem] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }} />
      </div>
      <Link href="/" className="relative z-10 mb-8">
        <Logo size={34} />
      </Link>
      <div className="relative z-10 w-full max-w-sm card p-6 anim-fade-up">{children}</div>
      <p className="relative z-10 mt-6 text-xs text-muted text-center max-w-xs">
        En utilisant SONORA, vous confirmez n'importer que des fichiers audio dont vous détenez les droits.
      </p>
    </div>
  );
}
