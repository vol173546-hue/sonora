import { NextRequest, NextResponse } from 'next/server';

const PROTECTED = [
  '/home',
  '/library',
  '/upload',
  '/search',
  '/community',
  '/u/',
  '/playlist/',
  '/settings',
  '/telegram',
  '/admin',
  '/share',
];

const SESSION_COOKIE = 'sonora_session';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasCookie = !!req.cookies.get(SESSION_COOKIE)?.value;

  if (!hasCookie && PROTECTED.some((p) => pathname.startsWith(p))) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }
  // Pas de redirection /login -> /home ici : le middleware ne peut pas
  // vérifier la VALIDITÉ de la session (seulement la présence du cookie),
  // et un cookie périmé créait une boucle infinie /home <-> /login.
  // La redirection après connexion réussie est gérée par la page de login.
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/home/:path*',
    '/library/:path*',
    '/upload/:path*',
    '/search/:path*',
    '/community/:path*',
    '/u/:path*',
    '/playlist/:path*',
    '/settings/:path*',
    '/telegram/:path*',
    '/admin/:path*',
    '/share/:path*',
    '/login',
    '/register',
  ],
};
