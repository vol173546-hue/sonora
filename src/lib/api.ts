import { NextRequest, NextResponse } from 'next/server';
import { getUserByToken, SessionUser } from './session';
import { SESSION_COOKIE } from './config';
import { logEvent } from './log';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = 'bad_request') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const json = (data: unknown, status = 200): NextResponse => NextResponse.json(data as any, { status });

/** Prépare une requête pour un LIKE SQL : échappe \, % et _ (à utiliser avec ESCAPE '\'). */
export const escapeLike = (q: string): string => q.replace(/[\\%_]/g, (m) => '\\' + m);

export function fail(message: string, status = 400, code = 'bad_request'): NextResponse {
  return NextResponse.json({ error: message, code }, { status });
}

export function errorResponse(e: unknown): NextResponse {
  if (e instanceof ApiError) return fail(e.message, e.status, e.code);
  logEvent('error', e instanceof Error ? `${e.message}\n${e.stack}` : String(e));
  return fail('Une erreur interne est survenue.', 500, 'internal');
}

/** Récupère l'utilisateur courant depuis les cookies de la requête. */
export function getSessionUser(req: NextRequest): SessionUser | null {
  return getUserByToken(req.cookies.get(SESSION_COOKIE)?.value);
}

export function requireUser(req: NextRequest): SessionUser {
  const user = getSessionUser(req);
  if (!user) throw new ApiError('Authentification requise.', 401, 'unauthorized');
  return user;
}

export function requireAdmin(req: NextRequest): SessionUser {
  const user = requireUser(req);
  if (user.role !== 'admin') throw new ApiError('Accès réservé aux administrateurs.', 403, 'forbidden');
  return user;
}

/** Anti-CSRF : les mutations doivent venir de la même origine (ou même host). */
export function checkOrigin(req: NextRequest): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD') return;
  const origin = req.headers.get('origin');
  if (!origin) return; // clients natifs / curl (même host) — les navigateurs envoient toujours Origin sur POST cross-site
  try {
    const originHost = new URL(origin).host;
    const host = req.headers.get('host');
    if (originHost !== host) throw new ApiError('Origine non autorisée.', 403, 'csrf');
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('Origine invalide.', 403, 'csrf');
  }
}

export function pageParams(url: URL): { page: number; limit: number; offset: number } {
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 40));
  return { page, limit, offset: (page - 1) * limit };
}
