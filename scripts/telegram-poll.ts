/**
 * Worker Telegram long-polling — fonctionne en local sans URL publique.
 * Usage : npm run telegram:poll  (nécessite TELEGRAM_BOT_TOKEN dans .env)
 */
import './env';
import dns from 'node:dns';
import { db } from '../src/db';
import { handleTelegramUpdate, telegramConfigured } from '../src/lib/telegram';
import { TELEGRAM_BOT_TOKEN } from '../src/lib/config';
import { logEvent } from '../src/lib/log';

// Sur Windows, un changement de réseau (Wi-Fi, IP) laisse les sockets du
// processus dans un état cassé. On préfère l'IPv4 et on affiche la vraie cause.
dns.setDefaultResultOrder('ipv4first');

const API = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

/** Après autant d'échecs réseau consécutifs, on quitte : le superviseur relance un processus frais. */
const MAX_CONSECUTIVE_FAILURES = 12;

async function getUpdates(offset: number): Promise<any[]> {
  const res = await fetch(`${API}/getUpdates`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ offset, timeout: 25, allowed_updates: ['message', 'edited_message'] }),
  });
  const data = await res.json();
  if (!data.ok) {
    // Erreurs de configuration : inutile de retenter en boucle sans explanation.
    if (data.error_code === 409) {
      console.error('❌ Conflit (409) : un webhook est actif sur ce bot. Désactivez-le (npm run telegram:webhook -- --remove) ou arrêtez ce worker.');
      process.exit(1);
    }
    if (data.error_code === 401) {
      console.error('❌ Token invalide (401) : vérifiez TELEGRAM_BOT_TOKEN dans .env.');
      process.exit(1);
    }
    throw new Error(`getUpdates: ${data.description}`);
  }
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
  let consecutiveFailures = 0;
  for (;;) {
    try {
      const updates = await getUpdates(offset);
      consecutiveFailures = 0;
      for (const u of updates) {
        offset = u.update_id + 1;
        try {
          await handleTelegramUpdate(u);
        } catch (e) {
          console.error('Erreur de traitement :', e);
          logEvent('error', 'telegram-poll : update non traité', { error: String(e) });
        }
      }
    } catch (e: any) {
      consecutiveFailures++;
      const cause = e?.cause?.code || e?.cause?.message || '';
      console.error(`Erreur réseau (${consecutiveFailures}/${MAX_CONSECUTIVE_FAILURES}), nouvelle tentative dans 5 s :`, e instanceof Error ? e.message : e, cause);
      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        console.error('Réseau mort trop longtemps : le processus se redémarre proprement.');
        process.exit(1);
      }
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
