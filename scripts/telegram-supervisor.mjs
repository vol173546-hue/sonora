/**
 * Superviseur SONORA Telegram — lance le poll et le pont et les relance
 * automatiquement s'ils quittent (redémarrage réseau auto-guérison).
 * Usage : node scripts/telegram-supervisor.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const WORKERS = [
  { name: 'poll', cmd: 'npx', args: ['tsx', 'scripts/telegram-poll.ts'], log: 'poll.log' },
  { name: 'pont', cmd: 'npx', args: ['tsx', 'scripts/telegram-bridge.ts'], log: 'bridge.log' },
];

let stopping = false;
const stamp = () => new Date().toLocaleTimeString('fr-FR');

function run(worker) {
  if (stopping) return;
  const fd = fs.openSync(path.resolve(worker.log), 'a');
  const child = spawn(worker.cmd, worker.args, { shell: process.platform === 'win32', stdio: ['ignore', fd, fd] });
  fs.closeSync(fd); // le processus enfant garde son propre handle ouvert
  console.log(`[${stamp()}] ▶ ${worker.name} démarré (pid ${child.pid})`);
  child.on('exit', (code) => {
    if (stopping) return;
    console.log(`[${stamp()}] ✋ ${worker.name} a quitté (code ${code}) — relance dans 3 s`);
    setTimeout(() => run(worker), 3000);
  });
}

console.log(`[${stamp()}] 👀 Superviseur SONORA Telegram actif (Ctrl+C pour arrêter)`);
for (const w of WORKERS) run(w);

process.on('SIGINT', () => {
  stopping = true;
  console.log('\nArrêt du superviseur.');
  process.exit(0);
});
