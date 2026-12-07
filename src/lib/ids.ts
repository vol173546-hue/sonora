import { randomUUID, randomBytes } from 'node:crypto';

export const newId = (): string => randomUUID();

/** Jetons d'URL / sessions : aléatoires, encodés URL-safe. */
export const newToken = (bytes = 32): string => randomBytes(bytes).toString('base64url');
