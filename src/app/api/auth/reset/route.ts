import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail } from '@/lib/api';
import { db } from '@/db';
import { hashPassword } from '@/lib/password';
import { createHash } from 'node:crypto';

const Body = z.object({ token: z.string().min(10), newPassword: z.string().min(8).max(200) });

export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const body = Body.safeParse(await req.json());
    if (!body.success) return fail('Lien invalide.', 400, 'validation');

    const hash = createHash('sha256').update(body.data.token).digest('hex');
    const row = db
      .prepare('SELECT id, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?')
      .get(hash) as any;
    if (!row || row.used_at || row.expires_at < Date.now()) {
      return fail('Ce lien est invalide ou a expiré.', 400, 'invalid_token');
    }
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      await hashPassword(body.data.newPassword), Date.now(), row.user_id
    );
    db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(Date.now(), row.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
    return json({ ok: true, message: 'Mot de passe mis à jour. Vous pouvez vous connecter.' });
  } catch (e) {
    return errorResponse(e);
  }
}
