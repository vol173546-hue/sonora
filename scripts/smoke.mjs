/**
 * Tests de fumée SONORA — exerce l'API de bout en bout sur un serveur en cours.
 * Usage : npm run smoke  (serveur démarré sur http://localhost:3000)
 */
const BASE = process.env.SMOKE_URL || 'http://localhost:3000';

let passed = 0;
let failed = 0;
const jars = new Map();

function ok(name, cond, extra = '') {
  if (cond) {
    passed++;
    console.log(`  ✅ ${name}`);
  } else {
    failed++;
    console.log(`  ❌ ${name} ${extra}`);
  }
}

function client(name) {
  let cookie = '';
  return {
    getCookie: () => cookie,
    async req(method, path, body, isForm) {
      const headers = {};
      if (cookie) headers.Cookie = cookie;
      if (body && !isForm) headers['Content-Type'] = 'application/json';
      if (body && isForm) headers['Origin'] = BASE; // anti-CSRF
      else if (method !== 'GET' && method !== 'HEAD') headers['Origin'] = BASE;
      const res = await fetch(BASE + path, {
        method,
        headers,
        body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) cookie = setCookie.split(';')[0];
      let data = null;
      try { data = await res.json(); } catch {}
      return { status: res.status, data, res };
    },
  };
}

/** Génère un petit WAV PCM valide (1 s, 440 Hz). */
function makeWav(seconds = 1) {
  const sr = 8000;
  const n = sr * seconds;
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const v = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5;
    data.writeInt16LE(Math.round(v * 30000), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

async function main() {
  console.log(`\nSONORA — tests de fumée sur ${BASE}\n`);

  /* ===== 1. Authentification ===== */
  console.log('Authentification');
  const anon = client('anon');
  let r = await anon.req('GET', '/api/auth/me');
  ok('utilisateur non connecté rejeté (401)', r.status === 401);

  const suffix = Date.now().toString(36);
  const u = client('user');
  r = await u.req('POST', '/api/auth/register', { username: `smoke_${suffix}`, email: `smoke_${suffix}@test.dev`, password: 'password123' });
  ok('inscription', r.status === 201, JSON.stringify(r.data));

  r = await u.req('GET', '/api/auth/me');
  ok('profil courant accessible', r.status === 200 && r.data?.username === `smoke_${suffix}`);

  const u2 = client('user2');
  r = await u2.req('POST', '/api/auth/login', { identifier: `smoke_${suffix}`, password: 'password123' });
  ok('connexion', r.status === 200);

  r = await u2.req('POST', '/api/auth/login', { identifier: `smoke_${suffix}`, password: 'mauvais' });
  ok('mauvais mot de passe rejeté (401)', r.status === 401);

  r = await u.req('POST', '/api/auth/password', { currentPassword: 'password123', newPassword: 'password456' });
  ok('changement de mot de passe', r.status === 200);
  r = await u2.req('POST', '/api/auth/login', { identifier: `smoke_${suffix}`, password: 'password456' });
  ok('reconnexion avec le nouveau mot de passe', r.status === 200);

  /* ===== 2. Import + streaming ===== */
  console.log('\nImport & streaming audio');
  const form = new FormData();
  const wav = makeWav(2);
  form.append('files', new Blob([wav], { type: 'audio/wav' }), 'Smoke Test - Wavette.wav');
  r = await u.req('POST', '/api/tracks/upload', form, true);
  ok('upload WAV avec extraction des métadonnées', r.status === 201 && r.data?.imported?.length === 1, JSON.stringify(r.data));
  const track = r.data?.imported?.[0];
  ok('titre déduit du nom de fichier', track?.title === 'Wavette', JSON.stringify(track));
  ok('artiste déduit du nom de fichier', track?.artist === 'Smoke Test');

  r = await u.req('POST', '/api/tracks/upload', (() => {
    const f = new FormData();
    f.append('files', new Blob([wav], { type: 'audio/wav' }), 'Smoke Test - Wavette.wav');
    return f;
  })(), true);
  ok('détection de doublon (400 duplicate)', r.status === 400 && r.data?.errors?.[0]?.code === 'duplicate', JSON.stringify(r.data));

  r = await u.req('GET', '/api/tracks');
  ok('liste de la bibliothèque', r.status === 200 && r.data?.total >= 1);

  r = await u.req('POST', `/api/tracks/${track.id}/play`);
  ok('compteur de lecture', r.status === 200);

  const audio = await fetch(BASE + `/api/tracks/${track.id}/audio`, { headers: { Cookie: u.getCookie() } });
  ok('streaming audio complet (200)', audio.status === 200);
  const ranged = await fetch(BASE + `/api/tracks/${track.id}/audio`, {
    headers: { Range: 'bytes=0-1023' },
  });
  // Requête Range sans session → 401 attendu
  ok('audio privé sans session refusé', ranged.status === 401);

  // Avec session
  const ranged2 = await fetch(BASE + `/api/tracks/${track.id}/audio`, { headers: { Range: 'bytes=0-1023', Cookie: u.getCookie() } });
  ok('requête Range (206 + Content-Range)', ranged2.status === 206 && !!ranged2.headers.get('content-range'));

  r = await u.req('GET', `/api/tracks/${track.id}`);
  ok('détail du morceau', r.status === 200 && r.data?.id === track.id);

  r = await u.req('PATCH', `/api/tracks/${track.id}`, { artist: 'Smoke Artist', sharedPublicly: true });
  ok('édition des métadonnées', r.status === 200 && r.data?.artist === 'Smoke Artist');

  /* ===== 3. Favoris ===== */
  console.log('\nFavoris');
  r = await u.req('POST', `/api/tracks/${track.id}/favorite`);
  ok('ajout aux favoris', r.status === 200);
  r = await u.req('GET', '/api/tracks?fav=1');
  ok('liste des favoris', r.status === 200 && r.data?.total === 1);

  /* ===== 4. Playlists ===== */
  console.log('\nPlaylists');
  r = await u.req('POST', '/api/playlists', { name: 'Playlist Smoke' });
  ok('création de playlist', r.status === 201, JSON.stringify(r.data));
  const pl = r.data;

  r = await u.req('POST', `/api/playlists/${pl.id}/tracks`, { trackId: track.id });
  ok('ajout de morceau', r.status === 200);

  r = await u.req('GET', `/api/playlists/${pl.id}`);
  ok('détail avec morceaux', r.status === 200 && r.data?.tracks?.length === 1);

  r = await u.req('PATCH', `/api/playlists/${pl.id}`, { visibility: 'link', description: 'Test' });
  ok('passage en visibilité par lien (slug généré)', r.status === 200 && !!r.data?.shareSlug);
  const shareSlug = r.data?.shareSlug;

  // Second utilisateur pour les interactions communautaires
  const other = client('other');
  r = await other.req('POST', '/api/auth/register', { username: `smoke2_${suffix}`, email: `smoke2_${suffix}@test.dev`, password: 'password123' });
  ok('inscription second utilisateur', r.status === 201);

  r = await other.req('GET', `/api/playlists/slug/${shareSlug}`);
  ok('consultation par lien de partage', r.status === 200);

  r = await u.req('GET', '/api/playlists');
  ok('liste mes playlists', r.status === 200 && r.data?.own?.length >= 1);

  /* ===== 5. Communauté ===== */
  console.log('\nCommunauté');
  r = await u.req('POST', '/api/posts', { type: 'track', trackId: track.id, content: 'Premier partage !' });
  ok('partage d’un morceau', r.status === 201, JSON.stringify(r.data));
  const postId = r.data?.id;

  r = await other.req('GET', '/api/feed?tab=all');
  ok('fil communautaire alimenté', r.status === 200 && r.data?.items?.length >= 1);

  r = await other.req('POST', `/api/posts/${postId}/like`);
  ok('like d’une publication', r.status === 200 && r.data?.likeCount === 1);

  r = await other.req('POST', `/api/posts/${postId}/comments`, { content: 'Excellent !' });
  ok('commentaire', r.status === 201);

  r = await other.req('GET', `/api/posts/${postId}/comments`);
  ok('lecture des commentaires', r.status === 200 && r.data?.items?.length === 1);

  r = await u.req('GET', '/api/search?q=Wavette');
  ok('recherche (bibliothèque)', r.status === 200 && r.data?.tracks?.length >= 1);

  r = await other.req('POST', `/api/users/smoke_${suffix}/follow`);
  ok('abonnement à un profil', r.status === 200, JSON.stringify(r.data));

  r = await other.req('GET', `/api/users/smoke_${suffix}`);
  ok('profil public', r.status === 200 && r.data?.followers === 1, JSON.stringify(r.data));

  r = await other.req('GET', '/api/community/discover');
  ok('découverte communautaire', r.status === 200);

  r = await other.req('GET', '/api/home');
  ok('tableau de bord', r.status === 200 && r.data?.stats);

  /* ===== 6. Telegram ===== */
  console.log('\nTelegram');
  r = await u.req('GET', '/api/telegram/status');
  ok('statut Telegram (réponse structurée)', r.status === 200 && typeof r.data?.configured === 'boolean');
  if (!r.data?.configured) {
    console.log('  ℹ️  Bot non configuré sur ce serveur — flux de liaison non testé (normal sans TELEGRAM_BOT_TOKEN).');
  }

  /* ===== 7. Permissions ===== */
  console.log('\nPermissions');
  r = await other.req('POST', '/api/auth/login', { identifier: `smoke2_${suffix}`, password: 'password123' });
  ok('connexion second utilisateur', r.status === 200);
  r = await other.req('GET', `/api/tracks/${track.id}`);
  ok('morceau partagé lisible par un tiers', r.status === 200);
  r = await other.req('DELETE', `/api/tracks/${track.id}`);
  ok('suppression par un tiers refusée (403)', r.status === 403);
  r = await other.req('GET', '/api/admin/stats');
  ok('admin refusé pour un utilisateur normal (403)', r.status === 403);

  /* ===== 8. Admin (compte réel — SMOKE_ADMIN/SMOKE_ADMIN_PASS, sinon sauté) ===== */
  console.log('\nAdministration');
  const admin = client('admin');
  r = await admin.req('POST', '/api/auth/login', { identifier: process.env.SMOKE_ADMIN || 'admin', password: process.env.SMOKE_ADMIN_PASS || 'demo1234' });
  if (r.status === 200) {
    r = await admin.req('GET', '/api/admin/stats');
    ok('statistiques admin', r.status === 200 && typeof r.data?.users === 'number');
    r = await admin.req('GET', '/api/admin/users?q=smoke');
    ok('liste utilisateurs admin', r.status === 200 && r.data?.items?.length >= 1);
    r = await admin.req('GET', '/api/admin/reports?status=open');
    ok('liste des signalements', r.status === 200);
    r = await admin.req('GET', '/api/admin/logs');
    ok('journaux', r.status === 200);
    r = await admin.req('GET', '/api/admin/settings');
    ok('paramètres', r.status === 200 && !!r.data?.maxUploadMb);
  } else {
    console.log('  ℹ️  Connexion admin impossible — définissez SMOKE_ADMIN et SMOKE_ADMIN_PASS pour tester l\u2019admin.');
  }

  /* ===== Résumé ===== */
  console.log(`\n Résultat : ${passed} réussite(s), ${failed} échec(s)\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('Erreur fatale :', e);
  process.exit(1);
});
