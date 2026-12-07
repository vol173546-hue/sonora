import { NextRequest } from 'next/server';
import { errorResponse, json } from '@/lib/api';
import { handleTelegramUpdate, telegramConfigured, webhookSecretConfigured } from '@/lib/telegram';
import { logEvent } from '@/lib/log';

/**
 * Webhook Telegram (production). À enregistrer auprès de Telegram :
 *   https://api.telegram.org/bot<TOKEN>/setWebhook?url=<APP_URL>/api/telegram/webhook[&secret_token=<TELEGRAM_WEBHOOK_SECRET>]
 * En développement local, préférez le worker long-polling : `npm run telegram:poll`.
 */
export async function POST(req: NextRequest) {
  try {
    if (!telegramConfigured()) {
      return json({ ok: true, skipped: 'telegram_not_configured' });
    }
    if (!webhookSecretConfigured()) {
      // Route publique : sans secret, n'importe qui pourrait forger des updates.
      logEvent('error', 'Webhook Telegram : TELEGRAM_WEBHOOK_SECRET non configuré — route refusée');
      return json({ ok: false, error: 'webhook_secret_missing' }, 503);
    }
    {
      const { TELEGRAM_WEBHOOK_SECRET } = await import('@/lib/config');
      const provided = req.headers.get('x-telegram-bot-api-secret-token');
      if (provided !== TELEGRAM_WEBHOOK_SECRET) {
        logEvent('warn', 'Webhook Telegram : secret invalide');
        return json({ ok: false }, 401);
      }
    }
    const update = await req.json().catch(() => null);
    if (update) await handleTelegramUpdate(update);
    return json({ ok: true });
  } catch (e) {
    // Telegram réessaie si on renvoie une erreur : on répond toujours ok mais on journalise.
    logEvent('error', 'Webhook Telegram : erreur de traitement', { error: String(e) });
    return json({ ok: true });
  }
}
