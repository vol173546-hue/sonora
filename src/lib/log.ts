import { db } from '@/db';

export type LogLevel = 'info' | 'warn' | 'error';

/** Journalisation technique en base (consultable dans l'admin). Best-effort. */
export function logEvent(level: LogLevel, message: string, context?: unknown): void {
  try {
    db.prepare(
      'INSERT INTO app_logs (level, message, context, created_at) VALUES (?, ?, ?, ?)'
    ).run(level, message.slice(0, 2000), context ? JSON.stringify(context).slice(0, 4000) : null, Date.now());
  } catch {
    // ne jamais casser une requête à cause du logger
  }
}
