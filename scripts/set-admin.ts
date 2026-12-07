/**
 * Désigne l'administrateur unique de l'application.
 * Usage : npm run set-admin -- <username>
 * Le compte indiqué passe admin ; tout autre compte admin repasse simple
 * utilisateur (un seul admin à la fois, par conception).
 */
import './env';
import { db } from '../src/db';
import { logEvent } from '../src/lib/log';

const username = (process.argv[2] || '').trim().replace(/^@/, '');
if (!username) {
  console.error('Usage : npm run set-admin -- <username>');
  process.exit(1);
}

const target = db.prepare('SELECT id, username, role FROM users WHERE username = ? COLLATE NOCASE').get(username) as any;
if (!target) {
  console.error(`Compte introuvable : ${username}`);
  process.exit(1);
}

const demoted = db
  .prepare("SELECT username FROM users WHERE role = 'admin' AND id != ?")
  .all(target.id) as { username: string }[];

db.transaction(() => {
  db.prepare("UPDATE users SET role = 'user', updated_at = ? WHERE role = 'admin' AND id != ?").run(Date.now(), target.id);
  db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE id = ?").run(Date.now(), target.id);
  // Sécurité : débloque le compte cible s'il était suspendu.
  db.prepare('UPDATE users SET suspended_at = NULL WHERE id = ?').run(target.id);
})();

console.log(`✅ ${target.username} est maintenant l'administrateur unique.` + (demoted.length ? ` (anciens admin rétrogradés : ${demoted.map((d) => d.username).join(', ')})` : ''));
logEvent('info', `set-admin : ${target.username} promu administrateur unique`);
