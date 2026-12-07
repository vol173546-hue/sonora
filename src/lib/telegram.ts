import { db } from '@/db';
import { ApiError } from './api';
import {
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_BOT_USERNAME,
  TELEGRAM_WEBHOOK_SECRET,
  LINK_TOKEN_TTL_MS,
  TELEGRAM_BOTAPI_DOWNLOAD_LIMIT,
} from './config';
import { newId, newToken } from './ids';
import { SessionUser, findUserByTelegramId } from './session';
import { importAudioBuffer } from './import';
import { searchExternalTracks, ExternalTrack } from './music-source';
import { getSettings } from './settings';
import { logEvent } from './log';

/* ================= Configuration ================= */

export function telegramConfigured(): boolean {
  return !!TELEGRAM_BOT_TOKEN && !!TELEGRAM_BOT_USERNAME;
}

export function telegramBotUsername(): string {
  return TELEGRAM_BOT_USERNAME;
}

export function webhookSecretConfigured(): boolean {
  return !!TELEGRAM_WEBHOOK_SECRET;
}

/* ================= API Bot Telegram ================= */

async function tgApi<T = any>(method: string, payload?: Record<string, unknown>): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
    // Réseau capricieux : jamais d'appel qui reste coincé indéfiniment.
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => null);
  if (!data?.ok) {
    const desc = data?.description || `HTTP ${res.status}`;
    throw new ApiError(`Telegram ${method} : ${desc}`, 502, 'telegram_error');
  }
  return data.result as T;
}

async function tgSendMessage(chatId: string | number, text: string): Promise<void> {
  try {
    await tgApi('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML' });
  } catch (e) {
    logEvent('warn', 'Envoi message Telegram échoué', { error: String(e) });
  }
}

/** Envoi d'un fichier audio (upload multipart) — pour restituer les résultats de recherche. */
async function tgSendAudio(
  chatId: string | number,
  buffer: Buffer,
  filename: string,
  title?: string,
  performer?: string
): Promise<boolean> {
  try {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    form.append('audio', new Blob([new Uint8Array(buffer)], { type: 'audio/mpeg' }), filename);
    if (title) form.append('title', title);
    if (performer) form.append('performer', performer);
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendAudio`, {
      method: 'POST',
      body: form,
    });
    const data = await res.json().catch(() => null);
    if (!data?.ok) {
      logEvent('warn', 'sendAudio échoué', { description: data?.description || `HTTP ${res.status}` });
      return false;
    }
    return true;
  } catch (e) {
    logEvent('warn', 'sendAudio échoué', { error: String(e) });
    return false;
  }
}

/* ================= Liaison de compte ================= */

export function createLinkToken(userId: string): { token: string; deepLink: string; expiresAt: number } {
  if (!telegramConfigured()) {
    throw new ApiError(
      "Le bot Telegram n'est pas configuré sur ce serveur (variables TELEGRAM_BOT_TOKEN et TELEGRAM_BOT_USERNAME manquantes).",
      503,
      'telegram_not_configured'
    );
  }
  // invalide les anciens jetons de l'utilisateur
  db.prepare('DELETE FROM telegram_link_tokens WHERE user_id = ?').run(userId);
  const token = newToken(16);
  const expiresAt = Date.now() + LINK_TOKEN_TTL_MS;
  db.prepare('INSERT INTO telegram_link_tokens (id, user_id, token, expires_at, created_at) VALUES (?, ?, ?, ?, ?)').run(
    newId(), userId, token, expiresAt, Date.now()
  );
  return { token, deepLink: `https://t.me/${TELEGRAM_BOT_USERNAME}?start=${token}`, expiresAt };
}

function applyLink(userId: string, from: { id: number; username?: string }, chatId: number | string, token?: string): void {
  // Un compte Telegram ne peut être lié qu'à un seul compte SONORA.
  const existing = findUserByTelegramId(String(from.id));
  if (existing && existing.id !== userId) {
    throw new ApiError('Ce compte Telegram est déjà associé à un autre compte SONORA.', 409, 'already_linked');
  }
  db.prepare('UPDATE users SET telegram_user_id = ?, telegram_username = ?, telegram_chat_id = ?, updated_at = ? WHERE id = ?').run(
    String(from.id), from.username || null, String(chatId), Date.now(), userId
  );
  if (token) {
    db.prepare('UPDATE telegram_link_tokens SET used_at = ? WHERE token = ?').run(Date.now(), token);
  } else {
    db.prepare('DELETE FROM telegram_link_tokens WHERE user_id = ?').run(userId);
  }
}

/* ================= Import d'un fichier Telegram ================= */

interface TgFileMeta {
  fileId: string;
  fileName?: string;
  performer?: string;
  title?: string;
  mimeType?: string;
  fileSize?: number;
  kind: 'audio' | 'document' | 'voice';
}

async function downloadTelegramFile(fileId: string): Promise<Buffer> {
  const file = await tgApi<{ file_path?: string }>('getFile', { file_id: fileId });
  if (!file.file_path) throw new ApiError('Fichier Telegram inaccessible.', 502, 'telegram_error');
  const url = `https://api.telegram.org/file/bot${TELEGRAM_BOT_TOKEN}/${file.file_path}`;
  // Deux tentatives de 60 s max : un réseau qui stalle ne bloque plus l'import
  // (et surtout pas les imports suivants, traités ensuite).
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new ApiError(`Téléchargement du fichier impossible (HTTP ${res.status}).`, 502, 'telegram_error');
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (attempt >= 2) throw e;
    }
  }
}

