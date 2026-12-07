import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireUser } from '@/lib/api';
import { verifyPassword } from '@/lib/password';
import { db } from '@/db';
import { deleteQuiet } from '@/lib/files';

const Body = z.object({
  password: z.string().min(1),
  confirmation: z.literal('SUPPRIMER'),
});

/** Suppression définitive du compte : fichiers, morceaux, playlists, publications, sessions. */
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const body = Body.safeParse(await req.json());
    if (!body.success) return fail('Tapez SUPPRIMER pour confirmer.', 400, 'validation');

    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as any;
    if (!(await verifyPassword(body.data.password, row.password_hash))) {
      return fail('Mot de passe incorrect.', 403, 'wrong_password');
    }

    // Fichiers appartenant à l'utilisateur
    const tracks = db.prepare('SELECT file_path, cover_path FROM tracks WHERE user_id = ?').all(user.id) as any[];
    for (const t of tracks) {
      deleteQuiet(t.file_path);
      deleteQuiet(t.cover_path);
    }
    const playlists = db.prepare('SELECT cover_path FROM playlists WHERE user_id = ?').all(user.id) as any[];
    for (const p of playlists) deleteQuiet(p.cover_path);
    deleteQuiet(user.avatarPath);
    // Bannière de profil (sélectionnée depuis self.cover_path)
    const extra = db.prepare('SELECT cover_path FROM users WHERE id = ?').get(user.id) as any;
    if (extra?.cover_path) deleteQuiet(extra.cover_path);

    db.prepare('DELETE FROM users WHERE id = ?').run(user.id); // cascades SQL
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
