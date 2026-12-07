/**
 * Seed de démonstration SONORA — crée des comptes, des morceaux audio réellement générés
 * (synthèse WAV sans dépendance), des playlists, des abonnements et des publications.
 * Idempotent : ne fait rien si le compte de démonstration existe déjà.
 * Usage : npm run seed
 */
import './env';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../src/db';
import { hashPassword } from '../src/lib/password';
import { newId } from '../src/lib/ids';
import { AUDIO_DIR, COVER_DIR } from '../src/lib/config';
import { ensureDirs } from '../src/lib/files';

interface SeedTrack {
  title: string;
  artist: string;
  album: string;
  seed: number;
  userKey: 'demo' | 'nova';
}

const TRACKS: SeedTrack[] = [
  { title: 'Aurore Boréale', artist: 'Nuit Polaire', album: 'Sessions SONORA', seed: 11, userKey: 'demo' },
  { title: 'Rivage', artist: 'Nuit Polaire', album: 'Sessions SONORA', seed: 22, userKey: 'demo' },
  { title: 'Néon Doux', artist: 'Orbite Lente', album: 'Circuit Minuit', seed: 33, userKey: 'demo' },
  { title: 'Pulse Cardiaque', artist: 'Orbite Lente', album: 'Circuit Minuit', seed: 44, userKey: 'demo' },
  { title: 'Rue des Échos', artist: 'Bleu Mécanique', album: 'Villes Fantômes', seed: 55, userKey: 'demo' },
  { title: 'Verre Trempé', artist: 'Bleu Mécanique', album: 'Villes Fantômes', seed: 66, userKey: 'demo' },
  { title: 'Volt Solaire', artist: 'Chœur Static', album: 'Antennes', seed: 77, userKey: 'demo' },
  { title: 'Sonate pour Béton', artist: 'Chœur Static', album: 'Antennes', seed: 88, userKey: 'demo' },
  { title: 'Marée Basse', artist: 'Nova Bleue', album: 'Océan графique', seed: 99, userKey: 'nova' },
  { title: 'Corde à Vide', artist: 'Nova Bleue', album: 'Océan графique', seed: 111, userKey: 'nova' },
  { title: 'Tempête Douce', artist: 'Nova Bleue', album: 'Océan графique', seed: 123, userKey: 'nova' },
  { title: 'Phare', artist: 'Nova Bleue', album: 'Océan графique', seed: 137, userKey: 'nova' },
];

const SAMPLE_RATE = 22050;
const DURATION = 26; // secondes par morceau

/** Génère un vrai fichier WAV (PCM 16 bits) : basse + arpège pentatonique avec enveloppes. */
function synthWav(seed: number): Buffer {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

  const root = 110 * Math.pow(2, Math.floor(rnd() * 4) / 12); // La2 à Do#3
  const scale = [0, 3, 5, 7, 10, 12, 15, 17]; // pentatonique mineure
  const chordDegrees = [0, 3, 4, 1]; // progression
  const barLen = 3.25; // secondes par accord
  const noteLen = 0.3125;

  const n = SAMPLE_RATE * DURATION;
  const data = Buffer.alloc(n * 2);

  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const bar = Math.floor(t / barLen) % chordDegrees.length;
    const barT = t - Math.floor(t / barLen) * barLen;
    const chordRoot = root * Math.pow(2, scale[chordDegrees[bar]] / 12);

    // basse continue
    const bass = Math.sin(2 * Math.PI * chordRoot * 0.5 * t) * 0.16;
    // quinte discrète
    const fifth = Math.sin(2 * Math.PI * chordRoot * 0.75 * t) * 0.07;

    // arpège : une note par noteLen, cycle 0-2-4-2
    const noteIdx = Math.floor(barT / noteLen);
    const step = [0, 2, 4, 2][noteIdx % 4];
    const freq = chordRoot * Math.pow(2, scale[(step + (seed % 3)) % scale.length] / 12) * 2;
    const noteT = barT - noteIdx * noteLen;
    const env = Math.exp(-noteT * 6) * (noteT < 0.01 ? noteT / 0.01 : 1);
    const arp = (Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(4 * Math.PI * freq * t)) * 0.22 * env;

    // fondu global début/fin
    const fade = Math.min(1, t / 1.5, (DURATION - t) / 2);

    let v = (bass + fifth + arp) * fade;
    v = Math.max(-1, Math.min(1, v));
    data.writeInt16LE(Math.round(v * 32000), i * 2);
  }

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);

  return Buffer.concat([header, data]);
}

