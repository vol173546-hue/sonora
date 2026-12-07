import path from 'node:path';

export const PROJECT_ROOT = process.cwd();
export const DATA_DIR = path.resolve(PROJECT_ROOT, process.env.SONORA_DATA_DIR || 'data');
export const AUDIO_DIR = path.join(DATA_DIR, 'audio');
export const COVER_DIR = path.join(DATA_DIR, 'covers');
export const AVATAR_DIR = path.join(DATA_DIR, 'avatars');

export const APP_URL = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
export const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
export const TELEGRAM_BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || '';
export const TELEGRAM_WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET || '';
/** Bot Cyber (recherche musicale) — à ouvrir par l'utilisateur à la 2ᵉ étape de connexion. */
export const TELEGRAM_CYBER_BOT_USERNAME = (
  process.env.TELEGRAM_CYBER_BOT_USERNAME ||
  process.env.TELEGRAM_BRIDGE_FROM ||
  ''
).replace(/^@/, '');
// Optionnel : clé API Jamendo (gratuite sur developer.jamendo.com) pour la recherche
// de musiques libres. Sans clé, la recherche du bot utilise Internet Archive.
export const JAMENDO_CLIENT_ID = process.env.JAMENDO_CLIENT_ID || '';
export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const SESSION_COOKIE = 'sonora_session';
export const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;
export const LINK_TOKEN_TTL_MS = 24 * 3600 * 1000;
export const RESET_TOKEN_TTL_MS = 2 * 3600 * 1000;

// Limites par défaut (modifiables dans l'admin → table settings).
export const DEFAULT_MAX_UPLOAD_MB = 100;
export const DEFAULT_STORAGE_GB = 10;
export const TELEGRAM_BOTAPI_DOWNLOAD_LIMIT = 20 * 1024 * 1024; // limite réelle de l'API Bot Telegram

export const AUDIO_EXT_MIME: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.mp4': 'audio/mp4',
};

export const IMAGE_EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
