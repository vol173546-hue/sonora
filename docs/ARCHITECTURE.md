# SONORA — Architecture technique

## 1. Choix de stack

| Couche | Technologie | Pourquoi |
|---|---|---|
| Full-stack | **Next.js 15 (App Router) + TypeScript** | Un seul serveur pour l'UI et l'API, rendu serveur, découpage par routes, écosystème fiable. |
| Base de données | **SQLite via better-sqlite3** (mode WAL) | Relationnelle, performante (plusieurs milliers de morceaux sans problème), zéro service externe, idéale pour une plateforme auto-hébergée. |
| Authentification | Sessions serveur (table `sessions`) + cookies `httpOnly`, mots de passe **bcrypt** | Sessions révocables côté serveur, pas de JWT côté client, résistance XSS. |
| Styling | **Tailwind CSS v4** + design system SONORA (thème sombre par défaut, thème clair) | Rapide, cohérent, sans dépendance UI lourde. |
| État du lecteur | **Zustand** | Store global léger ; l'élément `<audio>` vit dans le layout racine → la lecture continue entre les navigations. |
| Métadonnées audio | **music-metadata** | Extraction titre/artiste/album/durée/pochette pour MP3, FLAC, WAV, OGG, M4A/AAC. |
| Stockage fichiers | Système de fichiers local (`data/audio`, `data/covers`, `data/avatars`) | Simple et fiable ; servi **uniquement** via des endpoints authentifiés (jamais en statique). |
| Telegram | **Bot API Telegram** : webhook (`/api/telegram/webhook`) + worker *long-polling* (`npm run telegram:poll`) | Fonctionne en local sans URL publique grâce au polling. |

## 2. Séparation des responsabilités

```
src/
  app/            Routes Next.js : pages (groupe public / auth / app) et API (/api/**)
  components/     UI réutilisable (player, bibliothèque, playlists, communauté, admin…)
  stores/         État client (lecteur audio, toasts)
  lib/            Logique métier serveur : session, permissions, import audio, Telegram…
  db/             Schéma SQL + ouverture SQLite + migrations
scripts/          Outils : seed démo, worker Telegram, tests de fumée
data/             Données runtime (BDD + fichiers) — ignorée par git
```

Règles :
- Aucune requête SQL directe dans les composants : tout passe par `/api/*`.
- Toute route API vérifie la session et les **permissions** (`lib/permissions.ts`).
- Les fichiers audio sont servis par `/api/tracks/[id]/audio` avec support **HTTP Range** (seek) et contrôle d'accès.

## 3. Modèle de données (SQLite)

- **users** : identité, rôle (`user`/`admin`), bio, avatar, compte Telegram lié, quota de stockage, suspension.
- **sessions** / **password_resets** / **telegram_link_tokens** : jetons sécurisés (hashés).
- **tracks** : morceau d'un utilisateur (fichier, métadonnées, pochette, source `upload`/`telegram`, `shared_publicly`, hash anti-doublon, compteurs de lecture).
- **favorites**, **play_history** : favoris et historique d'écoute.
- **playlists** (+ `playlist_tracks` ordonnées, `saved_playlists`) : playlists avec visibilité `private | public | link` (slug de partage).
- **follows** : abonnements entre utilisateurs.
- **posts**, **post_likes**, **comments** : fil communautaire (partage de morceaux/playlists/textes).
- **reports** : signalements modérés par l'admin.
- **settings** : limites configurables (taille max d'upload, quota par utilisateur, inscriptions).
- **app_logs** : journal technique consultable dans l'admin.

Visibilité d'un morceau : privé par défaut. Il devient écoutable par les autres s'il est **partagé explicitement**, s'il se trouve dans une **playlist publique** ou s'il est joint à une **publication**. Les playlists privées et la bibliothèque restent strictement personnelles.

## 4. Telegram — fonctionnement réaliste

Contrainte respectée : **un bot tiers ne peut pas lire les messages privés d'un autre bot**. Aucune « synchronisation automatique » n'est prétendue. Le mécanisme réel :

1. **Connexion** : l'utilisateur génère un lien à usage unique dans SONORA (`/telegram`), l'ouvre (`https://t.me/<bot>?start=<code>`) ou envoie `/start <code>` au bot SONORA. Le webhook/worker associe alors son identité Telegram à son compte.
2. **Import** : l'utilisateur **transfère** au bot SONORA un fichier audio reçu de son autre bot (ou n'importe quel audio). Le bot télécharge le fichier, en extrait les métadonnées (interprète/titre fournis par Telegram + tags ID3), extrait la pochette et l'ajoute à la bibliothèque (`source: telegram`).
3. Limitations réelles documentées : l'API Bot de Telegram limite le téléchargement à **20 Mo** par fichier ; au-delà, le bot le signale et invite à l'import manuel. Sans `TELEGRAM_BOT_TOKEN`, la section affiche un état clair « non configuré » et l'import manuel reste pleinement fonctionnel.

## 5. Sécurité

- Mots de passe bcrypt (coût 10), jamais stockés en clair ; jetons de session/réinitialisation hashés (SHA-256).
- Cookies `httpOnly`, `sameSite=lax`, `secure` en production ; expiration 30 jours.
- Contrôle `Origin` sur les requêtes de mutation (anti-CSRF) + rate-limiting sur login/register/forgot.
- Cloisonnement strict des bibliothèques : chaque requête filtre par `user_id` ; streaming/pochettes vérifiés par permission.
- Validation serveur systématique (zod + règles métier), quotas de stockage, taille d'upload configurable.
- Comptes suspendus refusés partout ; premier compte créé = administrateur ; journalisation des erreurs.

## 6. Performances

- Index SQL sur les chemins de lecture (utilisateur/date, favoris, historique, feed…), compteurs dénormalisés (`like_count`, `track_count`).
- Pagination serveur + « charger plus » côté UI ; jamais de chargement complet de la bibliothèque.
- Streaming audio en Range requests ; pochettes servies avec cache privé.
- Lecteur persistant (pas de rechargement du flux audio entre les pages).