async function importTgFile(user: SessionUser, chatId: number | string, meta: TgFileMeta): Promise<void> {
  const settings = getSettings();
  const maxBytes = settings.maxUploadBytes();

  if (meta.fileSize && meta.fileSize > Math.min(maxBytes, TELEGRAM_BOTAPI_DOWNLOAD_LIMIT)) {
    if (meta.fileSize > TELEGRAM_BOTAPI_DOWNLOAD_LIMIT) {
      await tgSendMessage(
        chatId,
        `⚠️ Ce fichier est un peu trop lourd (plus de 20 Mo).\nImportez-le directement depuis SONORA, page « Importer » : il arrivera au même endroit.`
      );
    } else {
      await tgSendMessage(chatId, `⚠️ Ce fichier dépasse la limite d'import de ce serveur (${settings.maxUploadMb()} Mo).`);
    }
    return;
  }

  try {
    // Doublon évident : ce fichier Telegram a déjà été importé (aucun téléchargement).
    if (meta.fileId) {
      const known = db.prepare('SELECT title, artist FROM tracks WHERE user_id = ? AND telegram_file_id = ?').get(user.id, meta.fileId) as
        | { title: string; artist: string }
        | undefined;
      if (known) {
        await tgSendMessage(chatId, `ℹ️ Déjà dans votre bibliothèque : 🎵 <b>${escapeHtml(known.title)}</b> — ${escapeHtml(known.artist)}`);
        return;
      }
    }

    await tgSendMessage(chatId, '⏳ Réception du fichier…');
    const buffer = await downloadTelegramFile(meta.fileId);
    const name =
      meta.fileName ||
      `${(meta.performer || 'inconnu').replace(/[\\/:*?"<>|]/g, '')} - ${(meta.title || 'audio').replace(/[\\/:*?"<>|]/g, '')}.${guessExt(meta)}`;

    const track = await importAudioBuffer({
      userId: user.id,
      buffer,
      originalName: name,
      source: 'telegram',
      fallback: { title: meta.title || null, artist: meta.performer || null },
      telegramFileId: meta.fileId,
      deferCover: true,
    });

    // La pochette se cherche en arrière-plan : on lui laisse jusqu'à 4 s
    // pour être prête avant la confirmation (au-delà, elle arrivera plus tard).
    if (track.coverReady) {
      await Promise.race([track.coverReady, new Promise((r) => setTimeout(r, 4000))]);
    }

    const dur = track.durationSec ? ` (${Math.floor(track.durationSec / 60)}:${String(Math.floor(track.durationSec % 60)).padStart(2, '0')})` : '';
    await tgSendMessage(
      chatId,
      `✅ Ajouté à votre bibliothèque SONORA :\n🎵 <b>${escapeHtml(track.title)}</b> — ${escapeHtml(track.artist)}${dur}`
    );
  } catch (e: any) {
    if (e instanceof ApiError && e.code === 'duplicate') {
      // Pas une erreur : le fichier est déjà dans la bibliothèque.
      await tgSendMessage(chatId, 'ℹ️ Cette musique est déjà dans votre bibliothèque SONORA.');
      return;
    }
    const msg = e instanceof ApiError ? e.message : 'Erreur inattendue pendant l’import.';
    logEvent('error', 'Import Telegram échoué', { error: String(e) });
    await tgSendMessage(chatId, `❌ Import impossible : ${escapeHtml(msg)}`);
  }
}

function guessExt(meta: TgFileMeta): string {
  const mime = (meta.mimeType || '').toLowerCase();
  if (mime.includes('mpeg')) return 'mp3';
  if (mime.includes('flac')) return 'flac';
  if (mime.includes('wav')) return 'wav';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('mp4') || mime.includes('m4a')) return 'm4a';
  if (mime.includes('aac')) return 'aac';
  return 'mp3';
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ================= Recherche musicale dans le bot ================= */

const SEARCH_TTL_MS = 15 * 60 * 1000;
/** Derniers résultats par conversation (processus unique : worker local ou serveur webhook). */
const chatSearch = new Map<string, { results: ExternalTrack[]; at: number }>();

