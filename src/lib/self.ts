import { db } from '@/db';
import { SessionUser } from './session';
import { getStorageUsedBytes, getStorageLimitBytes } from './import';

/** Profil complet de l'utilisateur connecté (données privées incluses). */
export function selfJSON(user: SessionUser) {
  const used = getStorageUsedBytes(user.id);
  const limit = getStorageLimitBytes(user.id, user.storageLimitBytes);
  const extra = db
    .prepare('SELECT cover_path, updated_at, created_at FROM users WHERE id = ?')
    .get(user.id) as any;
  // Cache-buster : updated_at change à chaque upload (avatar/bannière) →
  // le navigateur recharge l'image immédiatement après modification.
  const stamp = extra?.updated_at || extra?.created_at || user.createdAt;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName || user.username,
    bio: user.bio,
    role: user.role,
    avatarUrl: user.avatarPath ? `/api/auth/avatar?v=${stamp}` : null,
    coverUrl: extra?.cover_path ? `/api/users/${user.username}/cover?v=${stamp}` : null,
    createdAt: user.createdAt,
    storage: { usedBytes: used, limitBytes: limit },
    telegram: {
      linked: !!user.telegramUserId,
      username: user.telegramUsername || null,
    },
  };
}
