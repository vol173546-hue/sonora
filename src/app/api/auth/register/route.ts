import { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { checkOrigin, errorResponse, json, fail } from '@/lib/api';
import { hashPassword } from '@/lib/password';
import { createSession } from '@/lib/session';
import { setSessionCookie } from '@/lib/cookies';
import { newId } from '@/lib/ids';
import { getSettings } from '@/lib/settings';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { ADMIN_EMAILS } from '@/lib/config';

const Body = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/, 'Lettres, chiffres et _ uniquement'),
  email: z.string().trim().email().max(200),
  password: z.string().min(8, '8 caractères minimum').max(200),
});

export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const rl = rateLimit(`register:${clientIp(req)}`, 8, 15 * 60 * 1000);
    if (!rl.ok) return fail(`Trop de tentatives. Réessayez dans ${rl.retryAfterSec} s.`, 429, 'rate_limited');

    const body = Body.safeParse(await req.json());
    if (!body.success) {
      return fail(body.error.issues[0]?.message || 'Données invalides.', 400, 'validation');
    }
    const { username, email, password } = body.data;

    if (!getSettings().registrationOpen()) {
      return fail('Les inscriptions sont actuellement fermées.', 403, 'registration_closed');
    }

    const existsUser = db.prepare('SELECT 1 FROM users WHERE username = ? COLLATE NOCASE').get(username);
    if (existsUser) return fail("Ce nom d'utilisateur est déjà pris.", 409, 'username_taken');
    const existsEmail = db.prepare('SELECT 1 FROM users WHERE email = ? COLLATE NOCASE').get(email);
    if (existsEmail) return fail('Un compte existe déjà avec cet email.', 409, 'email_taken');

    const isFirstUser = ((db.prepare('SELECT COUNT(*) AS c FROM users').get() as any).c || 0) === 0;
    const role = isFirstUser || ADMIN_EMAILS.includes(email.toLowerCase()) ? 'admin' : 'user';
    const now = Date.now();
    const id = newId();

    db.prepare(
      `INSERT INTO users (id, username, email, password_hash, display_name, bio, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, '', ?, ?, ?)`
    ).run(id, username, email, await hashPassword(password), username, role, now, now);

    const { token } = createSession(id, req.headers.get('user-agent') || '');
    return setSessionCookie(json({ id, username, role }, 201), token);
  } catch (e) {
    return errorResponse(e);
  }
}
