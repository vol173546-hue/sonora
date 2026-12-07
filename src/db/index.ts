import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '@/lib/config';
import { SCHEMA_V1, SCHEMA_V2 } from './schema';

const MIGRATIONS: string[] = [SCHEMA_V1, SCHEMA_V2];

function createDb(): Database.Database {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(path.join(DATA_DIR, 'sonora.db'));
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  const version = (db.pragma('user_version', { simple: true }) as number) || 0;
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
  return db;
}

// Cache global pour éviter plusieurs instances sous HMR Next.js.
const g = globalThis as unknown as { __sonoraDb?: Database.Database };
export const db: Database.Database = g.__sonoraDb ?? (g.__sonoraDb = createDb());

// Purge des sessions expirées et de l'historique ancien au démarrage (et une fois par jour).
const purge = () => {
  try {
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('DELETE FROM play_history WHERE played_at < ?').run(Date.now() - 90 * 24 * 3600 * 1000);
  } catch {
    /* la table n'existe peut-être pas encore (première migration) */
  }
};
purge();
const gPurge = globalThis as unknown as { __sonoraPurgeTimer?: NodeJS.Timeout };
if (!gPurge.__sonoraPurgeTimer) {
  gPurge.__sonoraPurgeTimer = setInterval(purge, 24 * 3600 * 1000);
  gPurge.__sonoraPurgeTimer.unref?.();
}
