import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail } from '@/lib/api';
import { verifyPassword } from '@/lib/password';
import { findUserByEmail, findUserByUsername, createSession } from '@/lib/session';
import { setSessionCookie } from '@/lib/cookies';
import { rateLimit, clientIp } from '@/lib/rate-limit';

const Body = z.object({
  identifier: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const ip = clientIp(req);
    const body = Body.safeParse(await req.json());
    if (!body.success) return fail('Identifiants requis.', 400, 'validation');
    const { identifier, password } = body.data;

    const rl = rateLimit(`login:${ip}:${identifier.toLowerCase()}`, 10, 15 * 60 * 1000);
    if (!rl.ok) return fail(`Trop de tentatives. Réessayez dans ${rl.retryAfterSec} s.`, 429, 'rate_limited');

    const user = identifier.includes('@') ? findUserByEmail(identifier) : findUserByUsername(identifier);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return fail('Identifiants incorrects.', 401, 'invalid_credentials');
    }
    if (user.suspendedAt) {
      return fail('Ce compte a été suspendu par un administrateur.', 403, 'suspended');
    }

    const { token } = createSession(user.id, req.headers.get('user-agent') || '');
    return setSessionCookie(json({ id: user.id, username: user.username, role: user.role }), token);
  } catch (e) {
    return errorResponse(e);
  }
}
