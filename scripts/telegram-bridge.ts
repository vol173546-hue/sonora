/**
 * Pont Telegram automatique — transfère au bot SONORA les fichiers audio
 * reçus de votre bot de recherche, via VOTRE compte Telegram.
 *
 * Fonctionnement :
 *   1. Connexion unique de votre compte (code envoyé par Telegram, session sauvegardée).
 *   2. Chaque MP3/audio reçu de la source surveillée est transféré au bot SONORA.
 *   3. Le bot SONORA l'importe alors automatiquement dans votre bibliothèque.
 *
 * Configuration (.env) :
 *   TELEGRAM_BRIDGE_API_ID   — my.telegram.org → API development tools
 *   TELEGRAM_BRIDGE_API_HASH — idem
 *   TELEGRAM_BRIDGE_PHONE    — votre numéro au format international (+33…)
 *   TELEGRAM_BRIDGE_FROM     — bot source à surveiller (vide = tous les audios privés reçus)
 *
 * Usage : npm run telegram:bridge  (laisser tourner)
 */
import './env';
import path from 'node:path';
import fs from 'node:fs';
import dns from 'node:dns';
import readline from 'node:readline/promises';
import { TelegramClient } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { NewMessage } from 'telegram/events';
import { DATA_DIR, TELEGRAM_BOT_USERNAME } from '../src/lib/config';

// Windows : après un changement de réseau, préférer l'IPv4 pour les nouvelles connexions.
dns.setDefaultResultOrder('ipv4first');

const SESSION_FILE = path.join(DATA_DIR, 'telegram-bridge.session');

const apiId = Number(process.env.TELEGRAM_BRIDGE_API_ID || '');
const apiHash = process.env.TELEGRAM_BRIDGE_API_HASH || '';
const phone = (process.env.TELEGRAM_BRIDGE_PHONE || '').trim();
const fromUsername = (process.env.TELEGRAM_BRIDGE_FROM || '').replace(/^@/, '').trim();
const destUsername = (TELEGRAM_BOT_USERNAME || '').replace(/^@/, '').trim();

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

if (!Number.isFinite(apiId) || apiId <= 0 || !apiHash) {
  fail('Renseignez TELEGRAM_BRIDGE_API_ID et TELEGRAM_BRIDGE_API_HASH dans .env (gratuit sur my.telegram.org → API development tools).');
}
if (!destUsername) {
  fail('TELEGRAM_BOT_USERNAME (le bot SONORA) est absent du .env.');
}