function rememberSearch(chatId: string | number, results: ExternalTrack[]): void {
  // purge légère des vieilles entrées
  const now = Date.now();
  for (const [k, v] of chatSearch) if (now - v.at > SEARCH_TTL_MS) chatSearch.delete(k);
  chatSearch.set(String(chatId), { results, at: now });
}

function takeSelection(chatId: string | number, text: string): ExternalTrack | null {
  const entry = chatSearch.get(String(chatId));
  if (!entry || Date.now() - entry.at > SEARCH_TTL_MS) {
    if (entry) chatSearch.delete(String(chatId));
    return null;
  }
  const m = text.match(/^([0-9]{1,2})$/);
  if (!m) return null;
  const idx = Number(m[1]) - 1;
  if (idx < 0 || idx >= entry.results.length) return null;
  return entry.results[idx];
}

async function handleBotSearch(user: SessionUser, chatId: string | number, query: string): Promise<void> {
  await tgSendMessage(chatId, `🔎 Recherche de « ${escapeHtml(query)} »…`);
  let results: ExternalTrack[] = [];
  try {
    results = await searchExternalTracks(query, 5);
  } catch (e) {
    logEvent('error', 'Recherche bot échouée', { error: String(e) });
    await tgSendMessage(chatId, '❌ La recherche est indisponible pour le moment. Réessayez plus tard.');
    return;
  }
  if (results.length === 0) {
    await tgSendMessage(chatId, `Aucun résultat pour « ${escapeHtml(query)} ».\nEssayez d'autres mots-clés, ou envoyez directement un fichier audio.`);
    return;
  }
  rememberSearch(chatId, results);
  const lines = results
    .map((r, i) => `${i + 1}. <b>${escapeHtml(r.title)}</b> — ${escapeHtml(r.artist)}`)
    .join('\n');
  await tgSendMessage(
    chatId,
    `🎵 Voici ce que j'ai trouvé :\n\n${lines}\n\nRépondez avec le numéro (1-${results.length}) pour recevoir votre musique.`
  );
}

