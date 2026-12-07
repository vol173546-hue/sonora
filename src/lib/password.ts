import bcrypt from 'bcryptjs';

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** Mot de passe temporaire lisible pour les réinitialisations admin. */
export function generateTempPassword(): string {
  const words = ['echo', 'pulse', 'nova', 'riffs', 'basal', 'volt', 'lumen', 'chorus'];
  const w = words[Math.floor(Math.random() * words.length)];
  const n = Math.floor(1000 + Math.random() * 9000);
  return `${w}-${n}!`;
}
