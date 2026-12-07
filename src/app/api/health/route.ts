/** Health check pour Render (et tout superviseur). */
import { NextRequest } from 'next/server';
import { json } from '@/lib/api';
import { db } from '@/db';

export async function GET(req: NextRequest) {
  try {
    db.prepare('SELECT 1').get();
    return json({ ok: true, app: 'sonora', time: Date.now() });
  } catch {
    return json({ ok: false }, 503);
  }
}
