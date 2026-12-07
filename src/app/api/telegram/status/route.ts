import { NextRequest } from 'next/server';
import { errorResponse, json, requireUser } from '@/lib/api';
import { telegramConfigured, telegramBotUsername } from '@/lib/telegram';
import { TELEGRAM_CYBER_BOT_USERNAME } from '@/lib/config';
import { db } from '@/db';

/** État de l'intégration Telegram pour l'utilisateur connecté. */
export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    const configured = telegramConfigured();
    const pending = db
      .prepare('SELECT token, expires_at FROM telegram_link_tokens WHERE user_id = ? AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1')
      .get(user.id, Date.now()) as any;
    return json({
      configured,
      botUsername: configured ? telegramBotUsername() : null,
      cyberBotUsername: TELEGRAM_CYBER_BOT_USERNAME || null,
      linked: !!user.telegramUserId,
      telegramUsername: user.telegramUsername,
      pendingToken: pending ? { token: pending.token, expiresAt: pending.expires_at } : null,
      downloadLimitMb: 20,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
