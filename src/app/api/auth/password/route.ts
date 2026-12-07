import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser } from '@/lib/api';
import { verifyPassword, hashPassword } from '@/lib/password';
import { createSession } from '@/lib/session';
import { db } from '@/db';
import { setSessionCookie } from '@/lib/cookies';

const Body = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'Le nouveau mot de passe doit faire 8 caractères minimum.').max(200),
});

export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const body = Body.safeParse(await req.json());
    if (!body.success) return fail(body.error.issues[0]?.message || 'Données invalides.', 400, 'validation');

    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as any;
    if (!(await verifyPassword(body.data.currentPassword, row.password_hash))) {
      return fail('Mot de passe actuel incorrect.', 403, 'wrong_password');
    }
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      await hashPassword(body.data.newPassword), Date.now(), user.id
    );
    // Invalide TOUTES les sessions puis recrée celle-ci : déterministe, sans ambiguïté.
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
    const { token } = createSession(user.id, req.headers.get('user-agent') || '');
    return setSessionCookie(json({ ok: true }), token);
  } catch (e) {
    return errorResponse(e);
  }
}
