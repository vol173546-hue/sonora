import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireAdmin, ApiError } from '@/lib/api';
import { db } from '@/db';
import { hashPassword, generateTempPassword } from '@/lib/password';

const Body = z.object({ userId: z.string().min(1) });

/** Réinitialise le mot de passe d'un utilisateur et renvoie un mot de passe temporaire (affiché une seule fois). */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    requireAdmin(req);
    const body = Body.safeParse(await req.json());
    if (!body.success) return fail('userId requis.', 400, 'validation');

    const target = db.prepare('SELECT id FROM users WHERE id = ?').get(body.data.userId) as any;
    if (!target) throw new ApiError('Utilisateur introuvable.', 404, 'not_found');

    const tempPassword = generateTempPassword();
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      await hashPassword(tempPassword), Date.now(), body.data.userId
    );
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(body.data.userId);
    return json({ ok: true, tempPassword });
  } catch (e) {
    return errorResponse(e);
  }
}
