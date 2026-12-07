import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getUserByToken } from '@/lib/session';
import { SESSION_COOKIE } from '@/lib/config';
import { LandingContent } from '@/components/landing';
import { getLandingTracks } from '@/lib/landing-covers';

export const dynamic = 'force-dynamic';

export default async function RootPage() {
  const jar = await cookies();
  const user = getUserByToken(jar.get(SESSION_COOKIE)?.value);
  if (user) redirect('/home');
  const tracks = await getLandingTracks();
  return <LandingContent tracks={tracks} />;
}
