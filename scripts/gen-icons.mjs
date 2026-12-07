/**
 * Génère les icônes PNG du manifest (public/icon-192.png, icon-512.png,
 * icon-maskable-512.png) à partir des SVG sources, si absentes.
 * Utilisé en build sur Render : le dépôt ne contient que les SVG (texte).
 */
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import path from 'node:path';

const pub = path.resolve(import.meta.dirname, '..', 'public');
const jobs = [
  { src: 'icon.svg', out: 'icon-192.png', size: 192 },
  { src: 'icon.svg', out: 'icon-512.png', size: 512 },
  { src: 'icon-maskable.svg', out: 'icon-maskable-512.png', size: 512 },
];

for (const j of jobs) {
  const out = path.join(pub, j.out);
  if (existsSync(out)) continue;
  await sharp(path.join(pub, j.src), { density: 300 }).resize(j.size, j.size).png().toFile(out);
  console.log(`✓ ${j.out}`);
}
