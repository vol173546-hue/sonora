import { db } from '@/db';
import { DEFAULT_MAX_UPLOAD_MB, DEFAULT_STORAGE_GB, TELEGRAM_BOTAPI_DOWNLOAD_LIMIT } from './config';

const DEFAULTS: Record<string, string> = {
  max_upload_mb: String(DEFAULT_MAX_UPLOAD_MB),
  default_storage_gb: String(DEFAULT_STORAGE_GB),
  registration_open: '1',
};

function getRaw(key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

function getNum(key: string): number {
  const raw = getRaw(key);
  const parsed = raw !== null ? Number(raw) : Number(DEFAULTS[key]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : Number(DEFAULTS[key]);
}

export const getSettings = () => ({
  maxUploadBytes: () => getNum('max_upload_mb') * 1024 * 1024,
  maxUploadMb: () => getNum('max_upload_mb'),
  defaultStorageBytes: () => getNum('default_storage_gb') * 1024 * 1024 * 1024,
  defaultStorageGb: () => getNum('default_storage_gb'),
  registrationOpen: () => (getRaw('registration_open') ?? DEFAULTS.registration_open) === '1',
  telegramDownloadLimit: TELEGRAM_BOTAPI_DOWNLOAD_LIMIT,
});

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

export type Settings = ReturnType<typeof getSettings>;
