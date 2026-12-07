import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json } from '@/lib/api';
import { getSessionUser } from '@/lib/api';
import { destroySession } from '@/lib/session';
import { clearSessionCookie } from '@/lib/cookies';
import { SESSION_COOKIE } from '@/lib/config';

export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) destroySession(token);
    return clearSessionCookie(json({ ok: true }));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function GET(req: NextRequest) {
  // Raccourci pratique : /api/auth/logout en GET déconnecte aussi (lien simple).
  try {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) destroySession(token);
    getSessionUser(req); // noop pour cohérence
    return clearSessionCookie(json({ ok: true }));
  } catch (e) {
    return errorResponse(e);
  }
}
