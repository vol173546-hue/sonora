import { db } from '@/db';
import { SessionUser } from './session';
import { getStorageUsedBytes, getStorageLimitBytes } from './import';

/** Profil complet de l'utilisateur connecté (données privées incluses). */
export function selfJSON(user: SessionUser) {
  const used = getStorageUsedBytes(user.id);
  const limit = getStorageLimitBytes(user.id, user.storageLimitBytes);
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName || user.username,
    bio: user.bio,
    role: user.role,
    avatarUrl: user.avatarPath ? `/api/auth/avatar?v=${user.createdAt}` : null,
    createdAt: user.createdAt,
    storage: { usedBytes: used, limitBytes: limit },
    telegram: {
      linked: !!user.telegramUserId,
      username: user.telegramUsername || null,
    },
  };
}