async function main(): Promise<void> {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const saved = fs.existsSync(SESSION_FILE) ? fs.readFileSync(SESSION_FILE, 'utf8').trim() : '';
  const client = new TelegramClient(new StringSession(saved), apiId, apiHash, {
    connectionRetries: 10,
    // WSS (443, TLS) : bien plus stable que TCP:80 quand Telegram est bridé.
    useWSS: true,
  });

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  await client.start({
    phoneNumber: async () => (phone || (await rl.question('Votre numéro de téléphone (format international, ex. +33612345678) : '))),
    phoneCode: async () => await rl.question('Code reçu sur Telegram : '),
    password: async () => await rl.question('Mot de passe 2FA (laisser vide si aucun) : '),
    onError: (err) => console.error('Erreur de connexion :', err instanceof Error ? err.message : err),
  });

  rl.close();
  fs.writeFileSync(SESSION_FILE, client.session.save() as unknown as string, 'utf8');

  const me: any = await client.getMe();
  const dest: any = await client.getEntity(destUsername);
  let source: any = null;
  if (fromUsername) {
    try {
      source = await client.getEntity(fromUsername);
    } catch {
      fail(`Impossible de trouver « @${fromUsername} » : vérifiez l'identifiant du bot source (ou videz TELEGRAM_BRIDGE_FROM).`);
    }
  }
  const selfId = BigInt(me.id.toString());
  const destId = BigInt(dest.id.toString());
  const sourceId = source ? BigInt(source.id.toString()) : null;

  // Mémorise les messages déjà transférés pour ne jamais les renvoyer.
  const FWD_STATE = path.join(DATA_DIR, 'telegram-bridge.forwarded.json');
  const savedState = fs.existsSync(FWD_STATE) ? JSON.parse(fs.readFileSync(FWD_STATE, 'utf8')) : { msgs: [], files: [] };
  const forwarded = new Set<string>(savedState.msgs ?? []);
  // Un même fichier (file_unique_id) n'est jamais transféré deux fois, même
  // sous un identifiant de message différent (reçu 2 fois du bot source).
  const seenFiles = new Set<string>(savedState.files ?? []);
  const persistState = () => {
    try {
      fs.writeFileSync(FWD_STATE, JSON.stringify({ msgs: [...forwarded].slice(-2000), files: [...seenFiles].slice(-2000) }), 'utf8');
    } catch {
      /* ignoré */
    }
  };
  const markForwarded = (key: string) => {
    forwarded.add(key);
    persistState();
  };
  /** Ne rattrape que les 15 dernières minutes : pas de rafale de vieux doublons au redémarrage. */
  const CATCHUP_WINDOW_SEC = 15 * 60;

  const isAudioMsg = (msg: any): boolean => {
    const doc: any = msg?.document;
    return (
      !!msg?.audio ||
      !!msg?.voice ||
      !!(doc && ((doc.mimeType || '').startsWith('audio/') || /\.(mp3|flac|wav|ogg|oga|opus|m4a|aac)$/i.test(doc.fileName || '')))
    );
  };

  const fileUniqueId = (msg: any): string => String(msg?.document?.uniqueId || msg?.audio?.uniqueId || msg?.voice?.uniqueId || '');

  const forwardIfNew = async (msg: any, origin: string): Promise<void> => {
    const key = `${msg.peerId?.toString?.() || '?'}:${msg.id}`;
    if (forwarded.has(key)) return;
    const uid = fileUniqueId(msg);
    if (uid && seenFiles.has(uid)) return; // fichier déjà transmis par le passé
    forwarded.add(key); // pose le verrou tout de suite (évite les doubles en parallèle)
    if (uid) seenFiles.add(uid);
    try {
      const name: string = msg.document?.fileName || msg.audio?.title || 'audio';
      await client.forwardMessages(dest, { messages: [msg.id], fromPeer: msg.peerId });
      markForwarded(key);
      touchHealthy();
      console.log(`🎵 ${new Date().toLocaleTimeString('fr-FR')} — transféré au bot SONORA (${origin}) : ${name}`);
    } catch (e: any) {
      forwarded.delete(key); // échoué : pourra être retenté au prochain rattrapage
      if (uid) seenFiles.delete(uid);
      console.error('Erreur de transfert :', e?.message ?? e);
    }
  };

  /** Rattrape les audios récents du bot source manqués pendant une coupure. */
  const catchUp = async (): Promise<void> => {
    touchHealthy(); // un cycle démarre : on considère le process vivant tant que rien ne prouve le contraire
    if (!sourceId) return;
    try {
      const recent: any[] = await client.getMessages(source, { limit: 20 });
      touchHealthy(); // getMessages a répondu : la connexion Telegram est vivante
      const minDate = Math.floor(Date.now() / 1000) - CATCHUP_WINDOW_SEC;
      for (const msg of recent) {
        if (!msg?.message && !msg?.document && !msg?.audio) continue;
        if (!msg.date || msg.date < minDate) continue; // trop vieux : ignoré
        const senderId = msg.senderId ? BigInt(msg.senderId.toString()) : null;
        if (!senderId || senderId !== sourceId) continue;
        if (!isAudioMsg(msg)) continue;
        await forwardIfNew(msg, 'rattrapage');
      }
    } catch {
      /* réseau indisponible : retenté au prochain cycle */
    }
  };

  console.log(`✅ Connecté en tant que ${me.firstName ?? ''}${me.username ? ` (@${me.username})` : ''}`);
  console.log(
    source
      ? `📡 Pont actif : @${fromUsername} → @${destUsername} (bot SONORA).`
      : `📡 Pont actif : tous les fichiers audio privés reçus (sauf le bot SONORA) → @${destUsername}.`
  );
  console.log('   Laissez cette fenêtre ouverte. Ctrl+C pour arrêter.');

  client.addEventHandler(async (update: any) => {
    try {
      const msg = update?.message;
      if (!msg || !msg.senderId) return;
      const senderId = BigInt(msg.senderId.toString());
      if (senderId === selfId || senderId === destId) return; // jamais nos propres messages ni l'écho du bot SONORA
      if (sourceId && senderId !== sourceId) return;
      if (!isAudioMsg(msg)) return;
      await forwardIfNew(msg, 'direct');
    } catch (e: any) {
      console.error('Erreur de transfert :', e?.message ?? e);
    }
  }, new NewMessage({}));

  // Rattrapage au démarrage (messages manqués pendant l'arrêt) puis toutes les 15 s
  // : même si la connexion a lâché au moment de l'envoi, la musique arrive vite.
  setTimeout(() => void catchUp(), 3000);
  setInterval(() => void catchUp(), 15000);

  // Watchdog : si aucune opération Telegram n'aboutit pendant 5 minutes
  // (sockets morts après un changement de réseau), on quitte proprement —
  // le superviseur relance un processus frais qui reconstruit tout.
  let lastHealthyAt = Date.now();
  setInterval(() => {
    if (Date.now() - lastHealthyAt > 5 * 60 * 1000) {
      console.error('Aucune réponse de Telegram depuis 5 min : redémarrage propre du pont.');
      process.exit(1);
    }
  }, 60000);
  const touchHealthy = () => {
    lastHealthyAt = Date.now();
  };

  // Maintient la connexion active jusqu'à Ctrl+C
  const stop = async () => {
    console.log('\nArrêt du pont…');
    try {
      await client.disconnect();
    } catch {
      /* ignoré */
    }
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  await new Promise(() => {
    /* le client GramJS garde la connexion via ses propres sockets */
    setInterval(() => {}, 1 << 30);
  });
}

main().catch((e) => {
  console.error('Le pont s\'est arrêté :', e instanceof Error ? e.message : e);
  process.exit(1);
});
