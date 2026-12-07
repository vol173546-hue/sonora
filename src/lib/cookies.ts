import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, SESSION_TTL_MS } from './config';

const base = {
  httpOnly: true as const,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

export function setSessionCookie(res: NextResponse, token: string): NextResponse {
  res.cookies.set(SESSION_COOKIE, token, { ...base, maxAge: Math.floor(SESSION_TTL_MS / 1000) });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE, '', { ...base, maxAge: 0 });
  return res;
}

export function readCookie(req: NextRequest, name: string): string | undefined {
  return req.cookies.get(name)?.value;
}
