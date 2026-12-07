import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getUserByToken } from '@/lib/session';
import { SESSION_COOKIE } from '@/lib/config';
import { selfJSON } from '@/lib/self';
import { AppShell } from '@/components/shell';
import { ConnectGate } from '@/components/telegram/connect-gate';
import { ensureDirs } from '@/lib/files';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const user = getUserByToken(jar.get(SESSION_COOKIE)?.value);
  if (!user) redirect('/login');
  ensureDirs();

  const self = selfJSON(user);
  return (
    <AppShell self={self}>
      <ConnectGate />
      {children}
    </AppShell>
  );
}
