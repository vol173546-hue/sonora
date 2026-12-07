/**
 * Worker Telegram long-polling — fonctionne en local sans URL publique.
 * Usage : npm run telegram:poll  (nécessite TELEGRAM_BOT_TOKEN dans .env)
 */
import './env';
import { db } from '../src/db';
import { handleTelegramUpdate, telegramConfigured } from '../src/lib/telegram';
import { TELEGRAM_BOT_TOKEN } from '../src/lib/config';
import { logEvent } from '../src/lib/log';

const API = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

async function getUpdates(offset: number): Promise<any[]> {
  const res = await fetch(`${API}/getUpdates`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ offset, timeout: 25, allowed_updates: ['message', 'edited_message'] }),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`getUpdates: ${data.description}`);
  return data.result;
}

async function main() {
  if (!telegramConfigured()) {
    console.error('❌ Telegram non configuré : renseignez TELEGRAM_BOT_TOKEN et TELEGRAM_BOT_USERNAME dans .env');
    process.exit(1);
  }
  const me = await (async () => {
    // Réseau capricieux vers Telegram : on réessaie indéfiniment plutôt que de mourir.
    for (;;) {
      try {
        const r = await (await fetch(`${API}/getMe`)).json();
        if (!r.ok) {
          console.error(`❌ Token invalide : ${r.description}`);
          process.exit(1);
        }
        return r;
      } catch (e) {
        console.error('Telegram injoignable, nouvelle tentative dans 5 s :', e instanceof Error ? e.message : e);
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  })();
  console.log(`🤖 Worker Telegram démarré — connecté en tant que @${me.result.username}`);
  console.log('   En attente de messages… (Ctrl+C pour arrêter)');

  let offset = 0;
  for (;;) {
    try {
      const updates = await getUpdates(offset);
      for (const u of updates) {
        offset = u.update_id + 1;
        try {
          await handleTelegramUpdate(u);
        } catch (e) {
          console.error('Erreur de traitement :', e);
          logEvent('error', 'telegram-poll : update non traité', { error: String(e) });
        }
      }
    } catch (e) {
      console.error('Erreur réseau, nouvelle tentative dans 5 s :', e instanceof Error ? e.message : e);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

// garde une référence à db pour l'ouverture de la BDD avant la boucle
void db;
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
