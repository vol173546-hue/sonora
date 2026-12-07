import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, requireUser } from '@/lib/api';
import { selfJSON } from '@/lib/self';
import { db } from '@/db';

export async function GET(req: NextRequest) {
  try {
    const user = requireUser(req);
    return json(selfJSON(user));
  } catch (e) {
    return errorResponse(e);
  }
}

const PatchBody = z.object({
  displayName: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(500).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    checkOrigin(req);
    const user = requireUser(req);
    const body = PatchBody.safeParse(await req.json());
    if (!body.success) return json({ error: 'Données invalides.' }, 400);
    const { displayName, bio } = body.data;
    db.prepare('UPDATE users SET display_name = COALESCE(?, display_name), bio = COALESCE(?, bio), updated_at = ? WHERE id = ?').run(
      displayName ?? null, bio ?? null, Date.now(), user.id
    );
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