/** Pochette SVG déterministe (dégradé + ondes). */
function synthCover(seed: number, title: string): string {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const h1 = Math.floor(rnd() * 360);
  const h2 = (h1 + 40 + Math.floor(rnd() * 80)) % 360;
  const cy1 = 150 + rnd() * 120;
  const cy2 = 300 + rnd() * 150;
  const initial = title[0].toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="600" y2="600">
      <stop offset="0%" stop-color="hsl(${h1} 70% 45%)"/>
      <stop offset="100%" stop-color="hsl(${h2} 75% 28%)"/>
    </linearGradient>
  </defs>
  <rect width="600" height="600" fill="url(#g)"/>
  <circle cx="${180 + rnd() * 240}" cy="${cy1}" r="${90 + rnd() * 80}" fill="hsl(${h2} 80% 70%)" opacity="0.25"/>
  <circle cx="${120 + rnd() * 360}" cy="${cy2}" r="${60 + rnd() * 60}" fill="hsl(${h1} 85% 75%)" opacity="0.2"/>
  <g stroke="white" stroke-opacity="0.5" stroke-width="10" stroke-linecap="round">
    <line x1="150" y1="380" x2="150" y2="420"/>
    <line x1="190" y1="340" x2="190" y2="460"/>
    <line x1="230" y1="300" x2="230" y2="500"/>
    <line x1="270" y1="340" x2="270" y2="460"/>
    <line x1="310" y1="380" x2="310" y2="420"/>
  </g>
  <text x="300" y="580" font-family="sans-serif" font-size="40" font-weight="700" fill="white" fill-opacity="0.85" text-anchor="middle">${initial}</text>
</svg>`;
}

async function main() {
  const exists = db.prepare("SELECT id FROM users WHERE username = 'demo'").get();
  if (exists) {
    console.log('ℹ️  Seed déjà effectué (compte « demo » présent). Rien à faire.');
    return;
  }
  ensureDirs();

  const now = Date.now();
  const password = await hashPassword('demo1234');

  const users = [
    { key: 'admin', username: 'admin', email: 'admin@sonora.app', display: 'Alexandre (admin)', role: 'admin', bio: "Administrateur de cette instance SONORA." },
    { key: 'demo', username: 'demo', email: 'demo@sonora.app', display: 'Camille Démo', role: 'user', bio: "Mélomane curieux · électronique douce et post-rock. Compte de démonstration." },
    { key: 'nova', username: 'nova', email: 'nova@sonora.app', display: 'Nova', role: 'user', bio: "Ambient, nautique, everything in between." },
    { key: 'riffs', username: 'riffs', email: 'riffs@sonora.app', display: 'Riffs', role: 'user', bio: "Guitares saturées uniquement. 🎸" },
  ];

  const ids: Record<string, string> = {};
  for (const u of users) {
    const id = newId();
    ids[u.key] = id;
    db.prepare(
      `INSERT INTO users (id, username, email, password_hash, display_name, bio, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, u.username, u.email, password, u.display, u.bio, u.role, now - 40 * 24 * 3600 * 1000, now);
    console.log(`👤 ${u.role === 'admin' ? 'Admin' : 'Utilisateur'} créé : ${u.username} / demo1234`);
  }

  // Morceaux + pochettes
  const trackIds: Record<string, string> = {};
  let dayOffset = TRACKS.length;
  for (const t of TRACKS) {
    const id = newId();
    trackIds[t.title] = id;
    const userAudioDir = path.join(AUDIO_DIR, ids[t.userKey]);
    fs.mkdirSync(userAudioDir, { recursive: true });
    const audioRel = path.join('audio', ids[t.userKey], `${id}.wav`);
    fs.writeFileSync(path.join(userAudioDir, `${id}.wav`), synthWav(t.seed));
    const coverRel = path.join('covers', `${id}.svg`);
    fs.writeFileSync(path.join(COVER_DIR, `${id}.svg`), synthCover(t.seed, t.title));
    const createdAt = now - dayOffset-- * 36 * 3600 * 1000;
    db.prepare(
      `INSERT INTO tracks (id, user_id, title, artist, album, genre, year, duration_sec, format, mime, size_bytes,
        file_path, cover_path, source, shared_publicly, content_hash, play_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'wav', 'audio/wav', ?, ?, ?, 'upload', ?, ?, ?, ?, ?)`
    ).run(
      id, ids[t.userKey], t.title, t.artist, t.album, 'Ambient · Démo', 2025, DURATION,
      44 + DURATION * SAMPLE_RATE * 2, audioRel, coverRel,
      t.userKey === 'demo' ? 1 : 0, `seed-${t.seed}`, 0, createdAt, createdAt
    );
  }
  console.log(`🎵 ${TRACKS.length} morceaux générés (WAV synthétisés + pochettes SVG)`);

  // Quelques écoutes (historique) pour alimenter « Reprendre » et les tendances
  const listens: [string, string, number][] = [
    ['Aurore Boréale', 'demo', 3], ['Néon Doux', 'demo', 2], ['Rivage', 'nova', 2],
    ['Marée Basse', 'demo', 2], ['Corde à Vide', 'demo', 1], ['Rue des Échos', 'nova', 1],
    ['Volt Solaire', 'riffs', 1], ['Phare', 'demo', 1],
  ];
  for (const [title, userKey, count] of listens) {
    for (let k = 0; k < count; k++) {
      db.prepare('INSERT INTO play_history (id, user_id, track_id, played_at) VALUES (?, ?, ?, ?)').run(
        newId(), ids[userKey], trackIds[title], now - (k + 1) * 7200 * 1000
      );
      db.prepare('UPDATE tracks SET play_count = play_count + 1, last_played_at = ? WHERE id = ?').run(now, trackIds[title]);
    }
  }

  // Favoris
  const favs: [string, string][] = [
    ['demo', 'Rivage'], ['demo', 'Marée Basse'], ['demo', 'Corde à Vide'], ['demo', 'Volt Solaire'],
    ['nova', 'Aurore Boréale'], ['nova', 'Néon Doux'], ['riffs', 'Sonate pour Béton'],
  ];
  for (const [userKey, title] of favs) {
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, track_id, created_at) VALUES (?, ?, ?)').run(ids[userKey], trackIds[title], now);
  }

  // Playlists
  const plPublic = newId();
  db.prepare(
    `INSERT INTO playlists (id, user_id, name, description, visibility, share_slug, created_at, updated_at)
     VALUES (?, ?, 'Nuit d''écoute', 'Pour les heures calmes — sélection ambient de la communauté.', 'public', 'nuit-ecoute', ?, ?)`
  ).run(plPublic, ids.demo, now - 5 * 24 * 3600 * 1000, now);
  const plTracks = ['Rivage', 'Marée Basse', 'Corde à Vide', 'Néon Doux'];
  plTracks.forEach((title, i) => {
    db.prepare('INSERT INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)').run(plPublic, trackIds[title], i + 1, now);
  });
  db.prepare('UPDATE playlists SET track_count = 4, total_duration = ? WHERE id = ?').run(plTracks.length * DURATION, plPublic);

  const plPrivate = newId();
  db.prepare(
    `INSERT INTO playlists (id, user_id, name, description, visibility, created_at, updated_at)
     VALUES (?, ?, 'Brouillon privé', 'Pas encore prête à être partagée.', 'private', ?, ?)`
  ).run(plPrivate, ids.demo, now - 2 * 24 * 3600 * 1000, now);
  ['Pulse Cardiaque', 'Volt Solaire'].forEach((title, i) => {
    db.prepare('INSERT INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)').run(plPrivate, trackIds[title], i + 1, now);
  });
  db.prepare('UPDATE playlists SET track_count = 2 WHERE id = ?').run(plPrivate);

  const plNova = newId();
  db.prepare(
    `INSERT INTO playlists (id, user_id, name, description, visibility, share_slug, created_at, updated_at)
     VALUES (?, ?, 'Océan графique — l''album', 'L''intégrale, dans l''ordre.', 'public', 'ocean-nova', ?, ?)`
  ).run(plNova, ids.nova, now - 3 * 24 * 3600 * 1000, now);
  ['Marée Basse', 'Corde à Vide', 'Tempête Douce', 'Phare'].forEach((title, i) => {
    db.prepare('INSERT INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)').run(plNova, trackIds[title], i + 1, now);
  });
  db.prepare('UPDATE playlists SET track_count = 4 WHERE id = ?').run(plNova);
  console.log('📋 3 playlists créées');

  // Abonnements
  const follows: [string, string][] = [['demo', 'nova'], ['nova', 'demo'], ['admin', 'demo'], ['riffs', 'nova'], ['demo', 'riffs']];
  for (const [a, b] of follows) {
    db.prepare('INSERT OR IGNORE INTO follows (follower_id, following_id, created_at) VALUES (?, ?, ?)').run(ids[a], ids[b], now);
  }

  // Publications + likes + commentaires
  const post1 = newId();
  db.prepare(
    `INSERT INTO posts (id, user_id, type, content, track_id, like_count, comment_count, created_at)
     VALUES (?, ?, 'track', 'Nouvelle découverte du soir — je partage ma préférée de l''album Sessions SONORA 🌌', ?, 3, 2, ?)`
  ).run(post1, ids.demo, trackIds['Aurore Boréale'], now - 26 * 3600 * 1000);

  const post2 = newId();
  db.prepare(
    `INSERT INTO posts (id, user_id, type, content, playlist_id, like_count, comment_count, created_at)
     VALUES (?, ?, 'playlist', 'J''ai compilé mes morceaux pour les nuits d''écoute. Dites-moi ce que vous en pensez !', ?, 2, 1, ?)`
  ).run(post2, ids.demo, plPublic, now - 8 * 3600 * 1000);

  const post3 = newId();
  db.prepare(
    `INSERT INTO posts (id, user_id, type, content, track_id, like_count, comment_count, created_at)
     VALUES (?, ?, 'track', 'Premier single de mon album « Océan графique », vos retours sont les bienvenus 🌊', ?, 2, 1, ?)`
  ).run(post3, ids.nova, trackIds['Marée Basse'], now - 4 * 3600 * 1000);

  const likeRows: [string, string][] = [['nova', post1], ['admin', post1], ['riffs', post1], ['demo', post3], ['admin', post2], ['demo', post2]];
  for (const [u, p] of likeRows) db.prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(p, ids[u], now);

  const comments: [string, string, string, number][] = [
    [post1, 'nova', 'Magnifique textures, parfait pour travailler.', now - 20 * 3600 * 1000],
    [post1, 'riffs', 'Ça change de mes riffs saturés 😄', now - 18 * 3600 * 1000],
    [post3, 'demo', "Super immersive, hâte d'entendre la suite !", now - 2 * 3600 * 1000],
    [post2, 'admin', 'Ajoutée à ma bibliothèque, bravo !', now - 6 * 3600 * 1000],
  ];
  for (const [postId, u, content, ts] of comments) {
    db.prepare('INSERT INTO comments (id, post_id, user_id, content, created_at) VALUES (?, ?, ?, ?, ?)').run(newId(), postId, ids[u], content, ts);
  }

  console.log('✅ Seed terminé.');
  console.log('');
  console.log('   Comptes de démonstration (mot de passe : demo1234) :');
  console.log('   • admin  / admin@sonora.app   (administrateur)');
  console.log('   • demo   / demo@sonora.app');
  console.log('   • nova   / nova@sonora.app');
  console.log('   • riffs  / riffs@sonora.app');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
