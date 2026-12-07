import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail } from '@/lib/api';
import { findUserByEmail } from '@/lib/session';
import { db } from '@/db';
import { newId, newToken } from '@/lib/ids';
import { createHash } from 'node:crypto';
import { RESET_TOKEN_TTL_MS } from '@/lib/config';
import { rateLimit, clientIp } from '@/lib/rate-limit';

const Body = z.object({ email: z.string().trim().email() });

/**
 * Demande de réinitialisation. Réponse volontairement identique que l'email existe ou non
 * (anti-énumération). L'envoi d'email nécessite un serveur SMTP : sans SMTP configuré,
 * l'administrateur peut réinitialiser un mot de passe depuis le panneau d'administration.
 */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const rl = rateLimit(`forgot:${clientIp(req)}`, 5, 15 * 60 * 1000);
    if (!rl.ok) return fail('Trop de demandes. Réessayez plus tard.', 429, 'rate_limited');

    const body = Body.safeParse(await req.json());
    if (!body.success) return fail('Email invalide.', 400, 'validation');

    const user = findUserByEmail(body.data.email);
    if (user) {
      const token = newToken(24);
      db.prepare(
        'INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(newId(), user.id, createHash('sha256').update(token).digest('hex'), Date.now() + RESET_TOKEN_TTL_MS, Date.now());
      // Le lien est fonctionnel : il nécessiterait un serveur SMTP pour être envoyé par email.
      // En auto-hébergement sans SMTP, l'admin utilise « Réinitialiser le mot de passe » dans l'admin.
    }
    return json({
      ok: true,
      message:
        "Si un compte existe avec cet email, un lien de réinitialisation a été généré. Sans serveur SMTP configuré, contactez l'administrateur qui peut réinitialiser votre mot de passe.",
    });
  } catch (e) {
    return errorResponse(e);
  }
}
