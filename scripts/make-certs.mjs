/**
 * Génère les certificats HTTPS de développement (certificates/).
 *
 * Crée une petite autorité de certification locale (sonora-ca) puis un
 * certificat serveur signé par elle, couvrant localhost et l'IP du réseau
 * local. Idempotent : ne régénère que si absent ou si l'IP a changé.
 *
 * Usage :  node scripts/make-certs.mjs [--force]
 * Sur le téléphone, importer `certificates/sonora-ca.crt`
 * (Paramètres → Sécurité → Chiffrement et identifiants → Installer un
 * certificat → Autorité de certification) pour ne plus avoir d'alerte.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';

const root = join(import.meta.dirname, '..');
const dir = join(root, 'certificates');
const force = process.argv.includes('--force');

// Toutes les IPv4 locales (ex. 192.168.1.103), adaptateurs virtuels inclus
const ips = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal)
  .map((i) => i.address);
const ip = ips[0] || '192.168.1.103';

const marker = join(dir, '.san-ip');
if (
  !force &&
  existsSync(join(dir, 'sonora-ca.crt')) &&
  existsSync(join(dir, 'sonora-key.pem')) &&
  existsSync(join(dir, 'sonora-cert.pem')) &&
  existsSync(marker) &&
  readFileSync(marker, 'utf8').trim() === ip
) {
  console.log(`Certificats déjà présents (IP ${ip}) — rien à faire.`);
  process.exit(0);
}

mkdirSync(dir, { recursive: true });
const o = { cwd: dir, stdio: 'inherit' };

// 1. Autorité de certification locale (valable 10 ans)
execFileSync(
  'openssl',
  ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '3650',
    '-keyout', 'sonora-ca.key', '-out', 'sonora-ca.crt',
    '-subj', '/CN=SONORA Local CA'],
  o
);

// 2. Clé serveur + demande de signature
execFileSync(
  'openssl',
  ['req', '-newkey', 'rsa:2048', '-nodes',
    '-keyout', 'sonora-key.pem', '-out', 'sonora-req.csr',
    '-subj', '/CN=SONORA Dev'],
  o
);

// 3. Certificat serveur (valable 3 ans) : localhost + toutes les IP locales
writeFileSync(
  join(dir, 'san.cnf'),
  [
    'subjectAltName = DNS:localhost, ' + ips.map((a) => 'IP:' + a).join(', '),
    'extendedKeyUsage = serverAuth',
  ].join('\n')
);
execFileSync(
  'openssl',
  ['x509', '-req', '-in', 'sonora-req.csr',
    '-CA', 'sonora-ca.crt', '-CAkey', 'sonora-ca.key', '-CAcreateserial',
    '-days', '1095', '-extfile', 'san.cnf', '-out', 'sonora-cert.pem'],
  o
);

writeFileSync(marker, ip + '\n');
console.log(`\nCertificats générés dans certificates/ pour localhost et ${ip}.`);
console.log(`Sur le téléphone : importer certificates/sonora-ca.crt pour supprimer l'alerte de sécurité.`);