async function deliverSelection(user: SessionUser, chatId: string | number, track: ExternalTrack): Promise<void> {
  try {
    await tgSendMessage(chatId, `⏳ Préparation de « ${escapeHtml(track.title)} »…`);
    const res = await fetch(track.downloadUrl, { redirect: 'follow' });
    if (!res.ok) throw new ApiError(`Téléchargement impossible (HTTP ${res.status}).`, 502, 'download_failed');
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > TELEGRAM_BOTAPI_DOWNLOAD_LIMIT) {
      await tgSendMessage(chatId, '⚠️ Ce fichier dépasse 20 Mo (limite de l\'API Bot).');
      return;
    }
    const clean = (s: string) => s.replace(/[\\/:*?"<>|]/g, '').slice(0, 120).trim() || 'inconnu';
    const filename = `${clean(track.artist)} - ${clean(track.title)}.mp3`;
    const imported = await importAudioBuffer({
      userId: user.id,
      buffer,
      originalName: filename,
      source: 'telegram-search',
      fallback: { title: track.title, artist: track.artist },
    });
    const sent = await tgSendAudio(chatId, buffer, filename, track.title, track.artist);
    await tgSendMessage(
      chatId,
      `✅ <b>${escapeHtml(imported.title)}</b> — ${escapeHtml(imported.artist)} ajouté à votre bibliothèque SONORA.${sent ? '\n🎧 Le fichier est au-dessus ↑' : ''}`
    );
  } catch (e: any) {
    const msg = e instanceof ApiError ? e.message : 'Erreur inattendue pendant l’import.';
    logEvent('error', 'Livraison recherche Telegram échouée', { error: String(e) });
    await tgSendMessage(chatId, `❌ ${escapeHtml(msg)}`);
  }
}

/* ================= Gestion des updates ================= */

export async function handleTelegramUpdate(update: any): Promise<void> {
  const msg = update?.message || update?.edited_message;
  if (!msg || !msg.from) return; // canaux, callbacks non gérés

  const chatId: number | string = msg.chat?.id;
  const from = { id: msg.from.id as number, username: msg.from.username as string | undefined };
  const user = findUserByTelegramId(String(from.id));

  // --- Texte ---
  if (typeof msg.text === 'string') {
    const text = msg.text.trim();
    if (text.startsWith('/start')) {
      const token = text.replace('/start', '').trim();
      if (!token) {
        if (user) {
          await tgSendMessage(chatId, `Bonjour 👋 Tout est déjà en ordre : votre Telegram est relié à SONORA.\nEnvoyez-moi un fichier audio quand vous voulez, il rejoint votre bibliothèque.`);
        } else {
          await tgSendMessage(
            chatId,
            'Bonjour 👋\nPour relier ce compte à votre espace SONORA :\nOuvrez l’application → Telegram → appuyez sur « Se connecter ».\nEnsuite, revenez ici et appuyez sur Démarrer.'
          );
        }
        return;
      }
      try {
        const row = db
          .prepare('SELECT id, user_id, expires_at, used_at FROM telegram_link_tokens WHERE token = ?')
          .get(token) as any;
        if (!row || row.used_at) {
          await tgSendMessage(chatId, 'Ce code ne fonctionne plus.\nOuvrez SONORA → Telegram pour en obtenir un nouveau, puis réessayez.');
          return;
        }
        if (row.expires_at < Date.now()) {
          await tgSendMessage(chatId, 'Ce code a expiré.\nOuvrez SONORA → Telegram pour en obtenir un nouveau, puis réessayez.');
          return;
        }
        applyLink(row.user_id, from, chatId, token);
        const linked = findUserByTelegramId(String(from.id));
        await tgSendMessage(chatId, `C’est fait ✅\nVotre Telegram est maintenant relié à SONORA (@${linked?.username}).\nEnvoyez-moi un fichier audio : il rejoint directement votre bibliothèque.`);
      } catch (e: any) {
        await tgSendMessage(chatId, `❌ ${e instanceof ApiError ? e.message : 'La connexion a échoué. Réessayez.'}`);
      }
      return;
    }
    if (text.startsWith('/help')) {
      await tgSendMessage(
        chatId,
        'Voici ce que je peux faire pour vous 🎵\n\n• Envoyez-moi le <b>nom d’une musique</b> → je vous en propose quelques-unes, répondez 1, 2, 3… pour la recevoir.\n• Envoyez-moi un <b>fichier audio</b> → il rejoint votre bibliothèque SONORA.\n\n(Vous pouvez m’envoyer des fichiers jusqu’à 20 Mo.)'
      );
      return;
    }
    // Sélection d'un résultat de recherche précédent (« 1 », « 2 »…)
    const selection = takeSelection(chatId, text);
    if (selection) {
      if (!user) {
        await tgSendMessage(chatId, 'Votre compte n’est pas encore relié à SONORA.\nOuvrez l’application → Telegram → « Se connecter », puis revenez ici.');
        return;
      }
      await deliverSelection(user, chatId, selection);
      return;
    }
    if (user) {
      // Tout autre texte = recherche musicale
      await handleBotSearch(user, chatId, text);
    } else {
      await tgSendMessage(
        chatId,
        'Votre compte n’est pas encore relié à SONORA.\nOuvrez l’application → Telegram → « Se connecter », puis appuyez sur Démarrer ici.\nAprès ça, envoyez-moi simplement le nom d’une musique 🎵'
      );
    }
    return;
  }

  // --- Audio / document / voice ---
  let meta: TgFileMeta | null = null;
  if (msg.audio) {
    meta = {
      kind: 'audio',
      fileId: msg.audio.file_id,
      fileName: msg.audio.file_name,
      performer: msg.audio.performer,
      title: msg.audio.title,
      mimeType: msg.audio.mime_type,
      fileSize: msg.audio.file_size,
    };
  } else if (msg.document && isAudioDocument(msg.document)) {
    meta = {
      kind: 'document',
      fileId: msg.document.file_id,
      fileName: msg.document.file_name,
      mimeType: msg.document.mime_type,
      fileSize: msg.document.file_size,
    };
  } else if (msg.voice) {
    meta = {
      kind: 'voice',
      fileId: msg.voice.file_id,
      mimeType: msg.voice.mime_type,
      fileSize: msg.voice.file_size,
    };
  }

  if (meta) {
    if (!user) {
      await tgSendMessage(
        chatId,
        '🔗 Votre compte n’est pas lié à SONORA.\n1️⃣ Ouvrez SONORA → Paramètres → Telegram\n2️⃣ Générez un code de connexion\n3️⃣ Envoyez-moi <code>/start VOTRE_CODE</code>\nPuis renvoyez ce fichier.'
      );
      return;
    }
    if (meta.kind === 'voice' && !meta.title) {
      meta.title = `Message vocal ${new Date().toLocaleString('fr-FR')}`;
    }
    await importTgFile(user, chatId, meta);
    return;
  }

  if (msg.photo || msg.video || msg.video_note || msg.sticker) {
    await tgSendMessage(chatId, 'Seuls les fichiers audio (mp3, flac, ogg, m4a…) peuvent être importés.');
  }
}

function isAudioDocument(doc: any): boolean {
  const mime = (doc.mime_type || '').toLowerCase();
  if (mime.startsWith('audio/')) return true;
  const name = (doc.file_name || '').toLowerCase();
  return /\.(mp3|flac|wav|ogg|oga|opus|m4a|aac)$/.test(name);
}

export { tgSendMessage };
