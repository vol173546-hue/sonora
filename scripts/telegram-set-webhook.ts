/** Enregistre le webhook Telegram sur l'URL de production (une fois après déploiement).
 * Usage : npm run telegram:webhook -- https://sonora-xxxx.onrender.com
 * (ou APP_URL défini dans .env / sur Render) */
import './env';
import { TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, APP_URL } from '../src/lib/config';

const argUrl = process.argv[2];
const base = (argUrl || APP_URL).replace(/\/+$/, '');
if (!base || base.includes('localhost')) {
  console.error("❌ Fournissez l'URL publique : npm run telegram:webhook -- https://votre-app.onrender.com");
  process.exit(1);
}
if (!TELEGRAM_BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN manquant dans l\u2019environnement.');
  process.exit(1);
}

const url = `${base}/api/telegram/webhook`;
const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url,
    secret_token: TELEGRAM_WEBHOOK_SECRET || undefined,
    allowed_updates: ['message'],
    drop_pending_updates: true,
  }),
});
const data = await res.json().catch(() => null);
if (data?.ok) {
  console.log(`✅ Webhook enregistré : ${url}`);
  if (!TELEGRAM_WEBHOOK_SECRET) console.log('⚠️  Définissez TELEGRAM_WEBHOOK_SECRET sur Render pour sécuriser le webhook.');
} else {
  console.error(`❌ Échec : ${data?.description ?? `HTTP ${res.status}`}`);
  process.exit(1);
}
