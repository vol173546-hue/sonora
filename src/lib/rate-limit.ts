/** Limiteur de débit en mémoire (auto-hébergé, un seul process). */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, max: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }
  if (b.count >= max) {
    return { ok: false, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  }
  b.count++;
  return { ok: true, retryAfterSec: 0 };
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  // Le client contrôle le début de la chaîne ; seul le DERNIER hop est ajouté
  // par le proxy de confiance (Render) — les précédents sont usurpables.
  if (fwd) return fwd.split(',').pop()!.trim();
  return req.headers.get('x-real-ip') || 'local';
}
