import { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkOrigin, errorResponse, json, fail, requireAdmin, ApiError } from '@/lib/api';
import { db } from '@/db';
import { getSettings, setSetting } from '@/lib/settings';

export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const s = getSettings();
    return json({
      maxUploadMb: s.maxUploadMb(),
      defaultStorageGb: s.defaultStorageGb(),
      registrationOpen: s.registrationOpen(),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

const PatchBody = z.object({
  maxUploadMb: z.number().min(1).max(2048).optional(),
  defaultStorageGb: z.number().min(0.1).max(100000).optional(),
  registrationOpen: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    checkOrigin(req);
    requireAdmin(req);
    const body = PatchBody.safeParse(await req.json());
    if (!body.success) return fail('Paramètres invalides.', 400, 'validation');
    const d = body.data;
    if (d.maxUploadMb !== undefined) setSetting('max_upload_mb', String(d.maxUploadMb));
    if (d.defaultStorageGb !== undefined) setSetting('default_storage_gb', String(d.defaultStorageGb));
    if (d.registrationOpen !== undefined) setSetting('registration_open', d.registrationOpen ? '1' : '0');
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
