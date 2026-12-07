import { NextRequest } from 'next/server';
import { checkOrigin, errorResponse, json, fail, requireUser } from '@/lib/api';
import { createLinkToken, telegramConfigured } from '@/lib/telegram';
import { TELEGRAM_CYBER_BOT_USERNAME } from '@/lib/config';
import { db } from '@/db';

/** Génère (ou régénère) un code de connexion à usage unique. */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    if (!telegramConfigured()) {
      return fail(
        "Le bot Telegram n'est pas encore activé. Réessayez dans un instant.",
        503,
        'telegram_not_configured'
      );
    }
    const { token, deepLink, expiresAt } = createLinkToken(user.id);
    return json(
      {
        token,
        deepLink,
        expiresAt,
        cyberDeepLink: TELEGRAM_CYBER_BOT_USERNAME
          ? `https://t.me/${TELEGRAM_CYBER_BOT_USERNAME}`
          : null,
      },
      201
    );
  } catch (e) {
    return errorResponse(e);
  }
}

/** Délier le compte Telegram. */
export async function DELETE(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    db.prepare('UPDATE users SET telegram_user_id = NULL, telegram_username = NULL, telegram_chat_id = NULL, updated_at = ? WHERE id = ?').run(
      Date.now(), user.id
    );
    db.prepare('DELETE FROM telegram_link_tokens WHERE user_id = ?').run(user.id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
