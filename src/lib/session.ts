import { db } from '@/db';
import { SESSION_TTL_MS } from './config';
import { newId, newToken } from './ids';
import { createHash } from 'node:crypto';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  bio: string;
  avatarPath: string | null;
  role: 'user' | 'admin';
  telegramUserId: string | null;
  telegramUsername: string | null;
  storageLimitBytes: number | null;
  suspendedAt: number | null;
  createdAt: number;
}

const USER_COLS = `id, username, email, password_hash, display_name, bio, avatar_path, role,
  telegram_user_id, telegram_username, storage_limit_bytes, suspended_at, created_at`;

function rowToUser(row: any): SessionUser | null {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name || '',
    bio: row.bio || '',
    avatarPath: row.avatar_path,
    role: row.role === 'admin' ? 'admin' : 'user',
    telegramUserId: row.telegram_user_id,
    telegramUsername: row.telegram_username,
    storageLimitBytes: row.storage_limit_bytes,
    suspendedAt: row.suspended_at ?? null,
    createdAt: row.created_at,
  };
}

export function createSession(userId: string, userAgent = ''): { token: string; expiresAt: number } {
  const token = newToken(32);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, user_agent, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(newId(), userId, sha256(token), userAgent.slice(0, 300), expiresAt, Date.now());
  return { token, expiresAt };
}

export function destroySession(token: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

/** Résout la session depuis un token de cookie brut. Renvoie null si invalide/expirée/suspendue. */
export function getUserByToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.email, u.display_name, u.bio, u.avatar_path, u.role,
              u.telegram_user_id, u.telegram_username, u.storage_limit_bytes, u.suspended_at, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(sha256(token), Date.now()) as any;
  if (!row) return null;
  if (row.suspended_at) return null;
  return rowToUser(row);
}

export function findUserById(id: string): SessionUser | null {
  const row = db.prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).get(id) as any;
  return rowToUser(row);
}

export function findUserByUsername(username: string): (SessionUser & { passwordHash: string }) | null {
  const row = db
    .prepare(`SELECT ${USER_COLS} FROM users WHERE username = ? COLLATE NOCASE`)
    .get(username) as any;
  if (!row) return null;
  return { ...rowToUser(row)!, passwordHash: row.password_hash };
}

export function findUserByEmail(email: string): (SessionUser & { passwordHash: string }) | null {
  const row = db
    .prepare(`SELECT ${USER_COLS} FROM users WHERE email = ? COLLATE NOCASE`)
    .get(email) as any;
  if (!row) return null;
  return { ...rowToUser(row)!, passwordHash: row.password_hash };
}

export function findUserByTelegramId(telegramId: string): SessionUser | null {
  const row = db
    .prepare(`SELECT ${USER_COLS} FROM users WHERE telegram_user_id = ?`)
    .get(String(telegramId)) as any;
  return rowToUser(row);
}

export function purgeExpiredSessions(): void {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
}
