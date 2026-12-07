/**
 * Réinitialisation complète de l'espace : supprime tous les contenus
 * (morceaux, pochettes, playlists, publications, commentaires, likes,
 * abonnements, historique d'écoute, favoris, signalements) ainsi que
 * les fichiers audio/covers correspondants, et tous les comptes SAUF
 * « demo » et « admin ». Les sessions des comptes conservés sont gardées.
 *
 * Usage : npm run reset-content
 */
import './env';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../src/db';
import { AUDIO_DIR, COVER_DIR } from '../src/lib/config';
import { logEvent } from '../src/lib/log';

const KEEP = ['demo', 'admin'];

const kept = db
  .prepare(
    `SELECT id, username FROM users WHERE username IN (${KEEP.map(() => '?').join(',')}) COLLATE NOCASE`
  )
  .all(...KEEP) as { id: string; username: string }[];
const keptIds = kept.map((u) => u.id);
console.log('Comptes conservés :', kept.map((u) => u.username).join(', '));

const wipe = db.transaction(() => {
  db.prepare('DELETE FROM tracks').run();
  db.prepare('DELETE FROM favorites').run();
  db.prepare('DELETE FROM play_history').run();
  db.prepare('DELETE FROM playlist_tracks').run();
  db.prepare('DELETE FROM saved_playlists').run();
  db.prepare('DELETE FROM playlists').run();
  db.prepare('DELETE FROM post_likes').run();
  db.prepare('DELETE FROM comments').run();
  db.prepare('DELETE FROM posts').run();
  db.prepare('DELETE FROM follows').run();
  db.prepare('DELETE FROM reports').run();
  db.prepare('DELETE FROM telegram_link_tokens').run();
  db.prepare(`DELETE FROM sessions WHERE user_id NOT IN (${keptIds.map(() => '?').join(',')})`).run(...keptIds);
  // Avatars/bannières supprimés du disque → on réinitialise aussi les chemins.
  db.prepare('UPDATE users SET cover_path = NULL, avatar_path = NULL').run();
  db.prepare(`DELETE FROM users WHERE id NOT IN (${keptIds.map(() => '?').join(',')})`).run(...keptIds);
  // Réinitialise les compteurs d'auto-incrément éventuels.
  db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('tracks','posts','comments')").run();
});
wipe();

// Fichiers : tout l'audio et toutes les pochettes (y compris bannières de test).
const rmDir = (dir: string) => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir)) {
    fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
  }
};
rmDir(AUDIO_DIR);
rmDir(COVER_DIR);

const counts = ['users', 'tracks', 'posts', 'playlists', 'follows', 'play_history'].map((t) => {
  const n = (db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get() as { c: number }).c;
  return `${t}=${n}`;
});
console.log('Base nettoyée →', counts.join(' · '));
logEvent('info', 'Réinitialisation du contenu effectuée');
