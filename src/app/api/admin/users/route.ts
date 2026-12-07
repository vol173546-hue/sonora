import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, escapeLike, json, fail, requireAdmin, ApiError } from '@/lib/api';
import { db } from '@/db';
import { deleteQuiet } from '@/lib/files';

/** Liste des utilisateurs (recherche + tri). */
export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const url = new URL(req.url);
    const q = (url.searchParams.get('q') || '').trim();
    const like = `%${escapeLike(q)}%`;
    const total = (db
      .prepare(
        `SELECT COUNT(*) AS c FROM users u
         WHERE (u.username LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.display_name LIKE ? ESCAPE '\\')`
      )
      .get(like, like, like) as any).c;
    const rows = db
      .prepare(
        `SELECT u.id, u.username, u.email, u.display_name, u.role, u.suspended_at, u.created_at, u.telegram_username,
                (SELECT COUNT(*) FROM tracks t WHERE t.user_id = u.id) AS tracks_count,
                (SELECT COALESCE(SUM(size_bytes),0) FROM tracks t WHERE t.user_id = u.id) AS storage_bytes,
                (SELECT COUNT(*) FROM playlists p WHERE p.user_id = u.id) AS playlists_count
         FROM users u
         WHERE (u.username LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.display_name LIKE ? ESCAPE '\\')
         ORDER BY u.created_at ASC LIMIT 1000`
      )
      .all(like, like, like) as any[];
    return json({
      total,
      items: rows.map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email,
        displayName: u.display_name,
        role: u.role,
        suspended: !!u.suspended_at,
        telegramUsername: u.telegram_username,
        createdAt: u.created_at,
        tracksCount: u.tracks_count,
        storageBytes: u.storage_bytes,
        playlistsCount: u.playlists_count,
      })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

const PatchBody = z.object({
  userId: z.string().min(1),
  action: z.enum(['suspend', 'unsuspend', 'promote', 'demote', 'set_storage_gb']),
  storageGb: z.number().min(0.1).max(100000).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    checkOrigin(req);
    const admin = requireAdmin(req);
    const body = PatchBody.safeParse(await req.json());
    if (!body.success) return fail('Requête invalide.', 400, 'validation');
    const { userId, action, storageGb } = body.data;

    const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(userId) as any;
    if (!target) throw new ApiError('Utilisateur introuvable.', 404, 'not_found');

    switch (action) {
      case 'suspend':
        if (target.id === admin.id) throw new ApiError('Vous ne pouvez pas suspendre votre propre compte.', 400, 'self');
        if (target.role === 'admin') throw new ApiError("L'administrateur unique ne peut pas être suspendu.", 403, 'single_admin');
        db.prepare('UPDATE users SET suspended_at = ?, updated_at = ? WHERE id = ?').run(Date.now(), Date.now(), userId);
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
        break;
      case 'unsuspend':
        db.prepare('UPDATE users SET suspended_at = NULL, updated_at = ? WHERE id = ?').run(Date.now(), userId);
        break;
      case 'promote':
        // Un seul compte admin à la fois : promotion refusée s'il en existe déjà un autre.
        {
          const otherAdmin = db
            .prepare("SELECT id FROM users WHERE role = 'admin' AND id != ? LIMIT 1")
            .get(userId);
          if (otherAdmin) throw new ApiError('Un seul compte administrateur est autorisé. Rétrogradez-le d\u2019abord.', 403, 'single_admin');
        }
        db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE id = ?").run(Date.now(), userId);
        break;
      case 'demote':
        if (target.id === admin.id) throw new ApiError('Vous ne pouvez pas vous retirer les droits admin.', 400, 'self');
        db.prepare("UPDATE users SET role = 'user', updated_at = ? WHERE id = ?").run(Date.now(), userId);
        break;
      case 'set_storage_gb': {
        if (!storageGb) return fail('storageGb requis.', 400, 'validation');
        const bytes = Math.round(storageGb * 1024 * 1024 * 1024);
        db.prepare('UPDATE users SET storage_limit_bytes = ?, updated_at = ? WHERE id = ?').run(bytes, Date.now(), userId);
        break;
      }
    }
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

const DeleteBody = z.object({ userId: z.string().min(1) });

/** Suppression définitive d'un compte par l'admin. */
export async function DELETE(req: NextRequest) {
  try {
    checkOrigin(req);
    const admin = requireAdmin(req);
    const body = DeleteBody.safeParse(await req.json());
    if (!body.success) return fail('userId requis.', 400, 'validation');
    if (body.data.userId === admin.id) throw new ApiError('Vous ne pouvez pas supprimer votre propre compte.', 400, 'self');

    const targetUser = db.prepare('SELECT id, role, username FROM users WHERE id = ?').get(body.data.userId) as any;
    if (!targetUser) throw new ApiError('Utilisateur introuvable.', 404, 'not_found');
    if (targetUser.role === 'admin') {
      throw new ApiError("L'administrateur unique ne peut pas être supprimé depuis l'interface.", 403, 'single_admin');
    }

    const files = db.prepare('SELECT file_path, cover_path FROM tracks WHERE user_id = ?').all(body.data.userId) as any[];
    for (const f of files) { deleteQuiet(f.file_path); deleteQuiet(f.cover_path); }
    const covers = db.prepare('SELECT cover_path FROM playlists WHERE user_id = ?').all(body.data.userId) as any[];
    for (const c of covers) deleteQuiet(c.cover_path);
    const extras = db.prepare('SELECT avatar_path, cover_path FROM users WHERE id = ?').get(body.data.userId) as any;
    if (extras?.avatar_path) deleteQuiet(extras.avatar_path);
    if (extras?.cover_path) deleteQuiet(extras.cover_path);

    db.prepare('DELETE FROM users WHERE id = ?').run(body.data.userId);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
