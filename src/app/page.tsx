import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getUserByToken } from '@/lib/session';
import { SESSION_COOKIE } from '@/lib/config';
import { LandingContent } from '@/components/landing';

export default async function RootPage() {
  const jar = await cookies();
  const user = getUserByToken(jar.get(SESSION_COOKIE)?.value);
  if (user) redirect('/home');
  return <LandingContent />;
}
